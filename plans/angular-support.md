# Angular Support Plan

## Goal

Offer Remote's embeddable flows to Angular apps with the same behaviour as the React package, without changing what React partners get. Both packages share one framework-neutral core, `packages/core`, and each framework package keeps only its bindings.

The current milestone is **Global Payroll leaves alpha**: the Angular package's Global Payroll admin onboarding flow leaves alpha, targeted for early January 2027. Global Payroll logic moves into core first. The other flows stay as they are in React and move to core one at a time later.

## Where we are (December 2026)

Done:

- **Workspace and core.** The first plan's extraction is merged. `packages/core` holds the form engine, including the headless form controller both frameworks use, value and money conversion, the invoice schedule schema and payload builders, the generated API client, the client factory, and a factory and selectors for 21 API calls (`packages/core/src/api/`). Lint and a separate type-check keep React, the TanStack framework adapters, browser globals and `process` out of it.
- **React.** The React package bundles core, so partners see no change. It uses 15 of core's API calls: employment, contractor currencies, identity, magic link, the invoice schedule list, create, update, skip and preview, and Onboarding's company, basic information schema, contract details schema, create/update employment and contract eligibility calls. It binds them with `withClient` and `createClientMutation` (`src/lib/withClient.ts`).
- **Angular.** `@remoteoss/remote-flows-angular` (`packages/angular`) supports Angular 20 and is published by hand under the `alpha` tag. Core is published the same way, and the Angular package depends on an exact core version. It covers creating an invoice schedule (with its preview), Global Payroll admin onboarding as a proof of concept, and the magic link and identity calls. The demo app is `apps/angular`, and the partner-facing status is in `docs/ANGULAR_PREVIEW.md`.
- **Global Payroll steps in Angular.** Angular uses core's step machine and form map for `select_country`, `contract_details`, `administrative_details` and `invite`. Its `isComplete()` reads core's onboarding-status selector and refreshes after invitation; there is no `done` step. The form-store bridge's `rawValues()` reads `FormGroup.getRawValue()`, including disabled controls, so transitions retain submitted UI values rather than parsed API values.

Not shared yet:

- React still calls the generated SDK directly in close to 90 places outside core, in most flows and in `src/common/api`. Its step machine (`useStepState`), its server-error handling (`src/lib/mutations.ts`, `handleStepError`) and each flow's business rules (`utils.ts`) live in `src/`.
- Angular wrote its own layer for what core doesn't cover yet (about 1,500 lines in `packages/angular/src`). Its decisions about which fields to show and how (hidden fields, forced values, flat fieldsets, the component for each field) differ from React's, and it does not convert files before sending them.
- Global Payroll exists twice. Core has a Global Payroll API that only Angular uses, and React keeps its own copy (`src/flows/PayrollAdminOnboarding/api.ts`, `src/common/api/gpOnboarding.ts`).
- Global Payroll also behaves differently in the two packages:
  - **Legal entity.** Now the same in both. The `legalEntityId` given by the partner wins, otherwise the company's first legal entity with Global Payroll enabled (`src/flows/PayrollAdminOnboarding/hooks.tsx`, core's `selectDefaultGPLegalEntityId` in Angular). The employment's country plays no part. Both always fetch the list and expose `legalEntities` and `isErrorLegalEntities`.
  - **Refetch on window focus.** React's `QueryClient` turns `refetchOnWindowFocus` off (`src/queryConfig.ts`). Angular's `provideRemoteFlows` creates `new QueryClient()` with TanStack's defaults, so its queries refetch when the window regains focus. The Global Payroll legal entity list is the exception: Angular turns it off for that query only.
  - **Step navigation.** Both bags have `next()` and `goToStep(step)`, which move without saving to the API, and the same four step names. Angular's `skipToInvite()` was removed in favour of them. React also has `back()`; Angular doesn't yet. Angular still requires a `countryCode` input and does not yet offer a country picker or resume an existing employment.
  - **Error reporting.** React reports errors with the flow and step (`useErrorReporting`). Angular reports none.
