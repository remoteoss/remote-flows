# Development Guide

This guide is for internal developers working on the `@remoteoss/remote-flows` package.

## Table of Contents

- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Testing](#testing)
- [Bundle Size Management](#bundle-size-management)
- [CI/CD](#cicd)
- [Release Process](#release-process)

## Getting Started

### Prerequisites

- Node.js 24.15
- pnpm, through Corepack (`corepack enable`). The root `package.json` pins the version in `packageManager`.
- npm, for the example app (`example/` still uses npm)

### Setup

1. Clone the repository:

```bash
git clone https://github.com/remoteoss/remote-flows.git
cd remote-flows
```

2. Install dependencies:

```bash
pnpm install
```

3. Build the package in watch mode:

```bash
pnpm run dev
```

4. Set up the example app. It depends on the package through `file:..`, so `npm install` links your local checkout:

```bash
cd example
npm install
```

5. Create `.env` file in the example directory:

```env
VITE_CLIENT_ID=your_client_id
REMOTE_CLIENT_SECRET=your_client_secret
REMOTE_REFRESH_TOKEN=your_refresh_token
VITE_REMOTE_GATEWAY=partners # for sandbox
# VITE_REMOTE_GATEWAY=production # for production
```

6. Start the example app:

```bash
npm run dev
```

The example app will be available at `http://localhost:3001`.

## Development Workflow

### Available Scripts

- `pnpm run dev` - Build the package in watch mode
- `pnpm run build` - Build the package for production
- `pnpm run test` - Run tests
- `pnpm run type-check` - Run TypeScript type checking
- `pnpm run format` - Format code with oxfmt
- `pnpm run ci` - Run the full local CI: build, format check, exports check, lint, type check and tests. Use `pnpm run ci`: `pnpm ci` is pnpm's own clean install and does not run this script
- `pnpm run dump:schema --country=XXX [--form=contract_details|employment_basic_information] [--version=N|latest]` - Dump a country schema from the sandbox gateway to `.schema-dumps/`. Basic information defaults to the example app's pinned version, other forms to latest
- `pnpm run size` - Analyze bundle size
- `pnpm run size:check` - Check if bundle size is within limits
- `pnpm run size:badge` - Generate badge and history data

### Code Structure

```
remote-flows/
├── src/
│   ├── flows/           # Flow components (CostCalculator, Termination, etc.)
│   ├── components/      # Shared components
│   ├── hooks/           # Custom React hooks
│   └── utils/           # Utility functions
├── example/             # Example application
├── scripts/             # Build and analysis scripts
└── .github/             # CI/CD workflows
```

## Testing

Run the test suite:

```bash
pnpm run test
```

Run type checking:

```bash
pnpm run type-check
```

## Bundle Size Management

We have automated bundle size tracking to ensure the package stays performant.

### Size Limits

Size limits are defined in `.sizelimit.json`:

```json
{
  "limits": {
    "total": 524288, // 512 KB (raw)
    "totalGzip": 131072, // 128 KB (gzip)
    "css": 20480, // 20 KB (raw)
    "cssGzip": 10240, // 10 KB (gzip)
    "maxChunkSize": 262144, // 256 KB (raw)
    "maxChunkSizeGzip": 65536 // 64 KB (gzip)
  }
}
```

### Analyzing Bundle Size

To analyze the current bundle size:

```bash
pnpm run size
```

This will output:

- Total bundle size (raw and gzipped)
- JavaScript breakdown
- CSS breakdown
- Top 10 largest files
- JSON report in `out/bundle-analysis.json`

### Checking Size Limits

To verify the bundle is within limits:

```bash
pnpm run size:check
```

This command will fail if any limits are exceeded.

### Size Comparison

The comparison script compares two bundle analyses:

```bash
pnpm exec tsx scripts/compare-sizes.ts out/base-bundle.json out/current-bundle.json
```

This generates a detailed markdown report showing:

- Size changes (current vs previous)
- Percentage changes
- Limit violations
- File-by-file comparison

## CI/CD

### Workflows

#### CI Workflow (`.github/workflows/ci.yml`)

Runs on every push and pull request:

- Type checking
- Tests
- Build
- Format check

#### Size Check Workflow (`.github/workflows/size-check.yml`)

Runs on pull requests to `main`:

- Analyzes bundle size for both PR and base branch
- Posts comparison report as PR comment
- Fails if size limits are exceeded
- Shows current size when comparison isn't available (e.g., when adding new features)

#### Release Workflow (`.github/workflows/release.yml`)

Runs when a version tag (`v1.2.3`) reaches GitHub, never on a push to `main`:

- Checks that the tag matches the `package.json` version of the tagged commit
- Builds, tests and publishes the package to npm with provenance, unless that version is already on npm
- Creates the GitHub release on the tag, unless it already exists

The release does not bump or publish the internal core package (`@remoteoss/remote-flows-core`). Its version is changed by hand in a PR and published manually; see `packages/core/README.md`.

#### PR Preview Workflow (`.github/workflows/pr-preview.yml`)

Runs on pull requests carrying the `preview-pkg` label:

- Builds the PR and publishes it to [pkg.pr.new](https://pkg.pr.new), not to npm
- Posts a comment on the PR with the install command, for example `npm i https://pkg.pr.new/@remoteoss/remote-flows@<pr-number>`
- Rebuilds on every push while the label stays on the PR
- Needs the pkg.pr.new GitHub app installed on the repository

Use it to let a partner try a fix while the PR is still in review. Preview builds are not releases: they are not versioned and should not go to production.

### Bundle Size Reporting

When you open a PR, the size-check workflow will automatically:

1. Build and analyze your PR's bundle
2. Build and analyze the base branch bundle
3. Compare the two and post a detailed report

The report includes:

- Size changes with percentage differences
- Current size vs limits
- Violations (if any)
- Largest files with changes
- Full file breakdown in collapsible section

If the comparison script doesn't exist in the base branch (e.g., when adding this feature), it will show the current PR's bundle size instead.

### Bundle Size Badge

The repository includes an automated bundle size badge in the README that updates on every push to `main`.

**Badge Setup**: See [Bundle Size Badge Setup Guide](./docs/BUNDLE_SIZE_BADGE_SETUP.md) for complete setup instructions.

The badge workflow (`.github/workflows/update-badge.yml`):

- Builds and analyzes the bundle on every push to `main`
- Updates a GitHub Gist with current size and historical data
- Powers a shields.io badge in the README
- Tracks the last 50 size measurements for trend analysis

**Badge Colors**:

- 🟢 Green: < 120 KB gzipped
- 🟡 Yellow: 120-150 KB gzipped
- 🔴 Red: > 150 KB gzipped

**Testing badge generation locally**:

First, generate the bundle analysis and badge data:

```bash
pnpm run build
pnpm run size --output out/bundle-analysis.json
pnpm run size:badge out/bundle-analysis.json
```

This creates `out/size-data.json` with the shields.io endpoint format:

```json
{
  "schemaVersion": 1,
  "label": "bundle size",
  "message": "150.57 KB",
  "color": "brightgreen"
}
```

This format is ready to be uploaded directly to the GitHub Gist for use with the shields.io endpoint badge.

**Manually updating the badge**:

If you need to manually update the GitHub Gist with the latest badge data:

```bash
./scripts/update-gist.sh YOUR_GIST_TOKEN
```

Or set the token as an environment variable:

```bash
export GIST_TOKEN=your_token
./scripts/update-gist.sh
```

This is useful when testing badge changes or when you need to update the badge without pushing to `main`.

## Release Process

Releases are published to npm from GitHub, with provenance, by the Release workflow. It starts when a version tag `vX.Y.Z` reaches GitHub, and only then. Development happens in Remote's internal repository (see [CONTRIBUTING.md](./CONTRIBUTING.md)): its pipeline on `main` creates the version tags, and the mirror pushes them to GitHub with `main`. Nobody creates or pushes a version tag on GitHub by hand.

The release scripts run from a clone whose `origin` is that repository, with `glab` installed and logged in (`brew install glab`, then `glab auth login`). They stop when `origin` is GitHub, which only receives the mirror.

### Normal Release (from main)

1. Check out `main` and pull: the script refuses to run on anything else than an up-to-date `main`.
2. Run `pnpm run release`. It reads the commit titles since the last version tag, proposes the version bump (confirm or change it), updates `package.json` and `CHANGELOG.md`, pushes a `release/X.Y.Z` branch and opens a merge request titled `X.Y.Z`. It stops if the tag `vX.Y.Z` already exists.
3. Get it reviewed and merge it.
4. The pipeline on `main` sees the new version and creates the tag `vX.Y.Z` on the commit that changed it. The mirror pushes the tag to GitHub.
5. The tag starts the Release workflow on GitHub, which publishes to npm and creates the GitHub release.

The version bump comes from the [conventional commit](https://www.conventionalcommits.org/) titles: `feat` gives a minor, `!` before the colon (`feat!:`, `fix(scope)!:`) gives a major, anything else a patch. Merge requests are squashed into their title alone, so a `BREAKING CHANGE:` footer in a commit body never reaches `main`: mark a breaking change with `!` in the title.

### Hotfix Release (from a specific version)

For urgent fixes that need to be released from a previous version without including unreleased changes from main.

#### When to Use Hotfixes

- Critical bugs in production that can't wait for the next regular release
- Security vulnerabilities that need immediate patching
- Breaking issues affecting users on a specific version

**Note**: Hotfixes always bump the patch version only (e.g., 1.2.2 → 1.2.3), never minor or major versions.

#### Step 1: Create Hotfix Branch

Start from the version tag you want to hotfix:

```bash
# Example: Create hotfix for v1.2.2
git fetch origin main --tags
git checkout -b hotfix-branch v1.2.2
# The tag carries the scripts and the release workflow of its time: take today's.
git checkout origin/main -- scripts/release-hotfix.ts scripts/forge.ts .github/workflows/release.yml
```

A tag starts the release workflow file of the commit it points to. Every tag made before the workflow moved to tags has a `release.yml` that never starts on a tag, so the hotfix branch must carry the current one.

#### Step 2: Make Your Fix

Make your changes and commit them using conventional commits:

```bash
# Make your changes
git add .
git commit -m "fix: description of the hotfix"
```

#### Step 3: Prepare Version and Changelog

Run the hotfix release script:

```bash
pnpm run release:fix
```

On a tag from before the move to pnpm (no `pnpm-lock.yaml`), run `npm install` and `npx tsx scripts/release-hotfix.ts` instead. The release workflow picks npm or pnpm from the lockfile of the release branch.

This script will:

- Show the current version (e.g., 1.2.2)
- Prompt you to enter the hotfix description (e.g., "- Fix authentication timeout issue")
- Bump to the next patch version (e.g., 1.2.3)
- Update CHANGELOG.md with your description
- Take `.github/workflows/release.yml` from `main` again, in case Step 1 missed it
- Create a release branch (e.g., `release/1.2.3`)
- Push the branch, open a merge request titled `Hotfix 1.2.3`, and print the command that creates the tag

#### Step 4: Review (Don't Merge Yet)

Get the merge request reviewed but **do not merge it yet**: the release is published from the release branch.

#### Step 5: Create the Tag

A maintainer creates the tag `v1.2.3` on the last commit of the release branch, with the command the script printed. The mirror pushes it to GitHub, where the Release workflow:

- Builds and tests the tagged commit
- Publishes to npm with `--tag legacy` when the version is older than npm's `latest`, so a hotfix of an old line doesn't take the `latest` tag
- Creates the GitHub release, not marked as the latest one when it went out as `legacy`

#### Step 6: Close the Merge Request

After the release workflow completes successfully, close the merge request without merging it: its version and changelog belong to the old line, and would take `main`'s version backwards. If `main` needs the fix too, cherry-pick the fix commit into a merge request of its own.

### Running the Release Workflow Again

If the workflow failed after the tag reached GitHub (npm down, a flaky test), run it again: **Actions → Release → Run workflow**, and pick the tag, not a branch. It skips npm when the version is already published and the GitHub release when it already exists. Never create a new tag for the same version.

If a tag points to a commit that still has the old `release.yml` (a hotfix branch made without Step 1's last command), no workflow starts when it arrives. Run that old workflow by hand: **Run workflow**, pick the tag, and give the tag as its `ref` input.

### Known Limits of the Scripts

- `pnpm run ci:digest` reads the latest pipeline of the merge request or branch when `origin` is on GitLab, and the GitHub checks otherwise.
- `pnpm run release` and `pnpm run release:fix` stop when `origin` is GitHub.
- `pnpm run flaky:digest` on GitLab reads `out/flaky-tests.json` from the latest runs of the unit test job, on `main` and on merge requests together; `--runs` counts both. Failures count on `main` only, as on GitHub.
- `pnpm run worktree --pr <number>` takes a merge request number when `origin` is on GitLab.
- The changelog links an entry to its pull request when the title ends with `(#123)`, and to its commit on GitHub otherwise.
- The scripts only know `github.com` and GitLab hosts as `origin`. The digests and `worktree --pr` still work with `gh` when `origin` is GitHub.

### Version Numbering

Follow semantic versioning:

- **Patch** (0.0.x): Bug fixes, security patches (used for hotfixes)
- **Minor** (0.x.0): New features, backward-compatible changes
- **Major** (x.0.0): Breaking changes

## Tips & Best Practices

### Keep Bundle Size Small

- Tree-shake unused code
- Lazy load heavy components
- Monitor the size report on every PR
- Consider alternatives before adding large dependencies

### Code Quality

- Run `pnpm run format` before committing
- Ensure `pnpm run type-check` passes
- Write tests for new features
- Update flow-specific READMEs when changing APIs

### Working with Flows

Each flow has its own README:

- [Cost Calculator](./src/flows/CostCalculator/README.md)
- [Termination](./src/flows/Termination/README.md)
- [Contract Amendment](./src/flows/ContractAmendment/README.md)
- [Onboarding](./src/flows/Onboarding/README.md)

When modifying a flow, update its README accordingly.

## Troubleshooting

### Bundle size check failing in CI

1. Run `pnpm run size:check` locally to see violations
2. Run `pnpm run size` to see detailed breakdown
3. Identify large files or new dependencies
4. Optimize or split code as needed
5. If the increase is justified, update limits in `.sizelimit.json`

### Example app not updating

1. Ensure `example/node_modules/@remoteoss/remote-flows` links to the repo root (run `npm install` in `example/`)
2. Restart both the package dev server and example dev server
3. Check for build errors in both terminals

### Type errors in development

1. Run `pnpm run type-check` to see all errors
2. Ensure dependencies are up to date
3. Check for TypeScript version compatibility
