# Founders & Builders beta operations

Operator: Founders & Builders, powered by JIDOKA Group. Accountable reviewer: Crystal. Support/privacy: foundersandbuilders28@gmail.com. These operating details and the 7-day acknowledgment / 30-day deletion target / 90-day pending-request retention were approved on November 10, 2026. Founders & Builders uses only Supabase project ijvokvffhcvakaultzfk; no JIDOKA product database is involved.

## Access and reports

Keep approval-based access. Email-link delivery is limited to approved addresses: at least 90 seconds between requests and at most three per address/hour. A send that definitely failed is given back (`fb_shared_release_login`); a timeout still counts. Public beta requests do not approve accounts, create users, or subscribe anyone. Inbox intake has global/network caps and a 1,000-request ceiling. Never promise an email was sent for an unapproved address.

Crystal reviews private concerns in `body->'concerns'` of `public.fb_shared_cloud_state` through the owner-only Supabase dashboard. Select only required fields, keep details private, record status/reviewer outcome, and contact the reporter through the approved support workflow. No automatic removal, payment recovery or automated reports email is claimed. Account suspension: set the approved-account row `active=false` and revoke that person's agent grants; both are needed. Recheck denied access. Block new outreach is participant-controlled, applies both directions, and leaves delivery/feedback/closing available. It does not hide previously shared content.

## Deletion and retention

Authenticate requests through the account email; do not accept user IDs or credentials as proof. Acknowledge within 7 days; aim to complete within 30 days, explaining exceptions. First deactivate approved access, disable updates, revoke agent grants, withdraw public cards and portfolio exports. Then export data if requested and review participant-shared messages/agreements for necessary retention. Remove/anonymize personal profile/project/notification/report content consistently, including cached request results and event details, before deleting the Auth user. Deleting the Auth row alone is not a complete application deletion. Verify absence from public discovery and failed access. Record only minimal completion evidence. Do not promise deletion of copies previously downloaded by participants.

Pending access requests: 90 days. Hashed network rate-limit records: 7 days. Terminal notification outbox: 30 days, pending: expire after 7 days. Report/security retention requires case-by-case necessity review; account records remain while the account is active. A daily database job enforces pending-request/network retention and records private aggregate metrics. Its scheduled execution was verified successful on November 11, 2026; continue monitoring subsequent runs.

## Notifications

Default off, collaboration only, never marketing. Actual sending requires three Supabase Edge secrets: `FB_RESEND_API_KEY` (sending-only key for the verified sender domain), `FB_NOTIFICATION_FROM` (verified sender), and `FB_NOTIFICATIONS_ENABLED=true`. Do not paste these into chat or commit them. Without these, UI says not connected and opt-in is refused. Resend SMTP sign-in settings remain separate.

The dispatcher is `POST /functions/v1/fb-collaboration/notifications/dispatch`, protected with a dedicated random capability stored in Supabase Vault. A 15-minute database schedule reads that secret by reference; the schedule is inactive for the public beta launch, so re-enabling it requires a reviewed email activation check; no service-role key is used in the cron command or frontend. The Edge handler verifies only its hash through a service-only RPC. The capability can trigger bounded generic delivery but cannot read collaborations or change preferences. Verify a consented delivery test before enabling. Provider secrets must still be configured.

Worker claims via compare-and-swap, rechecks consent/approval before provider handoff, uses a stable provider idempotency key/body for ambiguous retries, and stops retries before 24 hours. Delivery caps: one message/recipient/day, 10 attempted sends/day, 200/month for this feature. These caps do not measure other apps' use of a shared Resend account. No automatic paid upgrade. Emails contain generic workspace navigation only. Signed unsubscribe confirms on GET and disables on POST; it also supports provider one-click POST headers. A message already handed to the provider cannot be recalled.

## Backup, recovery and rollback

Before each backend migration/function release, export the application tables, approval list, beta inbox, schema/migration history and current Edge sources into an encrypted owner-controlled backup outside the repository and public assets. Never include runtime keys in source backups. Restrict backup access, record creation time/retention, and verify encryption. Supabase Free is not a substitute for a verified operator backup. An encrypted application backup and isolated PostgreSQL restore drill were completed on November 10, 2026 (local date). All 12 application tables and the minimal Auth identity map were compared after restoration. Encryption integrity/tamper rejection and owner-only file permissions were checked. This is application-level recovery, not restoration of managed Supabase Auth sessions/password hashes, Vault values, storage objects or provider configuration. The encrypted archive and separate recovery key are outside the repository; the final November 11 revision-35 archive was uploaded to restricted owner-only personal Drive storage and downloaded for checksum verification. The owner reported saving its matching key separately. See RELEASE-READINESS-CHECK.md for exact evidence and exclusions.

