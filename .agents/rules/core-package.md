---
description: Where new code goes between packages/core and the framework packages, how core grows while flows migrate, and what core must never import
paths:
  - 'packages/core/**'
  - 'packages/angular/**'
  - 'src/client/**'
  - 'src/**/api.ts'
  - 'src/common/api/**'
  - 'src/flows/**/hooks.{ts,tsx}'
  - 'src/flows/**/hooks/**'
  - 'src/lib/withClient.ts'
---

# Core Package Rule

## Philosophy: Core Holds What Every Framework Needs

`packages/core` (`@remoteoss/remote-flows-core`) is an internal package. It holds the framework-neutral logic that the React package and the Angular package (`packages/angular`) both need: the form engine, value conversion, schemas and payload builders, the generated API client, and the options for API calls. The React package bundles it, so React partners never install core. It is also built (`pnpm run build:core`) and published so the Angular package can depend on it, with an alpha version and no stability promise: it can break in any release, and its exports are not public API. It adds no entry points to the React package: the public ones are the `exports` in `package.json`. Its own `exports` point at `src` for development and `publishConfig` swaps them for `dist` at publish, so publish it with `pnpm publish` (plain `npm publish` ignores that swap). See [plans/angular-support.md](../../plans/angular-support.md) for the plan and the status of each flow.

## New API Calls Go Through Core

Don't call the generated SDK in new code, from either framework package: not from `src/` (`@/src/client`, `@/src/client/sdk.gen`), even in a flow that still calls it everywhere else, and not from `packages/angular` (`@remoteoss/remote-flows-core/client`, `@remoteoss/remote-flows-core/client/sdk.gen`). Importing generated types is fine. Add a factory and a selector in `packages/core/src/api/`, test them there, and bind them in the framework package: in React, in the flow's `api.ts` with `withClient` or `createClientMutation`; in Angular, with `injectQuery` or `injectMutation` (see below). The direct SDK calls React still makes today are migration debt: don't copy them as a pattern. A bug fix in one of them stays where it is, and the call moves to core when its flow migrates. Angular makes no direct SDK calls today.

## How Core Grows While Flows Migrate

Flows move to core one at a time, Global Payroll first. Until a flow is migrated, React and core can both have code for it. These rules keep that safe:

- **Core only gains new code.** Any core export that `src/` imports keeps its signature, query key and behaviour until React migrates the flow that uses it. Check with `git grep <name> -- src`. Changing the core code such an export calls counts as changing it. For example:
  - the API factories and selectors React binds (invoice schedule, employment, contractor currencies, identity, magic link);
  - the headless form controller and the form engine (`form.ts`, `headlessForm.ts`, `fieldHelpers.ts`);
  - the field helpers React re-exports in `src/components/form/utils.ts`: visibility, render type, forced values, flat fieldsets, initial values and the rest;
  - the schema and payload builders, value conversion, and `createClient`.

  If another flow or Angular needs something different, add a new function next to the old one.

- **Angular uses the new core code right away. React keeps its own code for a flow until that flow is migrated.** Core code that React doesn't use yet, such as the Global Payroll calls, can change together with Angular during the alpha.
- **When React migrates a flow**, it switches to core and deletes its own copy in the same merge request, and the flow's React tests keep passing.
- **New core code is tested in core**, in the `*.test.ts` next to it, so React can adopt it later with confidence.
- **Duplication stays visible.** The plan lists every flow React still handles alone, with its migration status. Update that list when a flow moves.

## Target: What a Framework Package Keeps

Once a flow is migrated, its framework package (React in `src/`, Angular in `packages/angular`) keeps only:

1. Its configuration: the client, the field components and the file converter.
2. One TanStack binding per API call, built from core's factory and selector.
3. Reactive state around pure core functions: steps, step submit, initial values.
4. The bridge to its form library (react-hook-form or `FormGroup`) that applies the errors core returns.
5. Its components.

