begin;
-- Additive only. The earlier fb_request_beta_access stays, so the released function keeps working until it is replaced.
alter table public.fb_beta_access_requests
 add column need text check (length(need) between 1 and 600),
 add column emails_sent integer not null default 0 check (emails_sent between 0 and 3),
 add column last_emailed_at timestamptz,
 drop constraint fb_beta_access_requests_consent_version_check,
 add constraint fb_beta_access_requests_consent_version_check check (consent_version in ('beta-access-v1','beta-access-v2'));
create table public.fb_pitch_updates (
 email text primary key check (length(email)<=254 and email=lower(btrim(email))),
 consent_version text not null default 'pitch-updates-v1' check (consent_version='pitch-updates-v1'),
 created_at timestamptz not null default now(),
 emails_sent integer not null default 0 check (emails_sent between 0 and 3),
 last_emailed_at timestamptz
);
alter table public.fb_pitch_updates enable row level security;
revoke all on public.fb_pitch_updates from public,anon,authenticated;
grant select,insert,update on public.fb_pitch_updates to service_role;
-- Same limits as before: 10 an hour for one network, 100 an hour in total, shared by both forms.
create function public.fb_form_allowed(p_network_hash text)
returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $$
declare v_key text; v_used integer; v_now timestamptz:=clock_timestamp();
begin
 if p_network_hash is null or p_network_hash !~ '^[a-f0-9]{64}$' then raise exception 'invalid request' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(184928171);
 delete from public.fb_beta_access_limits where window_start<v_now-interval '7 days';
 foreach v_key in array array['global',p_network_hash] loop
  insert into public.fb_beta_access_limits as limits(key,window_start,requests) values(v_key,v_now,1)
  on conflict(key) do update set window_start=case when limits.window_start<=v_now-interval '1 hour' then v_now else limits.window_start end,
   requests=case when limits.window_start<=v_now-interval '1 hour' then 1 else least(limits.requests+1,100000) end
  returning requests into v_used;
  if v_used>(case when v_key='global' then 100 else 10 end) then return false; end if;
 end loop;
 return true;
end; $$;
-- Returns which email to send: received, approved, none (already emailed today, or three times), or limited.
create function public.fb_request_to_join(p_email text,p_role text,p_need text,p_network_hash text)
returns text language plpgsql security invoker set search_path=pg_catalog,public as $$
declare v_status text; v_mail boolean; v_now timestamptz:=clock_timestamp();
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
 if exists(select 1 from public.fb_shared_approved_accounts where email=p_email and active) then return 'approved'; end if;
 return 'received';
end; $$;
create function public.fb_request_pitch_updates(p_email text,p_network_hash text)
returns text language plpgsql security invoker set search_path=pg_catalog,public as $$
declare v_now timestamptz:=clock_timestamp();
begin
 if p_email is null or length(p_email)>254 or p_email<>lower(btrim(p_email)) or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'invalid request' using errcode='22023'; end if;
 if not public.fb_form_allowed(p_network_hash) then return 'limited'; end if;
 if not exists(select 1 from public.fb_pitch_updates where email=p_email) and (select count(*) from public.fb_pitch_updates)>=5000 then return 'limited'; end if;
 insert into public.fb_pitch_updates(email) values(p_email) on conflict(email) do nothing;
 update public.fb_pitch_updates set emails_sent=emails_sent+1,last_emailed_at=v_now
 where email=p_email and emails_sent<3 and (last_emailed_at is null or last_emailed_at<v_now-interval '1 day');
 return case when found then 'pitch' else 'none' end;
end; $$;
revoke all on function public.fb_form_allowed(text),public.fb_request_to_join(text,text,text,text),public.fb_request_pitch_updates(text,text) from public,anon,authenticated;
grant execute on function public.fb_form_allowed(text),public.fb_request_to_join(text,text,text,text),public.fb_request_pitch_updates(text,text) to service_role;
comment on table public.fb_pitch_updates is 'Unverified addresses that asked to hear when pitch applications open. Not a general mailing list.';
commit;
