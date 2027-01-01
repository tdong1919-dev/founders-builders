begin;
-- The owner keeps applications, because they may contact applicants about other things. People can still ask for theirs to be deleted.
select cron.unschedule('fb-beta-pitch-retention');
comment on table public.fb_pitch_applications is 'Private pitch applications from unverified addresses. Kept until the person asks for deletion.';
commit;