Everything else goes in core.

## Where New Code Goes

| Put it in core                                         | Keep it in the framework package (React in `src/`, Angular in `packages/angular`) |
| ------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Plain functions, constants and types                   | Components, hooks, contexts, injection functions, anything using React or Angular |
| Schema builders, payload builders, value conversion    | Anything using `react-hook-form`, Reactive Forms, yup or DOMPurify types          |
| Query and mutation options for an API call (see below) | `useQuery`, `useMutation`, `injectQuery` and `injectMutation` wrappers            |
| Types that only describe data                          | Types that mention `ReactNode`, signals, components or hooks                      |

If a function needs the browser, the build environment or the host app, don't put the dependency in core. Split it: the neutral part goes in core and takes the dependency as a parameter, and the framework package passes it in.

Existing examples to copy:

- `convertFiles` in `form.ts` and `headlessForm.ts`: reading selected files needs `FileReader`, so core takes a function and `src/lib/files.ts` supplies it.
- `logModifyWarnings` in `createHeadlessForm`: core takes a flag, and the React wrapper passes `process.env.RF_INTERNAL_DEV === 'true'`.
- `createClient` in `packages/core/src/createClient.ts`: core takes `baseUrl`, `proxy`, `credentials` and `version`, and `src/auth/createClient.ts` reads the environment.

## What Core Must Not Import

Lint and a separate type-check enforce this, so a violation fails CI:

- `react`, `react-dom`, `react-hook-form`, `@tanstack/react-query`, the TanStack Angular adapter, and any subpath of them
- anything from `src/` (the `@/*` alias does not resolve in core)
- the globals `window`, `document`, `navigator`, `location`, `localStorage`, `sessionStorage`, `File`, `FileReader` and `process`
- JSX: a `.tsx` file with JSX in core is a type error

Never silence these with a disable comment or by widening `packages/core/tsconfig.json`. Add a parameter instead. Import within core with relative paths.

## API Calls: Plain Option Objects

For each API operation, core exports a factory that takes the client and returns a plain object: `queryKey`, `queryFn` and any fixed options such as `retry` for a query, or `mutationFn` for a mutation (`packages/core/src/api/`). The React hook or the Angular `inject*` function spreads it into `useQuery`/`injectQuery` or `useMutation`/`injectMutation` and adds what depends on the caller, such as `enabled` and `select`. Keep query keys stable: React and any other framework share the same cache keys.

Core does not depend on TanStack. `queryOptions` and `mutationOptions` come from the framework packages, so wrap the object with `queryOptions(...)` in the React package when you need a typed key.

### Selectors: response rules live next to the query

Anything that reads a query's response and isn't specific to one caller is a plain function in core, exported from the same file as the query's factory: unwrapping `data?.data`, picking codes out of a list, or a business rule such as which invoice schedule statuses count as editable (`selectContractorCurrencies` in `api/contractorCurrencies.ts`, `selectExistingInvoiceSchedule` in `api/invoiceSchedules.ts`). A selector takes the raw response, and its type comes from the factory's return type. The factory itself stays unselected, so each caller can add its own `select`.

The React hook passes the selector as `select: selectX` and never writes the rule inline. Use a module-level function, so React Query keeps a stable reference and reuses the result. A second framework then reuses the rule instead of rewriting it. Test each selector in the `*.test.ts` next to its API file.

### Binding the client in the React package

`src/lib/withClient.ts` turns a core factory into a hook in one line, so a factory is declared once per operation, in the flow's `api.ts`:

- `withClient(factory)` returns a hook that reads the client from context and passes the remaining arguments through: `export const useInvoiceSchedulesOptions = withClient(invoiceSchedulesOptions)`, used as `useQuery({ ...useInvoiceSchedulesOptions(id), enabled, select })`.
- `createClientMutation(factory)` returns a hook that gives the mutation plus a memoized `mutateAsyncOrThrow`: `export const useCreateInvoiceSchedule = createClientMutation(createInvoiceScheduleMutation)`. Flow hooks use that `mutateAsyncOrThrow` and read `isPending` from the same object, and don't wrap the mutation in `mutationToPromise` again.

