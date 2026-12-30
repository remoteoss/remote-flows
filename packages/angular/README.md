# @remoteoss/remote-flows-angular

Alpha. Angular components for Remote's embeddable flows. The API will change; install with the `alpha` tag.

```bash
npm install @remoteoss/remote-flows-angular@alpha
```

Create invoice schedule and Global Payroll admin onboarding are covered today. See `apps/angular` for a working example.

## Field components

`provideRemoteFlows({ fields })` takes one component per field type. The keys are the field types, as in React: `text`, `email`, `number`, `money`, `date`, `time`, `tel`, `textarea`, `select`, `multi-select`, `radio`, `checkbox`, `countries`, `file`, `statement`, `forced-value`, `fieldset`, `fieldset-flat` and `group-array`. A select that takes several values has the type `multi-select`; every other field keeps its own type. A field whose schema fixes its value (its `const` equals its `default`), other than a checkbox, a hidden field or a field in a `group-array` row (which keeps its own type, as in React), has the type `forced-value`, as React's `ForcedValueField`: it has no input, the flow submits the value, and `meta()` gives `forcedValue`, `label`, `description` and `statement` to show it as text. A `fieldset-flat` groups fields visually under `meta().label` (and `meta().description` when present) without nesting their values: `control()` and `path()` are `null`, its `key()` is prefixed with `fieldset-flat:` to avoid collisions with same-name fields while its children keep their flat paths and controls on the parent `FormGroup`, and you can reuse your `fieldset` component only if it handles a `null` control and renders `children()` without binding `[formGroup]`. Registering `fieldset-flat` is optional when using `<rf-field>` and recommended when you want the visual group title and description. Without it, the outlet renders the children directly, and its host does not add a layout box. Headless consumers still receive the `flat-fieldset` wrapper in `flow.bag.fields()` (`control` and `path` are `null` and the children keep flat paths), so they must account for that node. A field component reads its type from `meta().type`. Other missing field components render an alert with `data-diagnostic="unsupported-field-component"`, `data-field-type` and `data-field-path` attributes. Global Payroll's form-level error message includes API validation errors for fields that cannot be rendered. Client-side validation errors still block submission, but their message is not added to that summary; the unsupported-component alert remains visible. Hidden fields never reach your components.

Choose the base class for what you render:

| Field                                  | Component base        | Inputs besides `key()`, `path()` and `meta()`                                                    |
| -------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------ |
| Leaf (`text`, `select`, `money`, etc.) | `LeafFieldComponent`  | `control()` is a `FormControl<unknown>`; bind with `[formControl]="formControl()"`.              |
| `fieldset` or `fieldset-flat`          | `FieldsetComponent`   | `children()`; `control()` is a `FormGroup` for a nested fieldset and `null` for a flat fieldset. |
| `group-array`                          | `ArrayFieldComponent` | `array()` for row actions and children; `control()` is a `FormArray<FormGroup>`.                 |
| `statement`                            | `FieldComponent`      | None. Read `meta().statement`.                                                                   |

Register `forced-value` as a leaf renderer but render text from `meta()` instead of an input. Register custom leaf types under `fields.extensions`, for example `{ fields: { extensions: { 'custom-text': MyTextField } }, proxy }`. Money fields expose `meta().additionalProps.currency` as `string | undefined`. Other keys in `additionalProps` are `unknown`; narrow them before use.

`FieldView` is readonly. Check `view.kind` (`leaf`, `fieldset`, `flat-fieldset`, `array`, or `statement`) before reading category-specific properties. Track rendered fields by `view.key` and array rows by the opaque `row.id`. A field's `path` is its dotted data path (such as `address.city` or `items.0.amount`), not a render identifier. Statements and flat fieldsets have `path: null`; children of flat fieldsets keep their original paths. If you nest a field component directly instead of using `<rf-field>`, pass its required `key`, `path`, `meta`, and any category-specific inputs.

Global Payroll admin onboarding needs `text`, `email`, `number`, `money`, `date`, `tel`, `textarea`, `select`, `multi-select`, `countries`, `radio`, `checkbox`, `fieldset` and `group-array` (checked on every Global Payroll country for basic and administrative details, and on France, Germany and the United States for contract details). Register `fieldset-flat` as well when you want grouped headings and descriptions; the demo's `material-fields.ts` covers all of them. Both `multi-select` and `countries` with `meta().multiple === true` use an array, starting at `[]` when nothing is selected. Write arrays, including `[]` to clear a selection. An untouched blank picker that had no value stays omitted from the request. A single-country field still uses a country name. See the [Angular preview guide](../../docs/ANGULAR_PREVIEW.md#writing-a-field-component).

