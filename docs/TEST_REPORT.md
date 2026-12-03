# Test report

The local reproducibility checks use Windows and Node.js 24.22.3. Live Supabase, email delivery, real AI, and physical media hardware are outside the fixture environment.

## Automated verification

| Check                   | Command                        | Result                                                                                                                                   |
| ----------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript              | `npm run typecheck`            | Passed.                                                                                                                                  |
| ESLint                  | `npm run lint`                 | Passed.                                                                                                                                  |
| Formatting              | `npm run format:check`         | Passed.                                                                                                                                  |
| Dependency scan         | `npm audit --audit-level=high` | Zero findings in the installed lockfile.                                                                                                 |
| Release credential scan | `npm run check:release`        | See final packaged verification below.                                                                                                   |
| Unit tests              | `npm test`                     | 14 unit tests passed.                                                                                                                    |
| SQL integration         | `npm test`                     | Eight tests passed using both real migrations in embedded Postgres via PGlite.                                                           |
| Targeted coverage       | `npm run test:coverage`        | 100% line, 98.18% branch and 94.74% function coverage for the three exercised modules. This is not the coverage of the full application. |
| Production build        | `npm run build`                | Built both browser and SSR targets.                                                                                                      |
| Production launch       | `npm start`                    | Started on loopback and served the landing page and health endpoint with no credentials. Readiness correctly reports setup required.     |

Playwright was run against the production browser and SSR build in a separate test output directory with local fixture services. The clean extracted copy passed 24 browser cases, with 16 planned skips and zero failures. Browser test skips represent four extended workflows intentionally restricted to desktop Chromium, with smoke workflows still run on every configured engine.

## Accessibility, layout and performance

Chromium checked landing overflow at 320, 360, 375, 390, 414, 768, 820, 1024, 1280, 1440 and 1920 px. The asset evidence captures mobile at 390 px, tablet at 820 px and desktop at 1440 px. Axe checked the landing page against WCAG 2.x automated tags. This does not establish WCAG conformance.

Lighthouse 13.7.0 ran on the locally served production build using its default mobile profile with Chromium. The site had no public origin configured and returned noindex. The table reports this preview configuration.

| Page    | Performance | Accessibility | Best practices | SEO |    LCP | CLS |    TBT |
| ------- | ----------: | ------------: | -------------: | --: | -----: | --: | -----: |
| Landing |          98 |           100 |            100 |  63 | 0.99 s |   0 | 161 ms |
| Library |         100 |           100 |            100 |  63 | 0.91 s |   0 |   9 ms |

The main SEO failure was crawlability with staging indexing disabled. INP requires representative interaction or field data and was not measured. These are local lab measurements, with no geographic distribution, CDN latency or real backend services.

## Fresh archive and browser verification

A fresh temporary directory was populated by extracting the candidate source ZIP. It started without dependencies or build output. The following succeeded there: npm ci, TypeScript, ESLint, Prettier, both test files, targeted coverage, dependency audit, production build, release scan, HTTP smoke checks and Playwright.

| Browser                 | Passed | Skipped | Failed |
| ----------------------- | -----: | ------: | -----: |
| Chromium desktop        |      8 |       0 |      0 |
| Firefox desktop         |      4 |       4 |      0 |
| WebKit desktop          |      4 |       4 |      0 |
| Chrome mobile emulation |      4 |       4 |      0 |
| Safari mobile emulation |      4 |       4 |      0 |
| Total                   |     24 |      16 |      0 |

The earlier runs reproduced a React effect cleanup error while streaming, a fixture network port blocked by Node Fetch, incomplete Auth fixture behavior, and WebKit test navigation before hydration. The cleanup was corrected, the fixture was repaired, and the WebKit smoke waits for hydration. Four repeated WebKit/Safari route checks and the final full run passed.

The fresh dependency install printed a deprecation notice for Recharts 2.15.4. No known npm vulnerability was reported in the audited lockfile. The next chart-library upgrade needs compatibility testing.

## AI evaluation

The synthetic [evaluation cases](../tests/ai-evaluation-cases.json) describe language, safety and error-handling expectations for staging. The rules and local HTTP fixture were tested. No live answers were collected or graded, and no real-user data was used.

## Gaps

Hosted tests for real email verification and recovery, Supabase policies through authenticated HTTP, actual AI streaming, provider downtime, representative model outputs, physical cameras, dictation, notification delivery, accessibility with assistive technology, and container deployment remain pending. Public community workflows are blocked. Face models are disabled pending rights and verification.