Restore first into isolated local Postgres, with outgoing email and scheduling disabled. Validate row counts, revisions, format, grants and participant isolation with test identities. Never overwrite production solely to test a restore. Reapply migrations in recorded order, restore aggregate revision consistently, rotate/revoke restored credentials and withdraw stale public cards before exposing it. Require a reviewed operator restore decision.

Frontend rollback: use the last known good Sites saved version. The last deployed baseline before this review was Sites version58, source 11610e9f799a444d1968e37871821fc8a63f6477, and fb-collaboration v11. Select an exact known-good saved version for rollback. Reverting frontend does not revert SQL or persisted data; don't re-enable disabled legacy APIs or Sheets routes as a rollback shortcut.

## Monitoring and cost

Daily during beta: Supabase health, auth failures/429s, Edge error rate, database size, aggregate size and pending concerns; Resend delivery failures/bounces and daily/monthly account totals; Sites deployment errors. Inspect metadata/counts first, never copy private payloads into logs. In-app Refresh saved progress is manual, not a push-notification monitor. No external analytics or paid monitoring dependency was added.

Stop new approvals and outbound notification dispatch when provider usage approaches free allowances or abuse/error rates rise. Keep revocation, unsubscribe and support available. No paid project branch, compute upgrade or paid password protection may be enabled without separate approval. Verify actual account plans and quotas in provider dashboards; do not assume the shared email account has unused quota.

## Verified changes this release

The F&B organization was verified on the Free plan. Three expired, known founder/builder test grants were explicitly revoked by ID after matching their ownership and expiry; no credential history was deleted. All legacy client-executable SECURITY DEFINER API grants were removed (verified count zero). The daily `fb-beta-retention-and-metrics` job is installed; its maintenance command was executed successfully; subsequent scheduled runs should be monitored. Leaked-password protection remains a provider advisory; the application uses approved, verified-email sign-in, not a password form. No paid upgrade was authorized.

## Practical verification and remaining human checks

The offline recovery utility is scripts/verify-application-recovery.mjs. Its restore mode pins a new owner-only local Unix socket, rejects inherited PostgreSQL connection variables, starts no TCP listener, creates no schedulers and sends no mail. It verifies private role boundaries, disables restored credentials/email, and uses clearly labeled synthetic sessions to exercise report creation/privacy, manual operator triage, blocking, human/agent suspension and deletion of a disposable user across profile, project, public card, contribution, audit and cached-result references. No hosted account was deleted or modified by this drill. The local Auth identity table is a test stub, not real Supabase Auth.

Account removal is still an operator process: identify all owned/shared record IDs, document retention decisions with the requester, revoke access first, remove appropriate public material and private records, inspect cached request results/event details and backups, then remove the managed Auth identity through the authorized admin workflow. Legacy request-cache keys are opaque; review their result payloads and affected record references rather than guessing an owner from a hash. Never use the fixture-only deletion routine as an automatic production purge. A verified, empty disposable account completed the controlled hosted-Auth deletion drill; future shared-record deletion still needs individual retention review. The support round trip was verified by reading the test thread, including its Spam-labeled reply. Do not delete the founder/builder test accounts as part of the walkthrough.

Browser access was restored. The genuine two-account synthetic journey, desktop/mobile-emulated flow, hosted disposable-account deletion, approved SSL enforcement and owner-performed password rotation were completed. The authorized support test received a reply from support@getjidoka.com (the address used then) at 7:29 AM Eastern on November 11; Gmail labeled it Spam despite passing authentication checks. Review Spam during operations. This proves one round trip, not continuous staffing or future seven-day response times. Public beta stays approval-based, collaboration emails stay unavailable with scheduled dispatch inactive, and legacy Sheets submissions stay disabled. See RELEASE-READINESS-CHECK.md for the final launch disposition and caveats.

## November 13 operating update

