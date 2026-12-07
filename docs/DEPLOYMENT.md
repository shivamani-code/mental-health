# Deployment

## Staging and production

Node.js 24 on a Linux container or a conventional Node host is the supported application target. Use HTTPS on a reverse proxy, with streaming and buffering configured for the AI endpoint. Set `HOST=0.0.0.0` when a container or private proxy needs to reach the listener. The bare listener defaults to loopback.

For Vercel, the build enables Nitro when Vercel sets `VERCEL=1`. It generates the Vercel Build Output API under `.vercel/output`; local builds still use `dist` and `npm start`. The Vercel TanStack Start preset works with the default `npm run build` command and no output-directory override. Use Node.js 24. Set the two `VITE_SUPABASE_*` variables for build time and the matching server variables plus Groq configuration as project environment variables. Keep the service-role and AI gateway keys server-only; never prefix them with `VITE_`. Set `SITE_URL` to the final HTTPS production origin after the domain is assigned, then add that exact origin's `/dashboard` and `/reset-password` paths in Supabase Auth redirect allowlist. Staging stays noindex by default; set `PUBLIC_INDEXING_ENABLED=true` only after public release review.

1. Run `npm ci`. Apply the SQL migrations to a fresh or reviewed authorized Supabase database. Set minimum password length, secure password change and email confirmation at the Auth provider.
2. Set the Supabase Auth Site URL and allow the exact approved origin's `/dashboard` and `/reset-password` callbacks. Add independent SMTP delivery, avoid wildcard redirects, and test real sign-up and recovery while staging.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` at build time. Supply the matching `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` at runtime for server-side requests.
4. Supply `SUPABASE_SERVICE_ROLE_KEY` exclusively as a server secret. Do the same for `AI_GATEWAY_KEY`. Configure the exact OpenAI-compatible chat completions endpoint, chat model and safety model. Both must accept the configured completion token parameter. The generation endpoint must support event streams and `[DONE]`.
5. Run `npm run build` and `npm start`. The replacement `config/.env` is optional when variables come from the host.
6. Check `/healthz`, then `/readyz`. Test live account workflows, isolation and AI safety before release. Keep `SITE_URL` empty while staging to prevent indexing. A private staging environment also requires network or identity access restrictions.
7. For the Docker target, supply the Vite public values as build args and all runtime credentials when launching the image. The supplied Dockerfile is unverified on this Windows host because Docker is unavailable.

The service stores configured AI usage caps in SQL. Separately configure host concurrency limits, trusted provider spend limits and uptime monitoring. Choose an approved provider and document processing terms, regions and retention before handling real user records.

## Backups, recovery and rollback

Use encrypted, access-restricted managed backups and a documented schedule. Test recovery into a fresh staging instance and test account isolation before restoring production. Never import private backups into a fixture. Log the database migration version and container/source identifier for each deployment.

Roll back the application to the last verified artifact if authentication, data writes or urgent resources regress. Retain forward-compatible DB changes when possible. If a schema rollback is necessary, approve data impact and restore in a controlled maintenance window after making a fresh backup. Rehearse this plan before launch.
