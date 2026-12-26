# Members' assistants (ChatGPT, Claude, Gemini, Grok)

Status: live since December 24, 2026. No real assistant has connected yet.

A member adds `https://community.foundersandbuilders.workers.dev/assistant` to their assistant, signs in on `assistant-approve.html` and picks a level:

| Level | What it allows |
| --- | --- |
| `ask` (default) | Look things up. Offers, messages and drafts wait for the member's approval. |
| `look` | Look things up only. |
| `send` | Offers and messages go out directly, 10 a day, marked as sent by the assistant. Drafts of needs still wait. |

No level can confirm terms, publish, review, pay, delete or change an account.

## What an assistant reads first

`scripts/build-site.mjs` writes `/llms.txt` (a plain guide) and `/events.json` from `scripts/machine-guide.mjs`, which takes the schedule from `community-events.js`. `scripts/build-search-metadata.py` puts the same facts on the pages as schema.org data; rerun it after changing events or questions. `/mcp` (`sandbox/discovery-mcp.mjs`) answers public look-ups without sign-in.

## How it works

- `sandbox/site-routes.mjs` serves the two OAuth documents and forwards `/assistant` and `/oauth/*` to the `fb-collaboration` function. Any host can do this.
- `supabase/functions/fb-collaboration/assistants.mjs` holds the OAuth 2.1 server (PKCE S256, dynamic registration), the tools and the approvals. State lives in `state.assistants`; there is no migration.
- Keys are ours, not Supabase's. **Keep Supabase's own OAuth server off:** its tokens act as the whole account. `handler.mjs` also refuses any token issued to an app.
- Keys are stored hashed. Access lasts an hour, a connection ends after 90 unused days, and disconnecting or losing membership ends it at once. A replayed code or old refresh key closes the connection. Google asks for refresh keys that do not change, so Gemini is the one exception to replacement.
- Registration is signed, not stored, using the function's private key. Changing that key means Gemini, ChatGPT, Claude and Grok must be connected again.
- Return addresses are an exact list in `APPS`. Grok's web address comes from other projects' public reports, so check it first with a real account. The others come from each company's documentation.

## Release order

1. Release `fb-collaboration` with `assistants.mjs`, `handler.mjs` and `index.ts`.
2. Publish the website.
3. Connect one real account of each assistant, starting at `look`, then try an approval and a disconnect.

If the site address changes, update `site` in `index.ts` and `SITE` in `site-routes.mjs`. Members then connect again.
