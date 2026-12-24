# @remoteoss/remote-flows-angular

Alpha. Angular components for Remote's embeddable flows. The API will change; install with the `alpha` tag.

```bash
npm install @remoteoss/remote-flows-angular@alpha
```

Create invoice schedule and Global Payroll admin onboarding are covered today. See `apps/angular` for a working example.

## Field components

`provideRemoteFlows({ fields })` takes one component per field type. The keys are the field types, as in React: `text`, `email`, `number`, `money`, `date`, `time`, `tel`, `textarea`, `select`, `multi-select`, `radio`, `checkbox`, `countries`, `file`, `work-schedule`, `statement`, `forced-value`, `fieldset` and `group-array`. A select that takes several values has the type `multi-select`; every other field keeps its own type. A field whose schema fixes its value (its `const` equals its `default`), other than a checkbox, a hidden field or a field in a `group-array` row (which keeps its own type, as in React), has the type `forced-value`, as React's `ForcedValueField`: it has no input, the flow submits the value, and `meta()` gives `forcedValue`, `label`, `description` and `statement` to show it as text. A field component reads its type from `meta().type`. A flow throws if it meets a type with no component. Hidden fields never reach your components.

Each field component also receives `path()`, the field's unique dotted path in the form (`email`, `address.city`, `items.0.amount`), which is stable for an accessibility `id` and disambiguates nested fields that share a name. `meta().name` is the field's own name in the schema, such as `email` or `city`. To lock a pre-filled field, render it as read-only or non-interactive (for example, show the current value as read-only text, or set `[readonly]` on text inputs) when `meta().name` (or `path()` for nested fields) is in a list you chose — its pre-filled value is still submitted with the form. Don't call `formControl().disable()`: the form store manages the control's disabled state from `meta().disabled`.

Global Payroll admin onboarding needs `text`, `email`, `number`, `money`, `date`, `tel`, `textarea`, `select`, `multi-select`, `countries`, `radio`, `checkbox`, `fieldset` and `group-array` (checked on every Global Payroll country for basic and administrative details, and on France, Germany and the United States for contract details); the demo's `material-fields.ts` covers all of them. A `multi-select` value is `''` until the user picks something: treat `''`, `null` and `undefined` as no selection and always write an array. A `countries` field that takes several countries has `meta().multiple === true` and its value is an array; like `multi-select`, it starts with `''` before any selection: treat `''`, `null` and `undefined` as no selection and always write an array. A single-country field has a country name. See the [Angular preview guide](../../docs/ANGULAR_PREVIEW.md#writing-a-field-component).

