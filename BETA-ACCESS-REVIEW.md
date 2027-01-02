# Private beta access requests

The journey's begin dot opens beta-access.html, with invited sign-in and a real request form (email, role, explicit consent). Submission stores a pending request only. It does not create an auth account, approve access, send email, subscribe anyone to marketing, or expose project data. The visible confirmation accurately says no confirmation email is sent. Duplicate requests return the same response and do not overwrite the first recorded role or imply membership.

Backend: separate fb-beta-access Edge Function in Founders & Builders project ijvokvffhcvakaultzfk. At the original access-request release, fb-collaboration was version 8. The November 13 operations review verified version 13; this frontend/admin-planner update does not replace that function or change authentication settings. Requests/limits tables have RLS, no anon/authenticated table grants or policies, and a service-only SECURITY INVOKER RPC. The public function validates origin/payload/consent and size, emits generic failures, never logs body/provider errors, and exposes no read/list/approval operations. Runtime secrets stay server-side.

Abuse controls: transactional serialized 10 requests/network/hour and 100 globally/hour; hard inbox cap 1000. Network identifiers are HMAC-hashed with a server secret and removed after seven days when subsequent requests are processed. Header-based network grouping is best-effort; the global cap is independent of that header. No CAPTCHA or automatic approval. Requests are unverified expressions of interest, not proof of email ownership.

## Owner review

Follow [BETA-OPERATOR-QUICKSTART.md](BETA-OPERATOR-QUICKSTART.md) for guarded approval, report review, suspension and deletion inventory. Use Supabase dashboard SQL/Table Editor for this exact project, with owner/admin access. There is deliberately no client-side admin shortcut. Inspect pending requests with:

```sql
select email, role, created_at, status
from public.fb_beta_access_requests
where status='pending'
order by created_at;
```

Verify the request and address through the normal manual invitation process before approving an account. Existing approved-account controls remain separate. Mark a reviewed request invited/declined in the private table; changing this status alone does not grant access or send an invitation. Delete requests when no longer needed. No automated invitation/notification was introduced.

## Verification

SQL tests within a rolled-back transaction prove persistence, deduplication, preserved consent/role, rate limiting, RLS and denied table/RPC privileges. Live HTTPS fixture request stored builder/pending/beta-access-v1 and was removed; no email sent. Public-key direct REST reads and RPC execution denied. Invalid/foreign-origin requests denied. Existing ten live collaboration privacy checks pass. Unit tests exercise false-success prevention, duplicate-submit suppression, backend errors, explicit consent and minimal fields.

Security advisor: new tables' RLS-without-policies INFO is intentional deny-by-default. The November 13 review returned eight intentional RLS-without-policies INFO entries and one disabled leaked-password-protection warning (a Pro-only feature); no paid upgrade was enabled. The historical legacy RPC warnings are not a current finding. No new privileged public SQL RPC was added. Review these before broader public release. References:
- https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable
- https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable
- https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection

Desktop/mobile browser visual and measured performance verification remain pending while browser access is disabled. No claims of measured conversion improvement or actual collaboration success are made.

## Need, confirmation email and pitch list (December 25, 2026)

The join form now asks what the person needs or can offer (`need`, up to 600 characters) before the email. `fb_request_to_join` stores it and says which email to send; `emails.mjs` holds the three fixed messages. Each address gets at most one email a day and three in total, the messages never repeat what someone typed, and the website's answer is the same whether or not we already know the address. A later request never overwrites an earlier need. An already approved person gets a "you can sign in" email instead.

The page and email say we aim to write back within 3 days. Since January 2027, approving someone emails them (see below).

`fb_pitch_updates` keeps the addresses that asked to hear when pitch applications open. List them with `select email, created_at from public.fb_pitch_updates order by created_at;`.

Release order: the `20261225010000_join_need_and_updates.sql` migration, then the `fb-beta-access` function (three files), then the website. The migration only adds, so the earlier function keeps working in between.

## Approval emails and pitch applications (January 1, 2027)

**Approval emails.** Adding or reactivating a person in `fb_shared_approved_accounts` is the approval. Every 5 minutes the `fb-beta-approval-emails` job looks for approved people who asked to join and haven't been told. If there are any, it calls `fb-beta-access/approvals` with the existing dispatch token from the vault. Each person gets one email. A failed send is retried up to 12 times over about 6 days, with waits that double each time, so an email outage doesn't lose anyone. To try again right away, set `approval_attempts=0, approval_tried_at=null` for that request. People approved before the migration were marked as told. Anyone who still hasn't been told:

```sql
select email, approval_attempts, approval_tried_at from public.fb_beta_access_requests r
where approval_emailed_at is null and exists (select 1 from public.fb_shared_approved_accounts a where lower(a.email)=r.email and a.active);
```

**Pitch applications.** `pitch-apply.html` is the form, `fb_pitch_applications` holds the answers, and the owner gets a private note about each one. Applications are closed in two places, and both must be opened:

1. Website: in `pitch-settings.js` check `closes` and `prize` ($200, decided by the owner on January 1, 2027), set `rules` (a published page), then `open:true`, and publish. `tests/pitch-applications.test.cjs` fails if any of them is missing. Also update the sentence about the rules and the "not open yet" sentence on `pitch.html` for people without JavaScript.
2. Database: `update public.fb_pitch_settings set closes_at='2027-03-31 23:59:59-04', is_open=true where id=1;`. March 31 is the deadline the owner set on January 1, 2027; the contest is on April 17. To stop early, set `is_open=false`.

Then email the people in `fb_pitch_updates`, who asked to hear when applications open. Read applications with `select * from public.fb_pitch_applications order by created_at;`. Someone who applies twice has two rows; use the newest. They are kept after the competition (decided by the owner on January 1, 2027), because the form and privacy page say we may contact applicants about other things. Delete a person's rows when they ask.

Release order: the `20270101210000_approval_emails_and_pitch_applications.sql`, `20270101213000_approval_email_backoff.sql` and `20270101220000_keep_pitch_applications.sql` migrations, then the `fb-beta-access` function, then the website.
