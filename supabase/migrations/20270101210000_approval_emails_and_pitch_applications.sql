begin;
-- Additive only. The released fb-beta-access function keeps working until it is replaced.

-- 1. An email when someone's request to join is approved.
alter table public.fb_beta_access_requests
 add column approval_email_id uuid,
 add column approval_emailed_at timestamptz,
 add column approval_attempts integer not null default 0 check (approval_attempts between 0 and 5),
 add column approval_tried_at timestamptz;
-- People approved before today already know. Never surprise them with a late email.
update public.fb_beta_access_requests r set approval_emailed_at=now()
where exists(select 1 from public.fb_shared_approved_accounts a where lower(a.email)=r.email and a.active);
-- The approved account is what lets someone sign in, so it is also what triggers the email, however it was added.
create function public.fb_approval_emails_waiting()
returns boolean language sql stable security invoker set search_path=pg_catalog,public as $$
 select exists(select 1 from public.fb_beta_access_requests r join public.fb_shared_approved_accounts a on lower(a.email)=r.email and a.active
 where r.status<>'declined' and r.approval_emailed_at is null and r.approval_attempts<5 and (r.approval_tried_at is null or r.approval_tried_at<now()-interval '4 minutes'))
$$;
-- Hands out at most 20 at a time. The same id goes with every retry, so the email provider can drop repeats.
create function public.fb_claim_approval_emails()
returns table(id uuid,email text) language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 perform pg_advisory_xact_lock(184928172);
 return query update public.fb_beta_access_requests r
 set approval_email_id=coalesce(r.approval_email_id,gen_random_uuid()),approval_attempts=r.approval_attempts+1,approval_tried_at=now()
 where r.email in (select q.email from public.fb_beta_access_requests q join public.fb_shared_approved_accounts a on lower(a.email)=q.email and a.active
  where q.status<>'declined' and q.approval_emailed_at is null and q.approval_attempts<5 and (q.approval_tried_at is null or q.approval_tried_at<now()-interval '4 minutes')
  order by q.created_at limit 20)
 returning r.approval_email_id,r.email;
end; $$;
create function public.fb_approval_email_sent(p_id uuid)
returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 update public.fb_beta_access_requests set approval_emailed_at=now() where approval_email_id=p_id and approval_emailed_at is null;
 return found;
end; $$;
-- Someone already approved who asks again gets the "you can sign in" email right away, so they don't need a second one.
create or replace function public.fb_request_to_join(p_email text,p_role text,p_need text,p_network_hash text)
returns text language plpgsql security invoker set search_path=pg_catalog,public as $$
declare v_mail boolean; v_now timestamptz:=clock_timestamp();
begin
 if p_email is null or p_role is null or length(p_email)>254 or p_email<>lower(btrim(p_email)) or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or p_role not in ('founder','builder','both') or (p_need is not null and length(p_need) not between 1 and 600) then
  raise exception 'invalid request' using errcode='22023';
 end if;
 if not public.fb_form_allowed(p_network_hash) then return 'limited'; end if;
 if not exists(select 1 from public.fb_beta_access_requests where email=p_email) and (select count(*) from public.fb_beta_access_requests)>=1000 then return 'limited'; end if;
 -- Anyone can type any address, so a later request never replaces what an earlier one said.
 insert into public.fb_beta_access_requests as r(email,role,need,consent_version) values(p_email,p_role,p_need,'beta-access-v2')
 on conflict(email) do update set need=coalesce(r.need,excluded.need),consent_version=case when r.need is null and excluded.need is not null then 'beta-access-v2' else r.consent_version end;
 update public.fb_beta_access_requests set emails_sent=emails_sent+1,last_emailed_at=v_now
 where email=p_email and status<>'declined' and emails_sent<3 and (last_emailed_at is null or last_emailed_at<v_now-interval '1 day');
 v_mail:=found;
 if not v_mail then return 'none'; end if;
 if exists(select 1 from public.fb_shared_approved_accounts where lower(email)=p_email and active) then
  update public.fb_beta_access_requests set approval_emailed_at=coalesce(approval_emailed_at,v_now) where email=p_email;
  return 'approved';
 end if;
 return 'received';
