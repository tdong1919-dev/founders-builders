begin;
-- Keep trying through an email outage that lasts days. Waits double: about 4, 8, 16 minutes and so on, up to 12 tries over about 6 days.
alter table public.fb_beta_access_requests
 drop constraint fb_beta_access_requests_approval_attempts_check,
 add constraint fb_beta_access_requests_approval_attempts_check check (approval_attempts between 0 and 12);
create function public.fb_approval_email_due(p_attempts integer,p_tried_at timestamptz)
returns boolean language sql stable security invoker set search_path=pg_catalog,public as $$
 select p_attempts<12 and (p_tried_at is null or p_tried_at<now()-interval '4 minutes'*power(2,greatest(p_attempts-1,0)))
$$;
create or replace function public.fb_approval_emails_waiting()
returns boolean language sql stable security invoker set search_path=pg_catalog,public as $$
 select exists(select 1 from public.fb_beta_access_requests r join public.fb_shared_approved_accounts a on lower(a.email)=r.email and a.active
 where r.status<>'declined' and r.approval_emailed_at is null and public.fb_approval_email_due(r.approval_attempts,r.approval_tried_at))
$$;
create or replace function public.fb_claim_approval_emails()
returns table(id uuid,email text) language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 perform pg_advisory_xact_lock(184928172);
 return query update public.fb_beta_access_requests r
 set approval_email_id=coalesce(r.approval_email_id,gen_random_uuid()),approval_attempts=r.approval_attempts+1,approval_tried_at=now()
 where r.email in (select q.email from public.fb_beta_access_requests q join public.fb_shared_approved_accounts a on lower(a.email)=q.email and a.active
  where q.status<>'declined' and q.approval_emailed_at is null and public.fb_approval_email_due(q.approval_attempts,q.approval_tried_at)
  order by q.created_at limit 20)
 returning r.approval_email_id,r.email;
end; $$;
revoke all on function public.fb_approval_email_due(integer,timestamptz) from public,anon,authenticated;
grant execute on function public.fb_approval_email_due(integer,timestamptz) to service_role;
commit;
