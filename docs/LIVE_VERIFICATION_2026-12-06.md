# Live service verification — 6 December 2026

## Scope and configuration

- Created the free **MindAura AI** Supabase organization and **MindAura AI Staging** project in `ap-south-1` (Mumbai), project ref `scmcjgazdvzbwvsiaoxu`.
- Applied both checked-in SQL files in `supabase/migrations/` in filename order through the Supabase SQL Editor. Both returned **Success. No rows returned**. The editor also enabled RLS on `private.usage`; the migration enables RLS on public data tables itself.
- Configured email/password Auth with email confirmation, a 12-character password minimum, secure password change, and exact local redirect URLs for `/dashboard` and `/reset-password`. Anonymous Auth and social providers remain disabled.
- Created a Groq staging API key expiring 6 March 2027. Configured the OpenAI-compatible chat completions endpoint, `openai/gpt-oss-20b` for chat, and `openai/gpt-oss-safeguard-20b` for triage.
- Stored the Supabase URL, publishable key, server secret key and Groq key in ignored `config/.env`. Removed inherited Windows access to this file; only the current user, SYSTEM and Administrators have permissions. `SITE_URL` remains unset so the local preview is not indexed. No secret is committed.

## Live results

The repeatable verifier is `node --env-file=config/.env scripts/live-verify.mjs`. It creates two random, confirmed synthetic Auth users under `example.invalid`, tests them, deletes one through the application's account endpoint, and removes the other with the Supabase admin API. Its last run passed **20/20 checks**:

| Area                   | Result                                                                                                                                       |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Anonymous data access  | Private preferences denied (HTTP 401); public article query allowed (HTTP 200).                                                              |
| Auth                   | Two synthetic users signed in through Supabase password Auth.                                                                                |
| Consent and RLS        | Preference, check-in and conversation writes succeeded with consent. Another user could neither read them nor write the owner's preferences. |
| Contact and publishing | Contact submission succeeded; another user could not read the message; an ordinary user could not publish an article.                        |
| AI access              | AI claim without consent was denied; anonymous `/api/chat` returned 401.                                                                     |
| Live AI                | An authenticated, consented message streamed Groq text and a completion event through `/api/chat` (HTTP 200).                                |
| Urgent safety          | An explicit synthetic self-harm message produced only the support event, with no generated reply.                                            |
| Deletion               | `/api/account/delete` returned 200 and the Auth record was gone.                                                                             |

Direct Groq calls returned `SUPPORT`, `URGENT` and `RESTRICTED` for three synthetic classifier examples. Both configured models returned HTTP 200. The free Groq safety model also returned HTTP 429 after three requests within one minute. The app fails closed with a generic stream error in that case; availability is limited by this shared provider quota. The database's per-account quota does not remove the provider's project-wide limit.

The configured production build passed. TypeScript, ESLint and all **22 local unit/database tests** passed. The browser regression suite passed **24 cases** across desktop and mobile Chromium, Firefox and WebKit; **16 extended journeys** were skipped by the existing suite outside desktop Chromium. `npm audit --omit=dev` found **0 vulnerabilities**. The running local app returned HTTP 200 on `/healthz`. The local `/readyz` intentionally remains 503 because it requires an HTTPS `SITE_URL` for deployment; deployment was excluded from this task.

## Pending and limits

- Email delivery and the real sign-up confirmation/recovery flow were not tested, as email setup was explicitly deferred. Synthetic confirmed users allowed live Auth and application testing without mailbox delivery.
- The SQL Editor executed the migration files but did not register them in Supabase CLI migration history. Before a future CLI `db push`, reconcile the remote migration ledger with these already applied files to prevent reapplication.
- No hosted deployment or HTTPS-origin test was performed. Browser camera/microphone permissions, optional face estimation, accessibility across devices, and the full browser journey were not retested against the live project in this run.
- Public community workflows and face estimation remain gated as documented in `PRODUCTION_READINESS.md`. Professional safety/legal review and live-device validation remain outstanding before public release.
- The Supabase server key has privileged scope and remains only in `config/.env`; rotate it if the workstation or chat transcript is shared. The Groq staging key expires on 6 March 2027.
