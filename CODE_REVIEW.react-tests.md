---
paths:
  - 'src/**/*.test.{ts,tsx}'
  - 'src/**/tests/**'
  - 'src/**/__tests__/**'
  - 'src/tests/**'
---

## React tests

These expectations apply to React tests and test helpers under src/:

- APIs are mocked with MSW; `vi.mock` of the generated client is a finding, including `vi.mock('@/src/client')`. Use the shared handlers in src/tests/handlers.ts and server in src/tests/server.ts, overriding endpoints with server.use inside beforeEach.
- Wrap React Query consumers in a `QueryClientProvider` with the shared `queryClient` and `TestProviders` from src/tests/testHelpers.tsx, and clear the query client between tests.
- Schema fixtures include the response envelope and live under tests/fixtures/<form>/, re-exported from that folder's index.ts.
- Form behaviour bugs (conditional visibility, computed or forced values, money conversion, initialValues, jsfModify) in React get a situation, not an integration test: add an entry to src/common/tests/jsfEngineSituations.ts, which runs against every jsf engine and useHeadlessForm strategy in src/common/tests/jsfEngineContract.test.tsx. If core and Angular share the behaviour, add it to packages/core/src/form/scenarios/formScenarios.ts instead; jsfEngineContract.test.tsx also runs those shared FORM_SCENARIOS. Use minimal inline schemas unless the bug depends on a country fixture, and name situations after the behaviour, not the country or ticket. Keep integration tests for flow wiring.
- Use the `assertRadioValue` helper for radio assertions instead of manually querying and asserting.