Use [BETA-OPERATOR-QUICKSTART.md](BETA-OPERATOR-QUICKSTART.md) for guarded, exact-target approval, report triage, suspension and read-only deletion planning. The planner is local/owner-only and prints SQL for review; it introduces no anonymous or frontend administrative endpoint. Suspension must stop both human approval and agent access and withdraw public presence. New `publicPeople`, `publicProjects` and `publicCredits` references must be included in deletion/retention review alongside older cards and caches.

The current reviewed baseline is frontend Sites **67**, source `5dc5fbd120e5115f40d41ab2fe2e92c72704b759`, and `fb-collaboration` **13**, not the historical version-58/11 baseline above. Prefer an exact known-good saved frontend version and the matching reviewed backend source. Frontend rollback alone does not restore backend code or data. Update this baseline again after the readiness frontend publication; consult the dated release record.

Support recheck found the original November 11 “Received” reply from the published support address in Spam. This verifies that historical round trip, not continuous delivery or a fresh test email. Inspect Spam during daily operations. No new outbound support email was sent in this review.

The existing encrypted revision-35 production archive remains in owner storage. Its matching key is not on this computer; fresh restoration of that archive cannot be completed until the owner restores the separately saved key locally. Never paste it into chat. `node scripts/verify-application-recovery.mjs --self-test` tests encryption, schema/data roundtrip and operational fixtures with synthetic data in an isolated socket-only PostgreSQL database, then removes only that self-test's archive/key. A successful synthetic drill does not replace a current production-backup restore. New production snapshot export was not completed in this session; no new production archive was written.

Manual HTTP health checks are available through `scripts/check-release-health.mjs`. Provider log summaries are point-in-time evidence, not an always-on alert. As checked November 13: Supabase organization Free; database 13,203,123 bytes; aggregate stored size 19,204 bytes; revision 35; two approved accounts; zero pending access requests/reports; collaboration dispatch inactive; retention active and one successful scheduled run in the preceding day. Storage measurement does not establish remaining invocation/egress/email quotas. Published Free allowances and exclusions: https://supabase.com/pricing (checked November 13). No paid upgrade was enabled.

## Website hosting on Cloudflare

The site is moving from ChatGPT Sites to Cloudflare Workers' free plan (decided by the owner December 24, 2026, after the free Netlify account ran out of credits). `wrangler.jsonc` runs `scripts/build-site.mjs`, which copies only public files into `site-dist/`. `/opportunities/`, `/builders/`, `/people/`, `/project/`, `/mcp` and `/a2a/founder` run through `sandbox/site-routes.mjs`, which uses standard requests and responses. `cloudflare/worker.mjs` is the only Cloudflare-specific code, so another host needs only its own small adapter and build settings. `netlify.toml` and `netlify/` keep the older buildersandentrepreneurs.netlify.app copy building until it is turned off.

Order for the switch: publish the site; add its `/cloud-workspace.html` address to the Supabase redirect URLs; release `fb-beta-access` and `fb-collaboration`, which accept both addresses, and then `fb-auth-email`; test an access request, email link, email code and sign-out with an approved account. Update the Supabase Site URL after that passes. Keep the ChatGPT address allowed until it is retired. Do not release sign-in changes before the new address is live, because they send people there.

Merging to `main` did not release Edge Functions when checked on December 24, although the Supabase GitHub integration has "Deploy to production" on. Release them separately and compare the deployed source with the repository.

To change the address again, run `python3 scripts/build-search-metadata.py --site-url https://…` and update the origins listed in the Supabase functions, `sandbox/` and the agent files.

## Retired pages

`scripts/retired-pages.json` lists pages that stay in the repository but are not published, with the page each old address leads to. To bring one back, delete its line and rebuild. `node --test tests/site-hosting.test.cjs` checks that every destination is published.

## Owner alerts for new requests to join

`fb-beta-access` sends the owner a plain-text note about each new request. The address is the Supabase Edge secret `FB_OWNER_ALERT_TO`; keep it out of this repository. Replying to the note writes to the person who asked. If the secret is missing, requests are still saved and confirmed, and the log shows `fb-owner-alert-unconfirmed`.

## Where replies to our emails go

Replies to join, pitch-list and sign-in emails go to foundersandbuilders28@gmail.com. If the Supabase Edge secret `FB_REPLY_ALSO_TO` holds a valid address, replies go there too. Anyone who gets one of these emails can see both addresses. Keep the second address out of this repository. To stop using it, delete the secret; no code change is needed. The support address shown on the website and inside emails doesn't change.
