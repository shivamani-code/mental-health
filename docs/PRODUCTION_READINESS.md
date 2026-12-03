# Production readiness

**Local engineering candidate. Public release is blocked.**

| Readiness area         | Status                                                                                                                                                                                                                             |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Engineering            | Core pages, account data, chat transport, deterministic wellness summaries, reminder settings, articles and authorized inbox operations have implementation and local test evidence.                                               |
| Deployment             | Source, reproducible dependency lockfile, migrations, Node launcher, Dockerfile and CI workflow are included. Docker image startup and remote CI still need verification.                                                          |
| Security               | Local authorization, storage isolation, quota, input validation, session rejection and release scanning have test evidence. Production configuration, operational controls and independent security assessment are still required. |
| Copyright and branding | Source attribution preserved. Deployment and commercial rights have not been granted or independently verified. The original PDF and model assets are withheld from distribution.                                                  |
| AI safety              | Synthetic scenarios and isolation tests pass locally when recorded in the test report. Provider behavior, language quality, triage calibration and qualified mental health review remain release gates.                            |
| Connected services     | The original Supabase project was never contacted. No authorized replacement Supabase, SMTP, or AI staging credentials were provided.                                                                                              |
| Operations             | Community is closed. Facial-expression estimation is off by default. Reminders depend on an open, visible dashboard.                                                                                                               |

## Required owner actions

1. Obtain written authority for source, brand and public distribution. Appoint the operator and security and privacy contacts.
2. Provision an authorized staging Supabase project, SMTP, and a model provider. Provide their non-production credentials securely.
3. Verify staging DB migrations, authentication, user isolation, email, export/deletion, provider limits and real multilingual safety evaluations. Run additional manual accessibility and physical-device checks.
4. Approve the legally reviewed policies, regional availability and retention plan. Have qualified mental health reviewers assess crisis handling and communications.
5. Enable optional features only once validated. For community, complete features and staff moderation before launch. For expressions, clear weights and training provenance, then verify the local model behavior.

The archive name identifies the requested delivery artifact. Its contents are a private candidate for review and authorized staging only. See [feature verification](FEATURE_VERIFICATION.md) for the detailed limitations.
