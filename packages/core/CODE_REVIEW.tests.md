---
paths:
  - '**/*.test.ts'
---

## Core tests

- Tests for core code sit next to it as *.test.ts. They use real objects and injected fakes and cannot import src/ (no MSW handlers or test providers), so API calls are not mocked with MSW here. For the client factory, assert on the real client's getConfig(), not on a mock of it. Tests for the React wrappers stay under src/.
- Do not unit-test thin API wrappers under packages/core/src/api: test only real logic such as branching, precedence, payload reshaping, transformation or error mapping.