- Core's API calls report errors in three different ways, and per-field server errors exist only in React.
- `packages/angular` has no unit tests. `apps/angular/e2e` has three Playwright specs.
- 12 React forms still use the legacy `createHeadlessForm` (rebuilt on every change), while core's controller only builds once. Their rollout is tracked in `docs/USE_HEADLESS_FORM_ROLLOUT.md`.

## Principles

- **The React package does not change for partners.** It keeps its name, exports, behaviour and bundle size. Moving code to core is a refactor that keeps the React tests passing.
- **Core is framework-neutral.** No React, no Angular, no browser-only APIs, no `process`. Lint and a stricter type-check block React, the TanStack framework adapters, browser globals and `process`.
- **Core never reads its environment.** Anything that needs the browser, the build or the host app is passed in as a parameter: `convertFiles`, `logModifyWarnings`, and the client factory's `baseUrl`, `proxy`, `credentials` and `version`.
- **API code is shared as plain objects.** For each operation, core exports a factory (`queryKey` and `queryFn`, or `mutationFn`) and selectors for the rules that read the response. Each framework spreads them into its own `useQuery`, `injectQuery` or mutation. Core has no TanStack dependency.
- **No default components in the Angular package.** Partners supply every field component.
- **Build on the floor.** The Angular package is built against the lowest Angular version it supports.

## Migration rules

These rules apply while flows move to core one by one. They are also in the [core-package](../.agents/rules/core-package.md) rule.

- **Core only gains new code.** Any core export that `src/` imports does not change until React migrates the flow that uses it. That includes, for example, the API factories and selectors React binds, the headless form controller and the form engine, the field helpers React re-exports in `src/components/form/utils.ts` (visibility, render type, forced values, flat fieldsets, initial values and the rest), the schema and payload builders, value conversion and `createClient`. New things are added next to them.
- **Angular uses the new core code right away. React keeps its own code for a flow until that flow is migrated.** When React migrates a flow, it switches to core and deletes its copy in the same merge request.
- **New core code is tested in core**, so React can adopt it later with confidence.
- **Duplication stays visible.** Every flow React still handles alone has a migration item in the flow list below.
- **New API calls go through core**, in React and in Angular, even in a flow that is not migrated yet. Existing direct SDK calls stay where they are until their flow migrates.
- **Angular public API breaking changes are listed.** The React package's public API is its `package.json` `exports`. The Angular package's is `packages/angular/src/index.ts` and everything partners reach through it, including what a flow exposes in its exported `bag` (`exportAs`). Breaking changes to it are allowed during the alpha, and each one is listed under a "Breaking changes" heading in the merge request description, so it reaches the release notes.

## Target boundary

Once a flow is migrated, a framework package keeps only:

1. Its configuration: the client, the field components and the file converter.
2. One TanStack binding per API call, built from core's factory and selector.
3. Reactive state around pure core functions: steps, step submit, initial values.
4. The bridge to its form library (react-hook-form or `FormGroup`) that applies the errors core returns.
5. Its components.

Everything else goes in core: factories and selectors, the error contract, which fields to show and how, the step machine, what each step submits (with its dependencies passed in), the rules for resuming a saved employment, default values and payloads.

## Flows and their status

