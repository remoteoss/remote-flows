---
paths:
  - 'packages/core/src/form/scenarios/**'
  - 'packages/angular/src/forms/form-scenarios.test.ts'
---

## Shared form scenarios

- Form behaviour bugs (conditional visibility, computed or forced values, money conversion, initialValues, jsfModify) shared by core and Angular get a scenario in packages/core/src/form/scenarios/formScenarios.ts, not a framework-specific integration test. Keep integration tests for flow wiring.
- Each scenario runs against the core form engine in packages/core/src/form/scenarios/formScenarios.test.ts and the Angular form store in packages/angular/src/forms/form-scenarios.test.ts; React's jsfEngineContract.test.tsx also runs the shared FORM_SCENARIOS.
- Use minimal inline schemas unless the bug depends on a country fixture, and name scenarios after the behaviour, not the country or ticket. A test for a fix must fail without the fix.
