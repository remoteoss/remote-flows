---
paths:
  - '.github/workflows/**'
  - '.gitlab-ci.yml'
  - '.gitlab/**'
---

## CI configuration

Review workflow and pipeline changes with these expectations:

- No secrets committed to the repository or exposed to logs or untrusted pull-request code; pin actions and container images to a full commit SHA or exact version.
- Keep least-privilege permissions, explicit timeouts, concurrency control and safe shell handling; do not let a step with `|| true` hide a real failure.
- Do not weaken or bypass required checks: build, format, exports, core exports and package checks, lint, type-check, tests and bundle size limits, including the shared `pnpm run ci` script.
- `.github/workflows/release.yml` publishes from a `v<version>` tag: keep its tag-to-package.json version check, build and test gate, provenance publication and GitHub release steps.
- `.github/workflows/ci-main.yml` deploys production from `main` without re-running the checks.
- `.github/workflows/zizmor.yml` audits workflows with zizmor and must keep running on workflow changes.
- Merge request titles follow conventional commits (`type(scope): subject` with type feat, fix, chore, docs, refactor, test, style, perf, ci, build or revert, an optional scope, and `!` before the colon only for a breaking change), with no ticket IDs, links or merge request references; keep the pipeline check that enforces this. Release merge requests from a `release/<version>` branch are exceptions: `<version>` and `Hotfix <version>` are valid titles there.