Both pass extra arguments to the factory, so a factory that takes `(client, countryCode)` works the same way. What doesn't fit: a hook that takes other mutations as arguments, and a mutation whose logic isn't in core yet. Move the logic to core first, as a plain function that receives its dependencies as arguments.

### Binding in the Angular package

`packages/angular` has no helper like `withClient`. Each `inject*` function writes its bindings inline, as `injectPayrollAdminOnboarding` does in `packages/angular/src/flows/payroll-admin-onboarding/`:

- Read the client with `const client = inject(REMOTE_CLIENT)`. `provideRemoteFlows` provides the `REMOTE_CLIENT` token (`packages/angular/src/provide-remote-flows.ts`).
- A query spreads the core factory and adds what depends on the caller: `injectQuery(() => ({ ...gpLegalEntitiesOptions(client, companyId()), enabled: Boolean(companyId()) && !legalEntityId(), select: selectGPLegalEntities }))`. Read the input signals inside the callback, so the query runs again when they change. Pass the core selector as `select`, and never write the rule inline.
- A mutation passes the core factory through: `injectMutation(() => createGPEmploymentMutation(client))`.
- `inject`, `injectQuery` and `injectMutation` need an injection context. Call the `inject*` function from a field initializer or the constructor of a component or directive, as `PayrollAdminOnboardingFlowComponent` does with `bag`.

## Old Locations Are Temporary

Files such as `src/client/*.ts`, `src/lib/utils.ts`, `src/common/headlessForm.ts` and `src/components/form/utils.ts` only re-export from core or wrap it. Don't add new logic there. In new code, import moved things from `@remoteoss/remote-flows-core`. A final cleanup removes the re-exports.

## The Generated Client

The client lives in `packages/core/src/client/` and is regenerated with `pnpm run openapi-ts`. Never hand-edit `*.gen.ts`. `@/src/client`, `@/src/client/client`, `@/src/client/client.gen`, `@/src/client/sdk.gen` and `@/src/client/types.gen` re-export it for existing imports.

## Adding a Dependency to Core

List it in `packages/core/package.json` and also in the root `package.json` `dependencies`. The build keeps a package external when the root lists it, as it does for `fast-deep-equal`, `date-fns` and the form kit. A dependency only core lists would be bundled into the output instead.

## Tests

Tests for core code sit next to it as `*.test.ts`. They can't import from `src/` (no MSW handlers or test providers), so test with real objects and injected fakes. For the client factory, assert on the real client's `getConfig()`, not on a mock of it. Tests for the React wrappers stay under `src/`. If a legacy test replaces the whole `@/src/client` module, the moved code no longer sees that mock, because it imports the client from core by a relative path.

## Checks

- `pnpm run type-check` runs both the root config and `packages/core/tsconfig.json`.
- A change that only touches `packages/` still runs the bundle size check, and the schema canary runs for the form engine files (`headlessForm.ts`, `form.ts`, `fieldHelpers.ts`, `fieldTypes.ts`, `money.ts`).
- Core exports are not public API. A core function reaches partners only if a framework package's public API re-exports or exposes it.
- The React package's public API is what its `package.json` `exports` publishes (`src/index.tsx`, `src/internals.ts`, `src/default-components.ts`, `src/styles.ts` and the flow entry points).
- The Angular package's public API is `packages/angular/src/index.ts` and everything partners reach through it, including what a flow exposes in its exported `bag` (through `exportAs`, such as `rfPayrollAdminOnboardingFlow`) and the inputs a `FieldComponent` receives. Breaking changes to it are allowed during the alpha, but list each one under a "Breaking changes" heading in the merge request description, so it reaches the release notes.
