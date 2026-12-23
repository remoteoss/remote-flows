---
description: Entry points, bundle externals and size limits
paths:
  - 'package.json'
  - 'tsdown.config.ts'
  - '.sizelimit.json'
  - 'src/index.tsx'
  - 'src/internals.ts'
  - 'src/default-components.ts'
  - 'src/styles.ts'
---

# Package exports and bundle

[package.json](../../package.json) ships **multiple ESM entry points** — `.`, `./internals`, `./default-components`, `./flows/*`, `./styles`, `./styles.css`, `./index.css`. tsdown builds each as a separate chunk ([tsdown.config.ts](../../tsdown.config.ts)), `react`/`react-dom` are externals, `react-hook-form` + `@hookform/resolvers` are bundled (`noExternal`). Bundle limits in [.sizelimit.json](../../.sizelimit.json) are enforced in CI. The `internals` entry point has **no semver guarantees**. `./flows/*` is a legacy wildcard export kept only to avoid breaking the partner subpaths pinned in `scripts/check-flow-subpaths.ts` (`flows/CostCalculator/api`, `flows/CostCalculator/context`, `flows/ContractAmendment/utils`); all other modules under `src/flows/**` not re-exported from `src/index.tsx` are internal and carry **no semver guarantees**.