For `tel` fields, import `TelInputDirective` from `@remoteoss/remote-flows-angular` and bind `[rfTelInput]="meta().options"` on your `type="tel"` input alongside `[formControl]="formControl()"`. The directive displays national digits and writes the full number to the control, for example `+61412345678` for `+61 412 345 678`. It renders no picker of its own; see [how to wire a country picker](../../docs/ANGULAR_PREVIEW.md#phone-fields).

## Submission errors

`submitError()` on both flow bags (and `previewError()` on create invoice schedule) is a `SubmitError | null`: a readable `message` and the API's `fieldErrors`. In Global Payroll admin onboarding, errors that match a field also show under that field; when the API gives no message and every 422 error shows under its field, `submitError().message` is `Some fields need a correction.` In create invoice schedule, `submitError()` and `previewError()` include the API's `fieldErrors` and list them in `message`, and `submitFailed`, `previewFailed`, `result()` and `previewResult()` report an `InvoiceScheduleError` (`{ error, rawError, fieldErrors }`), matching React's `onError`. See the [Angular preview guide](../../docs/ANGULAR_PREVIEW.md#submission-errors).

In Global Payroll admin onboarding, the message and the field errors stay until the user moves to another step, the employment changes or a new `countryCode` changes the form. A new `companyId` or `legalEntityId` doesn't clear them. For the same employment, a rejection that arrives after the user moved on or the form changed is still reported, with its field errors listed in the message.

## Global Payroll step events

`rf-payroll-admin-onboarding-flow` has two outputs, the Angular counterpart of the React `onSuccess` and `onError` step callbacks:

- `success` emits the API response of each step the API accepts, the invitation included.
- `error` emits a `GPStepError` (exported by the package) each time the API rejects a step or the invitation: `{ error, rawError, fieldErrors }`, the same shape React's `onError` receives. It also emits for a rejection that arrives after the form changed.

Results that arrive after the `employmentId` input changes are ignored and emit neither output.

Both emit before the flow moves on. `flow.bag.step()` is still the submitted step only if nothing called `next()` or `goToStep()` while the step was saving, so don't use it to tell which step a response or a rejection belongs to. To show the failure to the user, use `submitError().message`: it also lists errors not shown under a field. Use the outputs for side effects such as analytics.

## Global Payroll submit

`flow.bag.onSubmit()` resolves the API response of the saved step, like React's `usePayrollAdminOnboarding().onSubmit`. It resolves `undefined` when nothing was sent: the form has errors (shown under their fields), isn't loaded yet, or a submit is already running. When the API rejects the step, it rejects with the same `GPStepError` the `error` output emits, and `submitError()` still reports it. `flow.bag.sendInvite()` resolves `undefined` and never rejects, like React's invitation step.

If the `employmentId` input changes during submission, the pending call resolves `undefined` without changing the new employment's flow, even if a request was already sent.

Calling `flow.bag.onSubmit()` straight from a template, as in `(click)="flow.bag.onSubmit()"` or `void flow.bag.onSubmit()`, leaves that rejection unhandled: catch it, or use `rf-payroll-admin-onboarding-form`, which does.

Create invoice schedule's `onSubmit()` resolves a `{ status }` and never rejects, while Global Payroll's rejects: each follows its React flow.

## Resuming Global Payroll onboarding

`rf-payroll-admin-onboarding-flow` accepts an optional `employmentId` input (`string | undefined`). With both `countryCode` and `employmentId`, the flow skips country selection and starts on `contract_details`. It requests schemas for that employment and saves to it without creating a new employment. `back()` on `contract_details` does nothing because country selection is hidden.

The `countryCode` input is optional. If you omit it, the flow uses `initialValues.basic_information.country_code` when provided. With neither, the first step shows a country picker and loads basic information for the country the admin chooses. Read the active country from `flow.bag.countryCode()`.

Changing `employmentId` resets the flow to the new employment's starting step and clears in-session values, errors and invitation acceptance. Without `employmentId`, or with an empty string, behavior is unchanged: the flow starts on `select_country` and creates the employment when basic information is saved.

## Global Payroll steps

`flow.bag.next()` moves to the step after the current one, `flow.bag.back()` moves to the previous step, and `flow.bag.goToStep(step)` jumps to the given step, like `next`, `back` and `goToStep` in React's admin bag. None of them saves the current form to the API. The steps are `select_country`, `contract_details`, `administrative_details` and `invite`. `select_country` collects basic information once a country is known; the API form key remains `basic_information`. Submitting it again after going back or calling `goToStep('select_country')` updates the employment the flow created instead of creating a second one. `next()` does nothing on `invite`, and `back()` does nothing on `select_country` or while a submission is running. Values entered on a step are kept when you move away with `onSubmit()`, `next()`, `back()` or `goToStep()` (when not submitting), and restored when you return to that step.

`flow.bag.apiSteps()` exposes the employment's onboarding steps after a successful status response, or `[]` before an employment exists, while the first request is pending or after a status-query failure. Providing `employmentId` or creating the employment starts the first request. `flow.bag.isLoading()` includes this initial steps load, not background status refreshes.

Use `flow.bag.isComplete()` to render completion, not the current step or invitation success. It is true only when the `completion` step's first sub-step is `completed`. Pending completion or missing completion data means incomplete. A pending first request or a status-query failure also means incomplete; a failed refresh does not reuse cached completion. The flow refreshes status after saving `select_country` for an existing employment, `contract_details` or `administrative_details`, before `onSubmit()` resolves, and after a successful invitation. The step stays `invite` after invitation unless the user navigated elsewhere.

Render `flow.bag.onboardingStatusError()` as a nonblocking alert and keep the current form usable. `loadError()` reports only schema failures. Call `await flow.bag.refetchSteps()` to refresh the status GET without recreating the employment, sending another invitation or emitting mutation callbacks. `refreshOnboardingStatus()` keeps working as the same status-only refresh. Both do nothing before an employment exists and replace any pending status request with a fresh one.

`flow.bag.isInvitationAccepted()` is read-only and records that the invitation POST succeeded, not that onboarding is complete. It stays true across navigation, status errors and refreshes for the same employment. A failed invitation leaves it false and can be retried.

On `invite`, show a waiting message and Refresh status when the invitation is accepted but `isComplete()` is false, including pending or missing completion status. For a status error, offer Retry status as the only status action. Never offer another invitation after acceptance. Disable refresh, retry and invitation actions when `flow.bag.isFetchingOnboardingStatus()` or `flow.bag.isSubmitting()` is true, even if the error has already cleared.

When the user moves while a step is still saving, the flow moves on from the submitted step once the API accepts it, as in React: `next()` during the administrative details save still ends on `invite`. The saved values are the ones submitted.

## Global Payroll initial values

`rf-payroll-admin-onboarding-flow` accepts an optional `initialValues` input of type `PayrollAdminInitialValues` (exported by the package): `{ basic_information?, contract_details?, administrative_details? }`. `basic_information` pre-fills the `select_country` step, matching React's `initialValues` shape.

Pre-filled values override schema defaults and are evaluated before rendering conditional fields, so dependent fields appear right away. Saved values from a resumed employment take precedence over `initialValues` unless the saved field is unset. Once the user edits or clears a field on a step, those in-session values take precedence when navigating away and back.

Pass `money` amounts in display units, just as in React. For example, `salary: 5000` displays as `5000` and is sent as `500000` (cents) on submit. Saved money values from the API are converted from cents before they are displayed.

Breaking changes during the alpha:

- Global Payroll admin onboarding: `initialValues` for `money` fields now expects display units (matching React) instead of API cents — for example pass `5000` to display `5000` and submit `500000`. Saved API values still convert from cents to display units.

- Global Payroll admin onboarding additions: the optional `employmentId` input resumes an existing employment on `contract_details` when `countryCode` is provided. Country selection is hidden, saves update that employment and `back()` on `contract_details` does nothing. Changing `employmentId` resets the flow and clears in-session values, errors and invitation acceptance. Omitting `employmentId` keeps the existing behavior.
- Global Payroll admin onboarding additions: `apiSteps()` and `refetchSteps()` expose onboarding status and a status-only refresh; existing `isComplete()` now reads from `apiSteps()`. `refreshOnboardingStatus()` remains available.
- Global Payroll admin onboarding: `submitError()` was `string | null`. Use `error.message`.
- Create invoice schedule: `submitError()` was `Error | null`. `.message` still works; `instanceof Error` and `.stack` don't.
- Create invoice schedule: failed `InvoiceScheduleSubmitResult` and `InvoiceSchedulePreviewResult`, `rf-invoice-schedule-form`'s `submitFailed` output and `rfInvoiceSchedulePreview`'s `previewFailed` output now emit an `InvoiceScheduleError` (`{ error, rawError, fieldErrors }`) instead of `Error`, matching React's `onError`. `previewError()` is now `SubmitError | null` instead of `Error | null`. `submitError()` and `previewError()` now include the API's `fieldErrors` (from `errors` maps and nested `param` messages), read nested messages without a `param`, and fall back to `"Something went wrong. Please try again later."` when nothing in an API error body is readable.
- Invoice schedule load queries and `injectIdentity()` now reject API errors with a `RequestError` instead of `Error("Request failed with status N")`. `injectMagicLink()` now rejects API errors with a `RequestError` instead of `Error("Magic link request failed (N)")`. A successful HTTP 200 response without a URL still throws `Error("Magic link request failed (200)")`.
- Import `RequestError` from `@remoteoss/remote-flows-angular` to inspect `.status`, `.body` and `.errors`. `.message` uses readable API text when available, including a nested message only when it has no `param`. A nested message with a `param` is a field error, not the request message.
- Global Payroll admin onboarding: `skipToInvite()` is removed. Use `goToStep('invite')` or `next()`.
- Global Payroll admin onboarding: `PayrollAdminStep` now uses `select_country` instead of `basic_information` and no longer includes `done`. Replace checks for `step() === 'done'` with `isComplete()` and navigation to `basic_information` with `goToStep('select_country')`.
- Global Payroll admin onboarding: `sendInvite()` now does nothing after the invitation is accepted, even if onboarding is still incomplete. Read `isInvitationAccepted()` for acceptance and use `refreshOnboardingStatus()` to check completion without another POST. `isComplete()` remains API-derived.
- Global Payroll admin onboarding: `onSubmit()` resolved `undefined` and never rejected. It now resolves the step's API response and rejects with a `GPStepError`, the same object the `error` output emits, when the API rejects the step, so catch it when you await it.
- Global Payroll admin onboarding: errors are read inside the API's `error` envelope when there is one, otherwise from the body, as in React. An `errors` map outside the envelope is ignored, and a message without a field next to an `errors` map is now shown. The generic sentence is now React's "Something went wrong. Please try again later." (it ended with "Please try again.").
- Global Payroll admin onboarding: `submitError().message` and the `GPStepError` message (`error.message`, sent to the `error` output and the `onSubmit()` rejection) now use the same API-message reading. They read it like React first, inside the `error` envelope and its nested `message`, then use the API's wider reading when React only gives the generic sentence: for example, 'Not allowed' for an `error` string or 'Company not found' for a message inside `errors`. A top-level `message` next to an `error` envelope no longer replaces the nested message. `submitError().message` also lists errors not shown under a field and drops the form's request-key prefix, such as `basic_information.`.
- Global Payroll admin onboarding: `loadError()` now shows a nested message, so `{ error: { message: { message: 'x' } } }` gives 'x' instead of "Request failed with status N".
- Global Payroll admin onboarding: onboarding-status failures moved from `loadError()` to `onboardingStatusError()`. Keep forms visible for this error and use `refreshOnboardingStatus()` for a status-only retry; `isFetchingOnboardingStatus()` tracks the request.
- Global Payroll admin onboarding: without `legalEntityId`, the flow used the company's legal entity with Global Payroll enabled in the employment's country. It now uses the first one, whatever its country, like React. Pass `legalEntityId` to pick another one.
- Global Payroll admin onboarding: `loadError()` no longer reports a company without a legal entity with Global Payroll enabled, nor a failed legal entity list, so the flow opens. Check `legalEntities()` and `isErrorLegalEntities()`.
- Global Payroll admin onboarding: creating the employment without a legal entity now fails with `No GP-enabled legal entity available. Cannot create an employment.` instead of `No legal entity with global payroll enabled.`
- Global Payroll admin onboarding: the flow now always calls `GET /v1/companies/{company_id}/legal-entities`, also with `legalEntityId`, and `isLoading()` waits for it. A proxy that allow-lists routes must forward it.
- Field components: the `fields` map is keyed by the field's `type` and `meta().inputType` is renamed `meta().type`. A select that takes several values needs a `multi-select` component.
- Field components: a field whose schema fixes its value has the type `forced-value` instead of its own type, except in a `group-array` row, so provide a `forced-value` component. `meta()` has a new `forcedValue` member.
- Field components: `FieldComponent` has a new required `path` input and `meta()` has a new `name` member. When rendering a field component directly outside `<rf-field>`, pass `[path]="path()"`; any `FieldMeta` literals need `name`.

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

Core is a `workspace:*` dependency, so the repo, the demo app and the type-check all use the local `packages/core`. When the package is packed, pnpm writes core's current version into the manifest. Partners get that published version, which can lag `main`. When the Angular package needs a core change, bump and publish core first, then pack this package.
