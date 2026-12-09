# @remoteoss/remote-flows-angular

Alpha. Angular components for Remote's embeddable flows. The API will change; install with the `alpha` tag.

```bash
npm install @remoteoss/remote-flows-angular@alpha
```

Create invoice schedule and Global Payroll admin onboarding are covered today. See `apps/angular` for a working example.

## Submission errors

`submitError()` on both flow bags is a `SubmitError | null`: a readable `message` and the API's `fieldErrors`. In Global Payroll admin onboarding, errors that match a field also show under that field. In create invoice schedule, `fieldErrors` is always empty for now. See the [Angular preview guide](../../docs/ANGULAR_PREVIEW.md#submission-errors).

Breaking changes during the alpha:

- Global Payroll admin onboarding: `submitError()` was `string | null`. Use `error.message`.
- Create invoice schedule: `submitError()` was `Error | null`. `.message` still works; `instanceof Error` and `.stack` don't.

## TanStack Query

`provideRemoteFlows` registers its own `QueryClient` through `provideTanStackQuery` and does not accept one. If your app also calls `provideTanStackQuery`, both providers target the same token and only one client wins, so let the flows own it and don't provide a second one in the same injector.

## Build and pack

```bash
pnpm run build          # runs ng-packagr into dist/
pnpm pack               # the tarball partners get
```

`publishConfig.directory` makes `pnpm pack` and `pnpm publish` take their files from `dist/`, so run them from this folder, never `npm publish` inside `dist/`. Publish with `pnpm publish --tag alpha` so a plain install never picks it up.

Core is a `workspace:*` dependency, so the repo, the demo app and the type-check all use the local `packages/core`. When the package is packed, pnpm writes core's current version into the manifest. Partners get that published version, which can lag `main`. When the Angular package needs a core change, bump and publish core first, then pack this package.
