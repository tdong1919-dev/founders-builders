begin;
-- A sign-in email that was not sent must not use up one of the member's three tries an hour.
-- The 90-second gap stays, so a broken mail service cannot be hammered.
create function public.fb_shared_release_login(p_email text) returns boolean
 language plpgsql security definer set search_path='' as $$
begin
 update public.fb_shared_approved_accounts set code_count=code_count-1 where email=lower(p_email) and code_count>0;
 return found;
end $$;
revoke all on function public.fb_shared_release_login(text) from public,anon,authenticated;
grant execute on function public.fb_shared_release_login(text) to service_role;
commit;
