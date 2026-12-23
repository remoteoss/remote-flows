---
paths:
  - 'example/e2e/**'
  - 'apps/angular/e2e/**'
---

## End-to-end tests

- Review changed Playwright specs for stability: no fixed sleeps or timeouts, prefer role and label locators, and no dependence on test order or on data left by another spec.
- E2E runs against the real sandbox and never fakes the API: `page.route` may only pass requests through (for example `route.continue` for the Vercel bypass), while `fulfill`, `abort`, `routeFromHAR` and `routeWebSocket` are banned.
- If a scenario needs fake data, write it as a vitest + MSW test under src/, reusing src/tests/handlers.ts and the existing fixtures.
