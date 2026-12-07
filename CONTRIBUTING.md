# Contributing to Remote Flows

## Where development happens

Development of Remote Flows happens in Remote's internal repository. The GitHub repository, [remoteoss/remote-flows](https://github.com/remoteoss/remote-flows), is an exact mirror of it, and releases are published to npm from GitHub, with provenance.

## Issues

Issues are welcome on GitHub: they remain our support channel for bug reports and questions. Open one at [github.com/remoteoss/remote-flows/issues](https://github.com/remoteoss/remote-flows/issues).

## Pull requests

Pull requests are welcome too. A maintainer reviews them and carries the change over, with credit to the author.

Before opening one:

- See [DEVELOPMENT.md](./DEVELOPMENT.md) for setup, tests and bundle size checks.
- Try your change in the [example app](./example).
- Give it a [conventional commit](https://www.conventionalcommits.org/) title, such as `fix: ...` or `feat: ...`.

## How a change lands

This part is for maintainers, who work in the internal repository.

- Every change is a merge request into `main`. Pushing a branch alone starts no pipeline: the merge request's pipeline runs the checks.
- That pipeline must pass, and the discussions must be resolved, before the merge request can merge. The preview deployments and the end-to-end tests are allowed to fail there: a red one does not block the merge, but look at why it failed.
- The pipeline tests the branch as merged into the current `main`, not the branch alone. A branch that is behind `main` does not need a rebase: rebase only when it conflicts with `main`. When `main` has moved since the last pipeline in a way that could break the change, run the pipeline again before merging.
- At merge, the branch is squashed into one commit, and that commit is merged into `main` with a merge commit. Both commits take the merge request title as their whole message: the description and the branch's own commits are not kept.
- Both commits are public: the mirror pushes `main` to GitHub as soon as the merge lands.

### The merge request title

The title becomes the public commit, and the release scripts read it to pick the next version and write the changelog, so every merge request pipeline checks it:

- `type(scope): subject`, where the type is one of `feat`, `fix`, `chore`, `docs`, `refactor`, `test`, `style`, `perf`, `ci`, `build` or `revert`, and the scope is optional. For example `feat(onboarding): skip initial signature email`.
- `type(scope)!: subject` for a breaking change. The commit has no body, so `!` is the only way to mark one: a `BREAKING CHANGE` line in the description is lost.
- A release is cut by a maintainer with `pnpm run release` (see [DEVELOPMENT.md](./DEVELOPMENT.md#release-process)). It reads the titles merged since the last release and takes the biggest change: a major if one has a `!`, a minor if one is a `feat`, a patch otherwise.
- A release merge request, from a `release/<version>` branch, is titled `<version>` or `Hotfix <version>`.
- No ticket IDs, links, or references to merge requests: they belong in the description. A GitHub issue number such as `#123` is fine.
- Renaming a merge request does not run its pipeline again: after fixing a title, start a new pipeline (retrying only the title check may still read the old title).

## Automated accounts

These are the bots and automated accounts that write to the repositories, so a maintainer knows where each comment, branch, issue or tag comes from. The scheduled reports (nightly end-to-end tests, schema canary, schema snapshots) are moving from GitHub to the internal repository: until that is done, their issues and pull requests are still on GitHub.

In the internal repository:

- The pipeline runs the checks, the coverage and bundle size reports, the preview deployments and the end-to-end tests. On `main`, it also updates the README badge values, kept in gists on GitHub.
- An automation account posts the preview seed links on a merge request that has the `seed-preview` label (or comes from a `bump-contract-details` branch), when previews are on. Once the scheduled reports have moved, it also opens an issue when the nightly end-to-end tests fail, opens or updates an issue when the schema canary or the schema snapshots fail (and closes it when they pass again), and opens the merge request that updates the schema canary report.
- A release account creates the `v<version>` tag on `main` when `package.json` gets a new version. It creates no other tag: a hotfix tag is created by a maintainer, on the hotfix branch (see [DEVELOPMENT.md](./DEVELOPMENT.md#hotfix-release-from-a-specific-version)).
- A security scan runs on every merge request and shows as a check.
- An integration links each merge request to its internal ticket in a comment.

On GitHub:

- The mirror pushes `main` and the `v<version>` tags from the internal repository. They are not changed on GitHub directly.
- GitHub Actions: on a new `v<version>` tag, the release workflow publishes `@remoteoss/remote-flows` to npm with provenance and creates the GitHub Release; on every push to `main`, the CI Main workflow deploys the example app, the cost calculator and the Angular app to production, without running the checks again. Until the scheduled reports have moved, it also opens the nightly, schema canary and schema snapshots issues, and a separate app opens the schema canary report pull requests.
- Renovate opens pull requests that update dependencies. A maintainer carries the ones worth taking to the internal repository.
- Pull requests get an automated review and the checks of the remaining GitHub workflows, which can comment on them (preview seed links, schema snapshot results).
