---
paths:
  - 'package.json'
  - 'tsdown.config.ts'
  - '.sizelimit.json'
  - 'scripts/check-flow-subpaths.ts'
---

## Package exports and bundle

- The package ships multiple ESM entry points (`.`, `./internals`, `./default-components`, `./flows/*`, `./styles`, `./styles.css`, `./index.css`) built as separate chunks by tsdown. Keep package.json exports and tsdown entries in sync, keep react and react-dom external, and keep react-hook-form and its resolver bundled as configured.
- Do not remove or rename a published entry point or partner subpath, and do not widen bundled dependencies or raise the bundle size limits in .sizelimit.json without a clear justification.
- Keep the partner subpaths pinned by scripts/check-flow-subpaths.ts exported and importable, and keep every flow module importable through ./flows/*; the ./internals entry point has no semver guarantees.
- Keep pnpm run check-exports and pnpm run size:check passing.
