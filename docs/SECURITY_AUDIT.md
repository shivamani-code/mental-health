# Security audit

| Area                   | Implemented control                                                                                      | Remaining verification                                                |
| ---------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Private records        | SQL row policies, explicit ownership filters, administrator exclusions and foreign keys                  | Live Supabase JWT roles, email confirmation and pool configuration    |
| Administrative changes | Role checked in protected SQL procedures with action audit rows                                          | Staff MFA, audit retention and operational access reviews             |
| Credentials            | Public/server environment split, release scanner and no private environment files in archive             | Platform secret store, key rotation, repository history if available  |
| AI request processing  | Verified user, consent, per-account minute/day quotas, bounded streams and timeouts                      | Gateway spend cap, proxy rate and connection limits, model evaluation |
| Rendering              | React text, Markdown without raw HTML, external links or embedded images, response nonce and protections | Independent review, production proxy coverage and monitoring          |
| Deletion               | Fresh password verification and service-key deletion on the authenticated user ID                        | Hosted Auth deletion, retention against backups and providers         |

No exploit development or production system testing was performed. Database isolation tests used two users, an anonymous role and an admin. A credential-pattern scanner checks release files and built browser assets. It is intentionally heuristic and does not inspect the supplied root private environment file.
