# MindAura AI

MindAura AI provides everyday wellness tools, a personal check-in dashboard, an educational library and an account-based AI conversation experience. The supplied source was reworked in place. See [release readiness](docs/PRODUCTION_READINESS.md) for operating limits and public release gates.

## Start locally

Use Node.js 24 and npm. From this directory:

```sh
npm ci
npm run dev
```

Open the Vite address printed in the terminal. Public pages, resources and breathing work without external credentials. To enable accounts, check-ins and Aura:

1. Create a fresh Supabase project or use an authorized staging project. Apply the migrations in `supabase/migrations`. Set up email confirmation, recovery redirects and an SMTP provider.
2. Copy `.env.example` to `config/.env`. Fill in the public Supabase settings, the matching server settings, the server-only service key for account deletion and authorized AI gateway settings.
3. Restart the dev server, or build with `npm run build` and start with `npm start`. The production listener defaults to `http://127.0.0.1:3000`.

The supplied root environment file is intentionally outside the configured environment directory. Use a freshly authorized environment for any live test.

## Verify

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm run test:coverage
npm audit --audit-level=high
npm run build
npm run check:release
npx playwright install chromium firefox webkit
npm run test:e2e
```

Playwright builds into `dist-test` and starts local fixtures for the AI and Supabase HTTP APIs. The database integration tests separately run the actual migrations through PGlite. Neither suite establishes live provider behavior.

## Project map

| Path                        | Contents                                                   |
| --------------------------- | ---------------------------------------------------------- |
| `src/routes`                | TanStack Start pages and metadata                          |
| `src/components`            | Wellness, chat, account and marketing UI                   |
| `src/lib`                   | AI adapters, validation, stream parsing and wellness rules |
| `src/integrations/supabase` | Browser sessions, server authentication and database types |
| `supabase/migrations`       | SQL schema, constraints, role policies and procedures      |
| `scripts`                   | Production HTTP server and release utilities               |
| `tests`                     | Unit, database, browser and fixture code                   |

- [Architecture](docs/ARCHITECTURE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Database](docs/DATABASE.md)
- [API](docs/API_DOCUMENTATION.md)
- [User guide](docs/USER_GUIDE.md)
- [Administration](docs/ADMIN_GUIDE.md)
- [Testing](docs/TEST_REPORT.md)
- [Feature verification](docs/FEATURE_VERIFICATION.md)
- [Ownership](docs/OWNERSHIP_STATUS.md)