To lock a pre-filled field in your UI, render it read-only or non-interactive. Don't call `formControl().disable()`: the SDK manages the disabled state from the schema.

For `tel` fields, import `TelInputDirective` from `@remoteoss/remote-flows-angular` and bind `[rfTelInput]="meta().options"` on your `type="tel"` input alongside `[formControl]="formControl()"`. The directive displays national digits and writes the full number to the control, for example `+61412345678` for `+61 412 345 678`. It renders no picker of its own; see [how to wire a country picker](../../docs/ANGULAR_PREVIEW.md#phone-fields).

For `file` fields, write a browser `FileList`, a single `File`, or an array of `File` objects and already uploaded references (`{ name: string, id: string }`). Use an array when keeping existing attachments alongside new files. An untouched control can contain `''`; treat it as no selection. On submit, the SDK sends `{ name, id }` for each kept reference, dropping `sub_type` and any other extra properties. It sends `{ name, content }` for each new file, with base64 content and no data URL prefix. Validation while editing does not read file contents.

## Flow bags and query helpers

Use the flow components, form components and submit or preview directives to compose a flow. `flow.bag` is typed as `PayrollAdminOnboardingBag` or `InvoiceScheduleBag`. Both are exported along with the component input types (`PayrollAdminOnboardingConfig` and `InvoiceScheduleConfig`) and the command result types. The flow injectors and form store are not public.

`injectIdentity()` returns an `IdentityFacade`: read `data()`, `error()`, `isPending()`, `isFetching()` or `isSuccess()`, and call `await refresh()` to reload it. A client-credentials token has no user. `refresh()` rejects if reloading fails.

`injectMagicLink()` returns a `MagicLinkFacade`: call `await generate({ user_id, path })` or use `employment_id` in place of `user_id`. It returns the URL or rejects on failure. Read `url()`, `error()`, `isPending()` and `isSuccess()` for UI state, and call `reset()` to clear that state. Neither helper returns a query or mutation object.

## Submission errors

`submitError()` on both flow bags (and `previewError()` on create invoice schedule) is a `SubmitError | null`: a readable message and the API's `fieldErrors`. In Global Payroll admin onboarding, API validation errors that match a rendered field also show under it; errors for unrendered fields remain in `submitError().message`. The form store still attaches API errors to eligible visible controls regardless of renderer registration, so headless consumers with an empty `fields` map can render `control.errors.server`; the same error also remains in the summary when no `<rf-field>` renderer is registered. This summary covers API errors, not client-side validation: local errors on unsupported fields are not added to the banner. In create invoice schedule, `submitError()` and `previewError()` include the API's `fieldErrors` and list them in `message`, and `submitFailed`, `previewFailed`, `result()` and `previewResult()` report an `InvoiceScheduleError` (`{ error, rawError, fieldErrors }`), matching React's `onError`. See the [Angular preview guide](../../docs/ANGULAR_PREVIEW.md#submission-errors).

In Global Payroll admin onboarding, the message and the field errors clear when the user moves to another step, the flow switches company or employment, or a new `countryCode` changes the form. Changing only `legalEntityId` doesn't clear them. Within the same session, a rejection that arrives after the user moved on or the form changed is still reported, with its field errors listed in the message.

## Global Payroll commands and outputs

Call `flow.bag.submit()` to validate and save the current form, or `flow.bag.sendInvite()` to send the invitation. Both can be called directly from a template, for example `(click)="flow.bag.submit()"`. Validation and API failures resolve to results rather than rejecting the promise.

Both commands return `Promise<PayrollAdminCommandResult>`. Every result has `action` (`'submit'` or `'sendInvite'`), `step` and `employmentId` as they were when the command was called. For a new employment, `employmentId` is `null`; the create response contains the new ID.

- `succeeded`: `response` contains the API response. The flow's `success` output emits the same `PayrollAdminCommandSuccess` result.
- `failed`: `error` contains a `GPStepError` (`{ error, rawError, fieldErrors }`). The flow's `error` output emits the same `PayrollAdminCommandFailure` result. Use `submitError()?.message` to show the user a message that includes errors not shown under a field.
- `invalid`: the form has validation errors; no request is sent and neither output fires.
- `skipped`: neither output fires. The `reason` explains why: `busy`, `form-unavailable`, `form-changed` (before saving), `missing-employment`, `already-invited` or `employment-changed` (an in-flight result was ignored after switching company or employment).

Use `$event.step` and `$event.employmentId` in output handlers rather than reading the bag: the user may have navigated while a request was pending. Switching to a different company or employment before an outcome is emitted leaves the new session untouched.

## Resuming Global Payroll onboarding

`rf-payroll-admin-onboarding-flow` accepts an optional `employmentId` input (`string | undefined`). With both `countryCode` and `employmentId`, the flow skips country selection and starts on `contract_details`. It requests schemas for that employment and saves to it without creating a new employment. `back()` on `contract_details` does nothing because country selection is hidden.

The `countryCode` input is optional. If you omit it, the flow uses `initialValues.basic_information.country_code` when provided. With neither, the first step shows a country picker and loads basic information for the country the admin chooses. Read the active country from `flow.bag.countryCode()`.

Changing `employmentId` resets the flow to the new employment's starting step and clears in-session values and errors. Without `employmentId`, or with an empty string, behavior is unchanged: the flow starts on `select_country` and creates the employment when basic information is saved.

Changing `companyId` starts a fresh session. Set a new `employmentId` and `legalEntityId` with the company change if needed; unchanged IDs from the previous company aren't reused. Reflecting a newly created `employmentId` back to the flow for the same company doesn't reset the session.

## Global Payroll JSON Schema versions

Bind `[options]` on `rf-payroll-admin-onboarding-flow` to pin JSON Schema versions. The input is typed as `PayrollAdminOnboardingConfig['options']`:

```ts
const options: PayrollAdminOnboardingConfig['options'] = {
  jsonSchemaVersion: { global_payroll_contract_details: 2 },
  jsonSchemaVersionByCountry: {
    FRA: { global_payroll_contract_details: 3 },
  },
};
```

Use `global_payroll_basic_information`, `global_payroll_contract_details` or `global_payroll_administrative_details` as the form key and a version number or `'latest'` as the value. For each form, the active country's override takes precedence over the global setting. If neither is set, the flow uses `'latest'`. The same version is used to load the form and submit it.

## Global Payroll steps

`next()` and `goToStep()` leave the current step unchanged if the target is hidden or requires a country or employment ID that is missing. Submit basic information to create the employment before opening contract or administrative details. You can still jump directly to `invite`, but sending the invitation requires an employment. `back()` skips unavailable steps.

When resuming with an employment ID, supplying a country opens contract details and hides `select_country`, even if the country arrives later. Once an employment exists, clearing the country input keeps the active country and form for that session.

`flow.bag.next()` moves to the step after the current one, `flow.bag.back()` moves to the previous step, and `flow.bag.goToStep(step)` jumps to the given step, like `next`, `back` and `goToStep` in React's admin bag. None of them saves the current form to the API. The steps are `select_country`, `contract_details`, `administrative_details` and `invite`. `select_country` collects basic information once a country is known; the API form key remains `basic_information`. Submitting it again after going back or calling `goToStep('select_country')` updates the employment the flow created instead of creating a second one. `next()` does nothing on `invite`, and `back()` does nothing on `select_country` or while a submission is running. Values entered on a step are kept when you move away with `submit()`, `next()`, `back()` or `goToStep()` (when not submitting), and restored when you return to that step.

`flow.bag.apiSteps()` exposes the employment's onboarding steps after a successful status response, or `[]` before an employment exists, while the first request is pending or after a status-query failure. Providing `employmentId` or creating the employment starts the first request. `flow.bag.isLoading()` includes this initial steps load, not background status refreshes.

Use `flow.bag.isComplete()` to render completion, not the current step or invitation success. It is true only when the `completion` step's first sub-step is `completed`. Pending completion or missing completion data means incomplete. A pending first request or a status-query failure also means incomplete; a failed refresh does not reuse cached completion. The flow refreshes status after saving `select_country` for an existing employment, `contract_details` or `administrative_details`, before `submit()` resolves, and after a successful invitation. The step stays `invite` after invitation unless the user navigated elsewhere.

Render `flow.bag.onboardingStatusError()` as a nonblocking alert and keep the current form usable. Call `await flow.bag.refreshOnboardingStatus()` to refresh the status GET without recreating the employment, sending another invitation or emitting mutation callbacks. It does nothing before an employment exists and replaces any pending status request with a fresh one.

Render `flow.bag.savedValuesWarning()` as a nonblocking alert when saved employment details are not found (HTTP 404) and the form opens with its normal defaults. `loadError()` reports other saved employment read failures, as well as country picker and form schema failures.

`flow.bag.isInvitationAccepted()` is read-only and records that the invitation POST succeeded, not that onboarding is complete. The flow remembers acceptance for each employment until it is destroyed, even if you switch away and back. A failed invitation leaves it false and can be retried. The flow waits for the status refresh to finish before emitting invitation success. A refresh failure does not undo the invitation.

On `invite`, show a waiting message and Refresh status when the invitation is accepted but `isComplete()` is false, including pending or missing completion status. For a status error, offer Retry status as the only status action. Never offer another invitation after acceptance. Disable refresh, retry and invitation actions when `flow.bag.isFetchingOnboardingStatus()` or `flow.bag.isSubmitting()` is true, even if the error has already cleared.

When the user moves while a step is still saving, the flow moves on from the submitted step once the API accepts it, as in React: `next()` during the administrative details save still ends on `invite`. The saved values are the ones submitted.

## Global Payroll initial values

`rf-payroll-admin-onboarding-flow` accepts an optional `initialValues` input of type `PayrollAdminInitialValues` (exported by the package): `{ basic_information?, contract_details?, administrative_details? }`. `basic_information` pre-fills the `select_country` step, matching React's `initialValues` shape.

Pre-filled values override schema defaults and are evaluated before rendering conditional fields, so dependent fields appear right away. Saved values from a resumed employment take precedence over `initialValues` unless the saved field is unset. Once the user edits or clears a field on a step, those in-session values take precedence when navigating away and back.

Pass `money` amounts in display units, just as in React. For example, `salary: 5000` displays as `5000` and is sent as `500000` (cents) on submit. Saved money values from the API are converted from cents before they are displayed.

Breaking changes during the alpha:

- Field renderers use category-specific base classes. `FieldView` now needs a `kind` and separate `key` and `path`. Use `key()` for rendering and handle nullable `path()`. Only leaves have `formControl()`; only fieldsets have `children()`; only arrays have `array()`. Row IDs are opaque. Move custom registry keys to `fields.extensions`. Read `additionalProps.currency` without a cast; it is absent when it is not a string. Multi-value pickers start at `[]` rather than `''`.
- `formControl()` returns `FormControl<unknown>`. Narrow the value before using it as a specific type.
- Multi-value controls are non-nullable. Calling `reset()` without a value restores the initial selection (`[]` for an empty selection) instead of resetting to `null` or the old blank value.
- Flow bag collections are readonly, and Global Payroll's success payload is typed as a response record or `undefined`. `refetchSteps()` was removed; call `refreshOnboardingStatus()`.
- Replace the identity query's `refetch()` with `refresh()`, and the magic-link mutation's `mutate()` / `mutateAsync()` with `generate()` and `data()` with `url()`. Query/mutation-specific properties, callbacks and options are not exposed.
- Global Payroll admin onboarding: changing `companyId` starts a fresh session and clears submit and field errors. Unchanged `employmentId` and `legalEntityId` inputs from the previous company aren't reused. A pending `submit()` from the old session resolves `{ status: 'skipped', reason: 'employment-changed' }` without emitting `success` or `error`.
- Global Payroll admin onboarding: `initialValues` for `money` fields now expects display units (matching React) instead of API cents — for example pass `5000` to display `5000` and submit `500000`. Saved API values still convert from cents to display units.
- Global Payroll admin onboarding additions: the optional `employmentId` input resumes an existing employment on `contract_details` when `countryCode` is provided. Country selection is hidden, saves update that employment and `back()` on `contract_details` does nothing. Changing `employmentId` resets the flow and clears in-session values and errors. Omitting `employmentId` keeps the existing behavior.
- Global Payroll admin onboarding additions: `apiSteps()` exposes onboarding status and `isComplete()` reads it. Use `refreshOnboardingStatus()` for a status-only refresh.
- Global Payroll admin onboarding: `submitError()` was `string | null`. Use `error.message`.
- Create invoice schedule: `submitError()` was `Error | null`. `.message` still works; `instanceof Error` and `.stack` don't.
- Create invoice schedule: failed `InvoiceScheduleSubmitResult` and `InvoiceSchedulePreviewResult`, `rf-invoice-schedule-form`'s `submitFailed` output and `rfInvoiceSchedulePreview`'s `previewFailed` output now emit an `InvoiceScheduleError` (`{ error, rawError, fieldErrors }`) instead of `Error`, matching React's `onError`. `previewError()` is now `SubmitError | null` instead of `Error | null`. `submitError()` and `previewError()` now include the API's `fieldErrors` (from `errors` maps and nested `param` messages), read nested messages without a `param`, and fall back to `"Something went wrong. Please try again later."` when nothing in an API error body is readable.
- Invoice schedule load queries and `injectIdentity()` now reject API errors with a `RequestError` instead of `Error("Request failed with status N")`. `injectMagicLink()` now rejects API errors with a `RequestError` instead of `Error("Magic link request failed (N)")`. A successful HTTP 200 response without a URL still throws `Error("Magic link request failed (200)")`.
- Import `RequestError` from `@remoteoss/remote-flows-angular` to inspect `.status`, `.body` and `.errors`. `.message` uses readable API text when available, including a nested message only when it has no `param`. A nested message with a `param` is a field error, not the request message.
- Global Payroll admin onboarding: `skipToInvite()` is removed. Use `goToStep('invite')` or `next()`.
- Global Payroll admin onboarding: `PayrollAdminStep` now uses `select_country` instead of `basic_information` and no longer includes `done`. Replace checks for `step() === 'done'` with `isComplete()` and navigation to `basic_information` with `goToStep('select_country')`.
- Global Payroll admin onboarding: `sendInvite()` now does nothing after the invitation is accepted, even if onboarding is still incomplete. Read `isInvitationAccepted()` for acceptance and use `refreshOnboardingStatus()` to check completion without another POST. `isComplete()` remains API-derived.
- Global Payroll admin onboarding: replace `onSubmit()` with `submit()`. Both `submit()` and `sendInvite()` now resolve a `PayrollAdminCommandResult`; check `status` instead of reading the raw response or catching a `GPStepError`. Output handlers receive the result with `response` on `success` and a nested `GPStepError` on `error`.
- Global Payroll admin onboarding: errors are read inside the API's `error` envelope when there is one, otherwise from the body, as in React. An `errors` map outside the envelope is ignored, and a message without a field next to an `errors` map is now shown. The generic sentence is now React's "Something went wrong. Please try again later." (it ended with "Please try again.").
- Global Payroll admin onboarding: `submitError().message` and the `GPStepError` message (`result.error.error.message` on failed commands and the `error` output) use the same API-message reading. They read it like React first, inside the `error` envelope and its nested `message`, then use the API's wider reading when React only gives the generic sentence: for example, 'Not allowed' for an `error` string or 'Company not found' for a message inside `errors`. A top-level `message` next to an `error` envelope no longer replaces the nested message. `submitError().message` also lists errors not shown under a field and drops the form's request-key prefix, such as `basic_information.`.
- Global Payroll admin onboarding: `loadError()` now shows a nested message, so `{ error: { message: { message: 'x' } } }` gives 'x' instead of "Request failed with status N".
- Global Payroll admin onboarding: onboarding-status failures moved from `loadError()` to `onboardingStatusError()`. Keep forms visible for this error and use `refreshOnboardingStatus()` for a status-only retry; `isFetchingOnboardingStatus()` tracks the request.
- Global Payroll admin onboarding: without `legalEntityId`, the flow used the company's legal entity with Global Payroll enabled in the employment's country. It now uses the first one, whatever its country, like React. Pass `legalEntityId` to pick another one.
- Global Payroll admin onboarding: `loadError()` no longer reports a company without a legal entity with Global Payroll enabled, nor a failed legal entity list, so the flow opens. Check `legalEntities()` and `isErrorLegalEntities()`.
- Global Payroll admin onboarding: a saved employment read failure other than HTTP 404 now sets `loadError()` and blocks saving instead of treating saved values as empty.
- A successful HTTP response with a `null` body now fails for these reads: Invoice Schedule employment (`error()`), Global Payroll saved employment and form schema (`loadError()`), legal entities (`isErrorLegalEntities()`), and onboarding status (`onboardingStatusError()`). Global Payroll country picker failures now surface as `RequestError` in `loadError()`.
- Global Payroll admin onboarding: creating the employment without a legal entity now fails with `No GP-enabled legal entity available. Cannot create an employment.` instead of `No legal entity with global payroll enabled.`
- Global Payroll admin onboarding: the flow now always calls `GET /v1/companies/{company_id}/legal-entities`, also with `legalEntityId`, and `isLoading()` waits for it. A proxy that allow-lists routes must forward it.
- Field components: the `fields` map is keyed by the field's `type` and `meta().inputType` is renamed `meta().type`. A select that takes several values needs a `multi-select` component.
- Field components: a field whose schema fixes its value has the type `forced-value` instead of its own type, except in a `group-array` row, so provide a `forced-value` component. `meta()` has a new `forcedValue` member.
- Field components: `FieldComponent` has a new required `path` input and `meta()` has a new `name` member. When rendering a field component directly outside `<rf-field>`, pass `[path]="path()"`; any `FieldMeta` literals need `name`.
- Field components: schemas with flat fieldsets (`x-jsf-fieldsets` / `x-rmt-flatFieldsets`) add a `fieldset-flat` wrapper to `flow.bag.fields()` (`control()` is `null` and child values stay flat). A `fieldset-flat` component is optional for `<rf-field>` consumers and recommended for visual grouping; without one, `<rf-field>` renders its children directly. Headless consumers must handle the wrapper. A renderer reused from `fieldset` must support a `null` control and must not bind it to `[formGroup]`.

## TanStack Query

Choose whether Remote Flows uses its own cache or shares your application's TanStack Query client. These examples assume `fieldComponents` contains your field renderers.

**Isolated cache (default).** The SDK creates a separate `QueryClient` for each Angular environment injector that registers `provideRemoteFlows`. No TanStack provider is required for the SDK, and any host client is left alone.

```ts
import { provideRemoteFlows } from '@remoteoss/remote-flows-angular';

export const appConfig = {
  providers: [
    provideRemoteFlows({
      fields: fieldComponents,
      proxy: { url: 'https://proxy.example.com' },
      queryClient: 'isolated',
    }),
  ],
};
```

**Host-owned cache.** Set `queryClient: 'host'` to use the client's provider in the same injector or an ancestor. When both providers are in the same injector, their order does not matter. If the host has already registered its client, don't register it again.

```ts
import { provideRemoteFlows } from '@remoteoss/remote-flows-angular';
import {
  provideTanStackQuery,
  QueryClient,
} from '@tanstack/angular-query-experimental';

export const appConfig = {
  providers: [
    provideTanStackQuery(new QueryClient()),
    provideRemoteFlows({
      fields: fieldComponents,
      proxy: { url: 'https://proxy.example.com' },
      queryClient: 'host',
    }),
  ],
};
```

In host mode, SDK query keys are scoped to the SDK configuration in that injector, so host keys like `['identity']` and separate SDK installations won't share entries. The scope lasts for the injector's lifetime; don't rely on those keys for manual invalidation, prefetching, or cache reuse across app restarts. Register each proxy configuration in its own environment injector.

If you previously relied on `provideRemoteFlows` to make an ambient `QueryClient` available to your own code, register `provideTanStackQuery` yourself. Choose host mode only if you want the SDK to use that client too.

## Build and pack

```bash
pnpm run build          # runs ng-packagr into dist/
pnpm pack               # the tarball partners get
```

`publishConfig.directory` makes `pnpm pack` and `pnpm publish` take their files from `dist/`, so run them from this folder, never `npm publish` inside `dist/`. Publish with `pnpm publish --tag alpha` so a plain install never picks it up.

Core is a `workspace:*` dependency in the repo. When Angular is packed, pnpm replaces it with the exact core version from `packages/core/package.json`. **Publish core before Angular.** If Angular needs an unpublished core change, bump and publish core as described in the [core release instructions](../core/README.md). Before publishing Angular, verify that npm has the exact core version its tarball declares:

```bash
core_version=$(node -p "require('../core/package.json').version")
npm view "@remoteoss/remote-flows-core@$core_version" version
```

Do not publish Angular if that command fails or returns a different version.

The packaging check builds both tarballs and installs them into a standalone Angular app outside the workspace. It builds and runs the app at all four combinations of the lowest supported and current pinned Angular and TanStack Query versions. The check verifies the exact core dependency, a flow using a host-owned query cache, and that an unused flow is removed from the optimized output. Update the matrix when changing the declared peer ranges. The check installs the local core tarball; it does not publish packages or check the npm registry for a release.