| Flow                               | React today                                   | Core                                                                        | Angular                                            | Migration                                              |
| ---------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------ |
| Invoice schedule                   | Uses core, except the invoice number sequence | Factories, selectors, schema and payloads                                   | Create and preview. No update, skip or `jsfModify` | Later (C7)                                             |
| Global Payroll admin onboarding    | Own API copy, legacy form build               | Part of the API, used only by Angular                                       | Proof of concept                                   | This milestone (C1 to C4, including C2b; optional C3b) |
| Global Payroll employee onboarding | Own code, direct SDK calls                    | Nothing specific to the flow                                                | Not ported                                         | Later (C6)                                             |
| Onboarding                         | Group 1 API uses core; other calls stay local | Company, basic/contract schemas, employment writes and contract eligibility | Not ported                                         | Partial API extraction; rest later (C6)                |
| Contractor onboarding              | Own code, direct SDK calls                    | Nothing specific to the flow                                                | Not ported                                         | Later (C6)                                             |
| Cost calculator                    | Own code, direct SDK calls                    | Nothing specific to the flow                                                | Not ported                                         | Later (C6)                                             |
| Create company                     | Own code, direct SDK calls                    | Nothing specific to the flow                                                | Not ported                                         | Later (C6)                                             |
| Contract amendment                 | Own code, direct SDK calls                    | Nothing specific to the flow                                                | Not ported                                         | Later (C6)                                             |
| Contract document                  | Own code, direct SDK calls                    | Nothing specific to the flow                                                | Not ported                                         | Later (C6)                                             |
| Termination                        | Own code, direct SDK calls                    | Nothing specific to the flow                                                | Not ported                                         | Later (C6)                                             |
| Time off                           | Own code, direct SDK calls                    | Nothing specific to the flow                                                | Not ported                                         | Later (C6)                                             |
| Identity and magic link            | Uses core                                     | Factories and selectors                                                     | `injectIdentity`, `injectMagicLink`                | Done                                                   |

Shared calls such as employment and contractor currencies already come from core in several of these flows. The JSON Schema Playground in `src/flows` is a developer tool and is not listed. Update a row when its flow moves.

Onboarding's benefits and engagement agreement API calls (Group 2) now use core factories and selectors in `onboardingBenefits.ts` and `onboardingEngagementAgreement.ts`. Their React form bindings stay local; the other Onboarding calls are unchanged by this extraction.

## Work breakdown

### Milestone: Global Payroll leaves alpha

- **C0. Rules and plan on `main`.** The core boundary rule loads where React API code is written, the React Query rule sends new API calls to core, and this plan is on `main`.
- **C1. One error contract in core.** Core turns a server's validation errors into per-field errors, and the Global Payroll calls, which only Angular uses, report errors that way. New error helpers are added in core next to the existing ones. The calls React already uses (invoice schedule, employment, contractor currencies, identity, magic link) keep their current error behaviour until React migrates the flow that uses them. Global Payroll in Angular shows the errors on the right fields: the core contract replaces the error handling `injectPayrollAdminOnboarding` does on its own today (it shows the thrown error's message). Angular's `rejectOnError` (`packages/angular/src/core/reject-on-error.ts`) and `toSubmitError` (`inject-invoice-schedule.ts`) wrap calls React uses, not the Global Payroll calls, so C1 does not change them.
- **C2. Which fields to show and how, in core.** Visibility, forced values, the component for each field and flat fieldsets are decided in core, from the same helpers React uses, so Angular renders the same fields. The list of field types partners implement is settled.
- **C2b. React Global Payroll forms build once.** Required for this milestone and before C4's parity sign-off: migrate `useGPFormSchema` from the legacy `createHeadlessForm` path to `useHeadlessForm` with `strategy: 'buildOnce'`, and update its status in `docs/USE_HEADLESS_FORM_ROLLOUT.md`. Keep React's public API and behaviour unchanged and verify the existing Global Payroll tests. This is a separate React form refactor, not part of C1 to C3, and does not require adopting the core Global Payroll API.
- **C3. Complete the core Global Payroll API, and bring Angular to parity with React.** In stacked merge requests:
  1. The missing core calls, country selection, and resuming a saved employment.
  2. `initialValues` and going back a step.
  3. One submit result for every step (`invalid`, `failed` or `saved`), and the matching outputs.
  4. The framework bindings needed for parity: disable window-focus refetching for Angular Global Payroll queries, as React does, and add error reporting with the flow and current step through an injected reporting dependency. Keep the reporting implementation outside core. C4 verifies focus events do not refetch these queries and failures carry the same flow/step context. These are milestone work, not parity exceptions.
- **C3b. React Global Payroll uses the core API.** Recommended, not required for the milestone. It needs C1 first (see Risks).
- **C4. Global Payroll scenarios in core, and the first Angular unit tests.** After C2b, the form scenarios that today only run against React (schema, filled values, expected payload) move to core fixtures and also run against Angular. Milestone sign-off requires matching validation and payload results, plus coverage of C3's window-focus and error-reporting bindings. C3b's core API adoption remains optional; C2b's form migration does not.

