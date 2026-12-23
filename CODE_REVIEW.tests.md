---
paths:
  - '**/*.test.{ts,tsx}'
  - 'src/**/tests/**'
  - 'src/**/__tests__/**'
  - 'src/tests/**'
---

## Tests

Review changed tests for meaningful assertions and isolation:

- Vitest globals are enabled, so importing describe, it, expect or vi from vitest is a finding; the same applies to importing beforeEach or afterEach.
- `vi.mock` of the generated client is a finding in any workspace, including `vi.mock('@/src/client')`.
- Follow the React and core test rules for their respective API mocking conventions. Angular package tests and example Vitest tests that exercise API calls use the shared MSW server in `src/tests/server.ts`.
- In `scripts/`, keep the existing test seam: use injected fakes for helpers, a `globalThis.fetch` spy for direct fetch calls, and MSW when testing through the generated client.
- `toHaveBeenCalledWith` must assert the exact shape. Assertions use exact object matching, not `expect.objectContaining()`.
- Report fixed sleeps, timeouts, skipped or focused tests, and deleted assertions. A test for a fix must fail without the fix. Clear mocks between tests.
- Never set timeout, asyncUtilTimeout, testTimeout or hookTimeout, and never await a `new Promise((resolve) => setTimeout(resolve, ms))`; a test that needs time awaits the real condition or uses `vi.useFakeTimers()`. Remove legacy timeouts and sleeps when touching the test; a negative assertion that needs a real wait says why in the description.
- Do not add hardcoded dates the code compares with today; build them from `new Date()` or freeze the clock with `vi.setSystemTime()`.
- Keep tests minimal and focused, and use `vi.fn()` only for consumer callbacks or the rare test that asserts on request arguments.
