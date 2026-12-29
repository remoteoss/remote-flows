# Angular preview

`@remoteoss/remote-flows-angular` brings Remote's embeddable flows to Angular. It is an early alpha prototype. We are sharing it now so you can try it and tell us what you need before the API settles.

## Status

- **Prototype.** The API will change between alpha releases without a deprecation period.
- **Narrow scope.** Two flows are covered:
  - Create invoice schedule, for contractors (including invoice preview and API error handling). Updating and skipping schedules are not covered yet.
  - Global Payroll admin onboarding, as a proof of concept: country selection, basic information (creates the employment), contract details, administrative details and the invitation. Pass `employmentId` and `countryCode` to resume an existing employment from contract details. The employee's own onboarding is not covered yet.
- **Open for changes.** The shape of the package, the field components and the flow API are all still up for discussion. If something is awkward, missing or surprising, we want to hear it.
- **Not for production yet.** Install it with the `alpha` tag and expect to adapt when we release.

```bash
npm install @remoteoss/remote-flows-angular@alpha
```

Requirements: Angular 20, `@tanstack/angular-query-experimental` 5 and RxJS 7.8, within the [Angular package's declared peer ranges](../packages/angular/package.json). Both zoneless and zone.js apps work.

## Try the demo

- Angular demo: https://remote-flows-angular.vercel.app/?employmentId=4279eb0a-1a85-4a0b-a162-4045d9f490e3
- React demo: https://remote-flows-eight.vercel.app

The demos run against Remote's sandbox. They sit behind a password, so ask your Remote contact for access. The Angular demo link above already includes a sandbox contractor. To use another, change the `employmentId` in the URL.

The source for the demo is in [`apps/angular`](../apps/angular). The part you would write yourself is `src/app`, which is a good starting point to copy from.

## How it works

The Angular package follows the same design as the React SDK. Every flow gives you the business logic (API calls, validation, state, error handling), and you bring the UI.

You set up three things:

1. **Providers.** `provideRemoteFlows` registers the API client and your field components once, at app level.
2. **Field components.** You supply one Angular component per field type, using your own design system (the demo uses Angular Material). The flow decides which fields to show and what they validate. Your components only render them.
3. **The flow in a template.** You place the flow component, the form and your own submit button, and read the flow state from a template reference.

```ts
// app.config.ts
provideRemoteFlows({
  fields: MY_FIELD_COMPONENTS,
  proxy: { url: window.location.origin },
});
```

```html
<rf-invoice-schedule-flow
  #flow="rfInvoiceScheduleFlow"
  [employmentId]="employmentId"
>
  @if (flow.bag.isLoading()) {
  <my-spinner />
  } @else {
  <rf-invoice-schedule-form />
  <button rfInvoiceScheduleSubmit>Create invoice schedule</button>

  @if (flow.bag.createdScheduleId(); as id) {
  <p>Invoice schedule created: {{ id }}</p>
  } }
</rf-invoice-schedule-flow>
```

The `flow.bag` is the Angular counterpart of the render prop in React. It exposes signals such as `isLoading()`, `error()` and `createdScheduleId()`.

Each field component receives a real Angular `FormControl` (a `FormGroup` for a `fieldset`, `null` for a `fieldset-flat` whose children stay flat on the parent `FormGroup`, a `FormArray` for a list of items) plus the field's metadata. Validation errors come back from the flow and show through your usual form error UI.

### Submission errors

When the API rejects a submission, `flow.bag.submitError()` returns a `SubmitError` (exported by the package): a readable `message` and the API's `fieldErrors`, each `{ field, messages, userFriendlyLabel }`. Render `error.message`. In Global Payroll, API validation errors for fields that are not rendered remain in this form-level summary. Eligible visible controls still receive API errors regardless of renderer registration, so headless consumers with an empty `fields` map can render `control.errors.server`; the same error remains in the summary when no `<rf-field>` renderer is registered. The summary does not include client-side validation errors: they still block submission, and an unsupported field shows its unsupported-component alert, but its local validation message is not added to the banner.

In Global Payroll admin onboarding, an API error that matches a rendered field shows under that field, through your field component's usual error display, until the user edits that field. The message lists the API's own text and the errors that match no field, for example `provisional_start_date: must be in the future`. When the API gives no message and every 422 error shows under its field, the message is `Some fields need a correction.` An error on a locked (disabled) field goes in the message instead, because the user can't edit that field and many form UIs hide errors on disabled controls.

The message and the field errors clear when the user moves to another step, the flow switches company or employment, or a new `countryCode` changes the form. Changing only `legalEntityId` doesn't clear them. Within the same session, a rejection that arrives after the user moved on or the form changed is still reported, with its field errors listed in the message, because they no longer match the fields on screen.

In create invoice schedule, `submitError()` and `previewError()` return a `SubmitError` with the API's message and `fieldErrors` (with field errors listed in `message`), matching React. `rf-invoice-schedule-form`'s `submitFailed` output, `rfInvoiceSchedulePreview`'s `previewFailed` output, and the failed outcomes of `onSubmit()` and `previewInvoice()` report an `InvoiceScheduleError` (`{ error, rawError, fieldErrors }`, exported by the package), the same shape React's `onError` receives.

### Global Payroll step events

`rf-payroll-admin-onboarding-flow` has two outputs. They emit the same results returned by `submit()` and `sendInvite()`:

- `success` emits a `PayrollAdminCommandSuccess` with `status: 'succeeded'` and the API `response`.
- `error` emits a `PayrollAdminCommandFailure` with `status: 'failed'` and a `GPStepError` in `error`.

Read `action`, `step` and `employmentId` from `$event`, not from the bag: the result captures them when the command is called, even if the user later navigates. Results that arrive after the flow switches company or employment are ignored and emit neither output. Use `flow.bag.submitError()?.message` for a user-facing message that includes errors not shown under a field.

```html
<rf-payroll-admin-onboarding-flow
  #flow="rfPayrollAdminOnboardingFlow"
  [companyId]="companyId"
  [countryCode]="countryCode"
  (success)="onStepSaved($event)"
  (error)="onStepRejected($event)"
>
  ...
</rf-payroll-admin-onboarding-flow>
```

### Global Payroll submit

Use `(click)="flow.bag.submit()"` to save the current form or `(click)="flow.bag.sendInvite()"` to send the invitation. Neither command rejects for validation or API failures. Await the result if you need to handle a particular `status`: `succeeded`, `failed`, `invalid` or `skipped`. A skipped result has a `reason`; for example, `employment-changed` means an in-flight result was ignored after switching company or employment. `invalid` and `skipped` do not emit an output. See the [command contract](../packages/angular/README.md#global-payroll-commands-and-outputs) for all reasons. Client-side validation failures return `status: 'invalid'`; their messages appear under rendered fields, while an unsupported field only has its unsupported-component alert.

```ts
protected async save(flow: PayrollAdminOnboardingFlowComponent) {
  const result = await flow.bag.submit();
  if (result.status === 'succeeded') {
    this.analytics.track('gp_step_saved', { step: result.step });
  }
}
```

### Resuming Global Payroll onboarding

`rf-payroll-admin-onboarding-flow` accepts an optional `employmentId` input (`string | undefined`). When both `countryCode` and `employmentId` are provided, country selection is hidden and the flow starts on `contract_details`. Schema requests include `employment_id`, and saves update that employment without creating a new one. Calling `flow.bag.back()` on `contract_details` does nothing.

The `countryCode` input is optional. If you omit it, the flow uses `initialValues.basic_information.country_code` when provided. With neither, the first step shows a country picker, then loads basic information for the country the admin chooses. You can read the active country from `flow.bag.countryCode()`.

```html
<rf-payroll-admin-onboarding-flow
  #flow="rfPayrollAdminOnboardingFlow"
  [companyId]="companyId"
  [countryCode]="countryCode"
  [employmentId]="employmentId"
>
  ...
</rf-payroll-admin-onboarding-flow>
```

Changing `employmentId` resets the flow to the new employment's starting step and clears in-session values and errors. Without `employmentId`, or with an empty string, behavior is unchanged: the flow starts on `select_country`, and saving basic information creates the employment.

Changing `companyId` starts a fresh session. Set a new `employmentId` and `legalEntityId` with the company change if needed; unchanged IDs from the previous company aren't reused. Reflecting a newly created `employmentId` back to the flow for the same company doesn't reset the session.

### Global Payroll steps

`next()` and `goToStep()` leave the current step unchanged if the target is hidden or requires a country or employment ID that is missing. Submit basic information to create the employment before opening contract or administrative details. You can still jump directly to `invite`, but sending the invitation requires an employment. `back()` skips unavailable steps.

When resuming with an employment ID, supplying a country opens contract details and hides `select_country`, even if the country arrives later. Once an employment exists, clearing the country input keeps the active country and form for that session.

`flow.bag.next()` moves to the step after the current one, `flow.bag.back()` moves to the previous step, and `flow.bag.goToStep(step)` jumps to the given step, like `next`, `back` and `goToStep` in React's admin bag. None of them saves the current form to the API. The steps are `select_country`, `contract_details`, `administrative_details` and `invite`. `select_country` collects basic information once a country is known; the API form key remains `basic_information`. Submitting it again after going back or calling `goToStep('select_country')` updates the employment the flow created instead of creating a second one. `next()` does nothing on `invite`, and `back()` does nothing on `select_country` or while a submission is running. Values entered on a step are kept when you move away with `submit()`, `next()`, `back()` or `goToStep()` (when not submitting), and restored when you return to that step.

`flow.bag.apiSteps()` exposes the employment's onboarding steps after a successful status response, or `[]` before an employment exists, while the first request is pending or after a status-query failure. Providing `employmentId` or creating the employment starts the first request. `flow.bag.isLoading()` includes this initial steps load, not background status refreshes.

Use `flow.bag.isComplete()` to render completion, not the current step or invitation success. It is true only when the `completion` step's first sub-step is `completed`. Pending completion or missing completion data means incomplete. A pending first request or a status-query failure also means incomplete; a failed refresh does not reuse cached completion. The flow refreshes status after saving `select_country` for an existing employment, `contract_details` or `administrative_details`, before `submit()` resolves, and after a successful invitation. The step stays `invite` after invitation unless the user navigated elsewhere.

Render `flow.bag.onboardingStatusError()` as a nonblocking alert and keep the current form usable. Call `await flow.bag.refreshOnboardingStatus()` to refresh the status GET without recreating the employment, sending another invitation or emitting mutation callbacks. It does nothing before an employment exists and replaces any pending status request with a fresh one.

When saved employment details are not found (HTTP 404), render `flow.bag.savedValuesWarning()` as a nonblocking alert. The contract and administrative details steps can still use partner and schema defaults. Other saved employment read failures block saving. `flow.bag.loadError()` reports these failures as well as country picker and form schema errors.

`flow.bag.isInvitationAccepted()` is read-only and records that the invitation POST succeeded, not that onboarding is complete. The flow remembers acceptance for each employment until it is destroyed, even if you switch away and back. A failed invitation leaves it false and can be retried. The flow waits for the status refresh to finish before emitting invitation success. A refresh failure does not undo the invitation.

On `invite`, show a waiting message and Refresh status when the invitation is accepted but `isComplete()` is false, including pending or missing completion status. For a status error, offer Retry status as the only status action. Never offer another invitation after acceptance. Disable refresh, retry and invitation actions when `flow.bag.isFetchingOnboardingStatus()` or `flow.bag.isSubmitting()` is true, even if the error has already cleared.

When the user moves while a step is still saving, the flow moves on from the submitted step once the API accepts it, as in React: `next()` during the administrative details save still ends on `invite`. The saved values are the ones submitted.

### Global Payroll initial values

`rf-payroll-admin-onboarding-flow` accepts an optional `initialValues` input of type `PayrollAdminInitialValues` (exported by the package), grouped by step: `{ basic_information?, contract_details?, administrative_details? }`. `basic_information` pre-fills the `select_country` step, matching React's `initialValues` shape.

```ts
protected readonly initialValues: PayrollAdminInitialValues = {
  basic_information: { full_name: 'Ada Lovelace' },
  contract_details: { annual_salary: 5000 },
  administrative_details: { tax_number: '123-456' },
};
```

```html
<rf-payroll-admin-onboarding-flow
  #flow="rfPayrollAdminOnboardingFlow"
  [companyId]="companyId"
  [countryCode]="countryCode"
  [initialValues]="initialValues"
>
  ...
</rf-payroll-admin-onboarding-flow>
```

Pre-filled values override schema defaults and seed conditional fields so dependent fields render right away. Saved values from a resumed employment take precedence over `initialValues` unless the saved field is unset. Once the user edits or clears a field, those in-session values take precedence over `initialValues` across step navigation.

Pass `money` amounts in display units, just as in React — for example `5000` renders as `5000` in the form and submits `500000` (cents). Saved money values from the API are converted from cents before they are displayed.

**Breaking changes during the alpha:**

- Global Payroll admin onboarding: changing `companyId` starts a fresh session and clears submit and field errors. Unchanged `employmentId` and `legalEntityId` inputs from the previous company aren't reused. A pending `submit()` from the old session resolves `{ status: 'skipped', reason: 'employment-changed' }` without emitting `success` or `error`.
- Global Payroll admin onboarding: `initialValues` for `money` fields now expects display units (matching React) instead of API cents — for example pass `5000` to display `5000` and submit `500000`. Saved API values still convert from cents to display units.
- Global Payroll admin onboarding additions: the optional `employmentId` input resumes an existing employment on `contract_details` when `countryCode` is provided. Country selection is hidden, saves update that employment and `back()` on `contract_details` does nothing. Changing `employmentId` resets the flow and clears in-session values and errors. Omitting `employmentId` keeps the existing behavior.
- Global Payroll admin onboarding additions: `apiSteps()` exposes onboarding status and `isComplete()` reads it. Use `refreshOnboardingStatus()` for a status-only refresh.
- Global Payroll admin onboarding: `submitError()` was `string | null`. Replace `{{ error }}` with `{{ error.message }}`.
- Create invoice schedule: `submitError()` was `Error | null`. `.message` still works, but it is no longer an `Error`, so `instanceof Error` and `.stack` don't.
- Create invoice schedule: failed `InvoiceScheduleSubmitResult` and `InvoiceSchedulePreviewResult`, `rf-invoice-schedule-form`'s `submitFailed` output and `rfInvoiceSchedulePreview`'s `previewFailed` output now emit an `InvoiceScheduleError` (`{ error, rawError, fieldErrors }`) instead of `Error`, matching React's `onError`. `previewError()` is now `SubmitError | null` instead of `Error | null`. `submitError()` and `previewError()` now include the API's `fieldErrors` (from `errors` maps and nested `param` messages), read nested messages without a `param`, and fall back to `"Something went wrong. Please try again later."` when nothing in an API error body is readable.
- Invoice schedule load queries and `injectIdentity()` now reject API errors with a `RequestError` instead of `Error("Request failed with status N")`. `injectMagicLink()` now rejects API errors with a `RequestError` instead of `Error("Magic link request failed (N)")`. A successful HTTP 200 response without a URL still throws `Error("Magic link request failed (200)")`.
- Import `RequestError` from `@remoteoss/remote-flows-angular` to inspect `.status`, `.body` and `.errors`. `.message` uses readable API text when available, including a nested message only when it has no `param`. A nested message with a `param` is a field error, not the request message.
- Global Payroll admin onboarding: `skipToInvite()` is removed. Use `flow.bag.goToStep('invite')` or `flow.bag.next()`.
- Global Payroll admin onboarding: `PayrollAdminStep` now uses `select_country` instead of `basic_information` and no longer includes `done`. Replace checks for `step() === 'done'` with `isComplete()` and navigation to `basic_information` with `flow.bag.goToStep('select_country')`.
- Global Payroll admin onboarding: `sendInvite()` now does nothing after the invitation is accepted, even if onboarding is still incomplete. Read `isInvitationAccepted()` for acceptance and use `refreshOnboardingStatus()` to check completion without another POST. `isComplete()` remains API-derived.
- Global Payroll admin onboarding: replace `flow.bag.onSubmit()` with `flow.bag.submit()`. Both `submit()` and `sendInvite()` now resolve a `PayrollAdminCommandResult`; on failure, read `result.error` instead of catching a rejection. The flow outputs now emit the same success or failure result as the commands.
- Global Payroll admin onboarding: errors are read inside the API's `error` envelope when there is one, otherwise from the body, as in React. An `errors` map outside the envelope is ignored, and a message without a field next to an `errors` map is now shown. The generic sentence is now React's "Something went wrong. Please try again later." (it ended with "Please try again.").
- Global Payroll admin onboarding: `submitError().message` and the `GPStepError` message (`result.error.error.message` on failed commands and the `error` output) use the same API-message reading. They read it like React first, inside the `error` envelope and its nested `message`, then use the API's wider reading when React only gives the generic sentence: for example, 'Not allowed' for an `error` string or 'Company not found' for a message inside `errors`. A top-level `message` next to an `error` envelope no longer replaces the nested message. `submitError().message` also lists errors not shown under a field and drops the form's request-key prefix, such as `basic_information.`.
- Global Payroll admin onboarding: `loadError()` now shows a nested message, so `{ error: { message: { message: 'x' } } }` gives 'x' instead of "Request failed with status N".
- Global Payroll admin onboarding: onboarding-status failures moved from `loadError()` to `onboardingStatusError()`. Keep forms visible for this error and use `refreshOnboardingStatus()` for a status-only retry; `isFetchingOnboardingStatus()` tracks the request.
- Global Payroll admin onboarding: without a `legalEntityId` input, the flow used the company's legal entity with Global Payroll enabled in the employment's country (`countryCode`). It now uses the first one, whatever its country, like React. If you relied on the country match, pass `legalEntityId`.
- Global Payroll admin onboarding: `flow.bag.loadError()` is no longer set when the company has no legal entity with Global Payroll enabled, or when the legal entity list fails to load. Check `flow.bag.legalEntities()` (empty when there is none) and `flow.bag.isErrorLegalEntities()` yourself, as React's consumers do. Without a legal entity, submitting basic information fails: `flow.bag.submit()` resolves a failed result and `flow.bag.submitError()` reports it.
- Global Payroll admin onboarding: a saved employment read failure other than HTTP 404 now sets `flow.bag.loadError()` and blocks saving instead of opening a form with defaults alone.
- Invoice Schedule employment reads with a successful HTTP status but a `null` body now report a `RequestError` through `flow.bag.error()`. In Global Payroll, the same response reports an error through `flow.bag.loadError()` for saved employment or form schema, `flow.bag.isErrorLegalEntities()` for legal entities, and `flow.bag.onboardingStatusError()` for onboarding status. Global Payroll country picker failures now report a `RequestError` through `flow.bag.loadError()`.
- Global Payroll admin onboarding: that error message was `No legal entity with global payroll enabled.` It is now React's `No GP-enabled legal entity available. Cannot create an employment.` Update code that matches the old text.
- Global Payroll admin onboarding: the flow now always calls `GET /v1/companies/{company_id}/legal-entities`, also when you pass `legalEntityId`, and `flow.bag.isLoading()` waits for it. If your proxy allow-lists routes, forward this one.
- Field components: the `fields` map is keyed by the field's `type`, as in React, and `meta().inputType` is renamed `meta().type`. A select that takes several values now needs a `multi-select` component.
- Field components: a field whose schema fixes its value has the type `forced-value` instead of its own type, except in a `group-array` row, so provide a `forced-value` component. `meta()` has a new `forcedValue` member.
- Field components: `FieldComponent` has a new required `path` input and `meta()` has a new `name` member. When rendering a field component directly outside `<rf-field>`, pass `[path]="path()"`; any `FieldMeta` literals need `name`.
- Field components: schemas with flat fieldsets (`x-jsf-fieldsets` / `x-rmt-flatFieldsets`) add a `fieldset-flat` wrapper to `flow.bag.fields()` (`control()` is `null` and child values stay flat). A `fieldset-flat` component is optional for `<rf-field>` consumers and recommended for visual grouping; without one, `<rf-field>` renders its children directly. Headless consumers must handle the wrapper. A renderer reused from `fieldset` must support a `null` control and must not bind it to `[formGroup]`.

### Writing a field component

Extend `LeafFieldComponent` for a leaf field and render it with your own markup. It gives you:

- `meta()`: the field's `label`, `description`, `required`, `multiple` (`true` when the field takes several values, such as a `countries` field), `disabled`, `options` (for selects, multi-selects, countries, radios and tel fields), `type` and `additionalProps` (for example the `currency` of a money field).
- `formControl()`: the control to bind with `[formControl]`.
- `visibleError()`: the error message once the field has been touched or the form submitted, otherwise `null`.

`key()` identifies the rendered field. `path()` is the dotted data path (`email`, `address.city`, `items.0.amount`), or `null` for statements and flat fieldsets. Use `key()` for rendering. `meta().name` is the field's own name in the schema, such as `email` or `city`. To lock a pre-filled field, render it as read-only or non-interactive (for example, show the current value as read-only text, or set `[readonly]` on text inputs) when `meta().name` (or `path()` for nested fields) is in a list you chose — the pre-filled value is still submitted with the form. Don't call `formControl().disable()`: the form store manages the control's disabled state from `meta().disabled`.

```ts
import { Component } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import {
  LeafFieldComponent,
  FieldComponents,
} from '@remoteoss/remote-flows-angular';

@Component({
  selector: 'my-select-field',
  imports: [ReactiveFormsModule],
  template: `
    <label>
      {{ meta().label }}
      <select [formControl]="formControl()">
        @for (option of meta().options; track option.value) {
          <option [value]="option.value">{{ option.label }}</option>
        }
      </select>
    </label>
    @if (visibleError(); as error) {
      <p class="my-error">{{ error }}</p>
    }
  `,
})
export class MySelectField extends LeafFieldComponent {}

export const MY_FIELD_COMPONENTS: FieldComponents = {
  select: MySelectField,
  // text: MyInputField, radio: MyRadioField, ...
};
```

The map is keyed by the field's type, the same keys as React's field components: `text`, `email`, `number`, `money`, `date`, `time`, `tel`, `textarea`, `select`, `multi-select`, `radio`, `checkbox`, `countries`, `file`, `statement`, `forced-value`, `fieldset`, `fieldset-flat` and `group-array`. A select that takes several values has the type `multi-select`; every other field keeps its own type (`countries` with several values stays `countries`). A field whose schema fixes its value (its `const` equals its `default`), other than a checkbox, a hidden field or a field in a `group-array` row (which keeps its own type, as in React), has the type `forced-value`, as React's `ForcedValueField`: it has no input, the flow submits the value, and `meta()` gives `forcedValue`, `label`, `description` and `statement` to show it as text. A `fieldset-flat` groups fields visually under `meta().label` (and `meta().description` when present) without nesting their values: `control()` and `path()` are `null`, its `key()` is prefixed with `fieldset-flat:` to avoid collisions with same-name fields while its children keep their flat paths and controls on the parent `FormGroup`, and registering its component is optional for `<rf-field>` consumers but recommended when they want the visual grouping. Without one, `<rf-field>` renders its children directly and the outlet host does not add a layout box. Headless consumers still receive the `flat-fieldset` wrapper in `flow.bag.fields()` and must handle it. A renderer reused from `fieldset` must support `control() === null` and must not bind it to `[formGroup]`. Other missing components render an alert with the `unsupported-field-component` diagnostic and structured `data-field-type` and `data-field-path` attributes. Global Payroll's form-level summary retains API validation errors for unrendered fields; it does not include local client-side validation messages, which remain on controls and still block submission. The demo's [`material-fields.ts`](../apps/angular/src/app/fields/material-fields.ts) covers `text`, `email`, `number`, `money`, `date`, `tel`, `textarea`, `select`, `multi-select`, `countries`, `radio`, `checkbox`, `statement`, `forced-value`, `fieldset`, `fieldset-flat` and `group-array`. Hidden fields are handled by the flow itself: their values are sent, but they never reach your components. Extend `FieldsetComponent` for `fieldset` or `fieldset-flat`, `ArrayFieldComponent` for `group-array`, and `FieldComponent` for `statement`. Fieldsets and lists receive `children()` and `array()` and render each child with `<rf-field [view]="child" />`; see `FieldsetField` and `GroupArrayField` there.

Global Payroll admin onboarding needs a component for `text`, `email`, `number`, `money`, `date`, `tel`, `textarea`, `select`, `multi-select`, `countries`, `radio`, `checkbox`, `fieldset` and `group-array`. Register `fieldset-flat` as well when you want grouped headings and descriptions. This list comes from the sandbox schemas of every Global Payroll country for basic and administrative details; contract details could only be checked for France, Germany and the United States. What each new one holds, as in React:

- `multi-select`: an array of option values. It starts at `[]` if nothing is selected. Write an array, including `[]` to clear a selection. An untouched blank picker that had no value is left out of the request.
- `countries`: the chosen option's `value`, a country name, or an array of country names when `meta().multiple` is `true`. A multiple `countries` field starts with `[]` before any selection; always write an array. The demo renders a multiple select for those fields and keeps an array value.
- `checkbox`: `true` or `false`.
- `tel`: the full international number, for example `+61412345678`. The demo uses a phone input and a country code picker.

### Phone fields

Import `TelInputDirective` from `@remoteoss/remote-flows-angular` and add it to your field component's `imports` along with `ReactiveFormsModule`:

```html
<input
  type="tel"
  [attr.aria-label]="meta().label"
  [formControl]="formControl()"
  [rfTelInput]="meta().options"
  #tel="rfTelInput"
/>
```

The directive removes whitespace from user input and shows only the national number when it recognizes the dial code. Typing `+61 412 345 678` displays `412345678` and stores `+61412345678` in the control. Pre-filled values are displayed without rewriting the control.

Use `tel.countries()` to populate your own picker, `tel.selectedCountry()` to show the current choice and `tel.disabled()` to disable it with the input. Call `tel.selectCountry(country)` when the user picks a country. The picker identifies a country by its `name` and `dialCode` together, since countries can share a code. The directive reads these from the option's `label` and optional `meta.countryCode`; the optional `pattern` supplies any area codes. The demo's `TelField` shows a complete implementation.

### Authentication

The browser never holds Remote credentials. Your frontend talks to a small backend proxy that you own, and the proxy calls Remote with a token. The demo includes a minimal proxy in [`apps/angular/api`](../apps/angular/api). Point `proxy.url` at your own, and see [Securing authentication](./AUTHENTICATION_SECURITY.md) for what it must check.

## Philosophy

- **Headless first.** You get the logic; the UI is yours. Use as much or as little of what we ship as you like.
- **Business logic stays with us.** You should not need to know about Remote's API shapes, country rules or validation to embed a flow. When rules change, the form changes, and your code does not.
- **Same flows across frameworks.** React and Angular share one core, so behavior and validation match between them. A fix in one reaches both.
- **Stability as the SDK matures.** React is the stable surface today. Angular will move toward the same promise once we have your feedback.

## Give feedback

This is the part we most want from you. Useful things to tell us:

- Where the field component contract gets in your way.
- Whether you need NgModules, standalone components only, or both.
- Anything that took longer than it should to set up.

## Related

- [README](../README.md) for the React SDK
- [`packages/angular`](../packages/angular) for the package source
- [`apps/angular`](../apps/angular) for the demo app
