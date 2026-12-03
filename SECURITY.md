# Security

Report private issues to the authorized deployment operator through the deployment’s published security contact. Use the signed-in contact form for routine product questions and leave sensitive information out of submissions.

Private data access is enforced in Postgres. Server AI and account deletion endpoints verify the caller with Supabase. Production responses use a script nonce, content restrictions, frame protection, and no-store for private routes and responses. No third-party JavaScript or model weights are distributed.

Before public launch, assign a security contact, review the deployed proxy and Supabase configuration, verify backups and restore procedures, rotate previously distributed credentials where applicable, and exercise the incident response procedure in staging. See [security audit](docs/SECURITY_AUDIT.md).