end; $$;
revoke all on function public.fb_approval_emails_waiting(),public.fb_claim_approval_emails(),public.fb_approval_email_sent(uuid) from public,anon,authenticated;
grant execute on function public.fb_approval_emails_waiting(),public.fb_claim_approval_emails(),public.fb_approval_email_sent(uuid) to service_role;

-- 2. Pitch applications. Closed until the owner opens them, and a closing date is required to open.
create table public.fb_pitch_settings (
 id integer primary key check (id=1),
 is_open boolean not null default false,
 closes_at timestamptz,
 check (not is_open or closes_at is not null)
);
insert into public.fb_pitch_settings(id) values(1);
create table public.fb_pitch_applications (
 id uuid primary key default gen_random_uuid(),
 email text not null check (length(email)<=254 and email=lower(btrim(email))),
 name text not null check (length(name) between 1 and 100),
 idea_name text not null check (length(idea_name) between 1 and 100),
 idea text not null check (length(idea) between 1 and 300),
 problem text not null check (length(problem) between 1 and 600),
 stage text not null check (stage in ('idea','building','customers')),
 attend text not null check (attend in ('dc','online')),
 link text check (length(link) between 1 and 300 and link ~ '^https?://'),
 consent_version text not null default 'pitch-application-v1' check (consent_version='pitch-application-v1'),
 status text not null default 'new' check (status in ('new','chosen','not_chosen','withdrawn')),
 created_at timestamptz not null default now(),
 emailed_at timestamptz
);
create index fb_pitch_applications_email on public.fb_pitch_applications(email,created_at);
alter table public.fb_pitch_settings enable row level security;
alter table public.fb_pitch_applications enable row level security;
revoke all on public.fb_pitch_settings,public.fb_pitch_applications from public,anon,authenticated;
grant select on public.fb_pitch_settings to service_role;
grant select,insert,update on public.fb_pitch_applications to service_role;
-- Returns applied, applied_quiet (saved, but this address had an email today), closed or limited.
-- Each application is its own row, because anyone can type any address: a later one never replaces an earlier one.
create function public.fb_apply_to_pitch(p_email text,p_name text,p_idea_name text,p_idea text,p_problem text,p_stage text,p_attend text,p_link text,p_network_hash text)
returns text language plpgsql security invoker set search_path=pg_catalog,public as $$
declare v_id uuid; v_recent boolean; v_now timestamptz:=clock_timestamp();
begin
 if p_email is null or length(p_email)>254 or p_email<>lower(btrim(p_email)) or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'invalid request' using errcode='22023'; end if;
 if not exists(select 1 from public.fb_pitch_settings where id=1 and is_open and closes_at>v_now) then return 'closed'; end if;
 if not public.fb_form_allowed(p_network_hash) then return 'limited'; end if;
 if (select count(*) from public.fb_pitch_applications)>=1000 or (select count(*) from public.fb_pitch_applications where email=p_email)>=5 then return 'limited'; end if;
 v_recent:=exists(select 1 from public.fb_pitch_applications where email=p_email and emailed_at>v_now-interval '1 day');
 insert into public.fb_pitch_applications(email,name,idea_name,idea,problem,stage,attend,link,emailed_at)
 values(p_email,p_name,p_idea_name,p_idea,p_problem,p_stage,p_attend,p_link,case when v_recent then null else v_now end) returning id into v_id;
 return case when v_recent then 'applied_quiet' else 'applied' end;
end; $$;
revoke all on function public.fb_apply_to_pitch(text,text,text,text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.fb_apply_to_pitch(text,text,text,text,text,text,text,text,text) to service_role;
comment on table public.fb_pitch_applications is 'Private pitch applications from unverified addresses. Deleted 90 days after the February 27, 2027 competition.';

-- Every 5 minutes, and only when someone is waiting, ask the function to send approval emails.
select cron.schedule('fb-beta-approval-emails','*/5 * * * *',$job$
 select net.http_post(
 url:='https://ijvokvffhcvakaultzfk.supabase.co/functions/v1/fb-beta-access/approvals',
 headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='fb_notification_dispatch_token' limit 1)),
 body:='{}'::jsonb,timeout_milliseconds:=30000
 ) where public.fb_approval_emails_waiting();
$job$);
-- The privacy page promises this.
select cron.schedule('fb-beta-pitch-retention','25 3 * * *',$job$
 delete from public.fb_pitch_applications where now()>=timestamptz '2027-05-28 00:00:00-04';
$job$);
commit;