### Milestone: other flows (later)

- **C5. The step machine in core.** A pure step machine in core, with `useStepState` as a thin React wrapper around it.
- **C6. One remaining flow at a time, before its Angular port:** its React forms move to the build-once form, its API calls and selectors move to core, then its business rules and step logic. Global Payroll's build-once prerequisite is C2b in the first milestone, not deferred here.
- **C7. Invoice schedule gaps.** The invoice number sequence in core, a framework-neutral `jsfModify` in Angular, and update and skip in Angular.

## Out of scope

These are known issues, handled outside this project:

- Decimal comma in money amounts.
- The relative proxy silently falling back to the Remote gateway.
- Supporting Angular 21 in the peer range.
- The npm `latest` tag of the Angular and core packages, and the next alpha release.
- The outdated Angular package README.
- Release tooling for several packages (one version for all packages or separate versions, extending `scripts/release.ts` or moving to Changesets).

## Risks

- **React adopting core's Global Payroll calls before C1.** Those calls throw an error that keeps the server's response in a `body` property, while React's mutation helper looks for `errors` on the error, so React would lose its per-field errors.
- **Legal entities are cached twice.** React caches the response body under `['gp-legal-entities', companyId]`, core caches the full client result under `['gp-admin', 'legal-entities', companyId]`. The keys differ, so neither reads the other's data, but a `QueryClient` shared by both fetches the list twice until React uses core's query (C3b).
- **Angular owns its `QueryClient`.** `provideRemoteFlows` registers its own client through `provideTanStackQuery` and accepts none. A partner app that also calls `provideTanStackQuery` in the same injector gets only one of the two clients (`packages/angular/README.md`). It matters more once Global Payroll leaves alpha.
- **The field contract is hard to change once Angular leaves alpha.** C2 settles which fields render and which component types partners implement.
- **Legacy forms block a port.** A flow can only be ported to Angular once its React forms build once. Otherwise validation and payloads can differ, as they do for Global Payroll today. C2b is therefore required before Global Payroll's C4 parity sign-off and before leaving alpha; the remaining flows follow in C6.
- **The step machine is used by most multi-step flows.** C5 has to keep `useStepState`'s tests green.
- **TanStack's Angular adapter is experimental.** All API logic stays in core as plain objects, so a change in the adapter only affects the one-line bindings.
- **`sideEffects: false` on core is a promise.** A core module must not do work at load time, or a bundler may drop it.
- **Legacy test mocks.** A few tests replace the whole `@/src/client` module. Code moved behind it no longer sees the mock, so prefer MSW when touching those tests.

## Decisions

Settled in code:

- Core is its own package. The React package bundles it, and it is published as an alpha for the Angular package, which depends on an exact version.
- The Angular and core packages are versioned and published by hand, separately from the React release.
- Shared API code lives in core as plain objects, with no TanStack dependency. Anything environment-specific is passed in as a parameter.
- Lint and a stricter type-check keep core neutral, and core is marked `"sideEffects": false`.
- The Angular package supports Angular 20, with and without zone.js. Its field components receive Reactive Forms controls, kept in sync with core's headless form controller, which stays the source of truth for values, validation and conditional fields.
- The Angular demo lives in `apps/angular` and is deployed as its own Vercel project.

Decided for this project:

- Global Payroll first. Other flows follow one at a time, each with its own migration.
- Core only gains new code while flows migrate (see Migration rules).
- Which fields to show and how moves into core (C2). This answers the first plan's open question about the neutral parts of the Angular form store.
- When `legalEntityId` is not given, Global Payroll uses the company's first legal entity with Global Payroll enabled, in React and Angular. The employment's country is not used to pick it.

## Open questions

- Do the Global Payroll schemas have file fields or multi-selects? That decides how urgent the Angular file converter is.
- React picks a field's component by `field.type`, not `inputType`, because conditionals once misbehaved. Is that still needed with the current form engine?
- The Angular package has no `auth` or `credentials` options, only the proxy. Is that intended?
