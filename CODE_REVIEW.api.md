---
paths:
  - 'src/index.tsx'
  - 'src/default-components.ts'
  - 'src/styles.ts'
  - 'src/internals.ts'
  - 'src/types/remoteFlows.ts'
  - 'src/flows/*.{ts,tsx}'
  - 'src/flows/**/*.{ts,tsx}'
  - 'scripts/check-flow-subpaths.ts'
  - 'docs/COMPONENT_CUSTOMIZATION.md'
---

## Public API surface

These files define the published partner APIs and contracts, except for files excluded by the package build. `tsdown.config.ts` builds `src/flows/**/*.{ts,tsx}` except `src/**/*.test.{ts,tsx}` and `src/**/tests`, and `scripts/check-flow-subpaths.ts` checks the same set while ignoring `src/**/*.test.{ts,tsx}` and `src/**/tests/**`. Test files (`*.test.{ts,tsx}`, including those under `__tests__` directories) and test-only fixtures, helpers or harnesses under `tests/` directories (for example `src/flows/**/tests/fixtures/**`, `src/flows/**/tests/helpers.ts` and `src/flows/**/tests/testHarness.tsx`) are not published and have no breaking-change or public-documentation requirements. Apply the expectations below only to published modules. Review changed code only and keep these expectations:

- Report any removed or renamed export from the public entry points other than ./internals, and any non-additive change to an exported public type or to a prop, hook parameters or return value, or flow bag type, as a breaking change marked with `!` in the commit title.
- The render-prop component and the headless hook of a flow must stay in sync.
- Every published flow module under src/flows/** is importable through the ./flows/* export, and scripts/check-flow-subpaths.ts pins flows/CostCalculator/api, flows/CostCalculator/context and flows/ContractAmendment/utils as partner subpaths; keep those exports working.
- Step component callback prop types (onSubmit, onSuccess, onError) are part of the public API: define and export them from the flow's types.ts, use them in the step component's props, and re-export them from the flow's index.ts and src/index.tsx.
- New public exports from entry points other than ./internals get the relevant partner-facing documentation (for example, the flow's README), and new public type exports are documented where appropriate.
- New customizable components keep their Components entry, their ComponentProps type, the lazy default registration and docs/COMPONENT_CUSTOMIZATION.md in sync; updates to docs/COMPONENT_CUSTOMIZATION.md and src/types/remoteFlows.ts are reserved for additions to the customizable component contract.
- The ./internals entry point has no semver guarantees and is excluded from breaking-change requirements, but still check its callers when changing it.
