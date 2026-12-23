## Flows

Review changed or added code only; mention pre-existing issues only when the diff worsens them. A flow must not import from a sibling flow. Every flow is exposed both as a render-prop component and as a headless hook; check that both stay in sync. Parse and validation functions on the flow bag are async.

## Flow forms

Schema-backed forms are built with useHeadlessForm, never createHeadlessForm, with strategy buildOnce and saved initial values in API units. API data (options, defaults, disabled) goes into a memoized schema before the build, never onto form.fields afterwards. If form behaviour (visibility, defaults, a derived value) needs useEffect, watch or setValue in a form component, ask whether the JSON schema can express it first. Expose handleValidation and parseFormValues on the flow bag rather than calling parseJSFToValidate by hand, and call onValuesChange when form values change.

## Flow mutations and state

All mutations go through mutationToPromise and mutateAsyncOrThrow, and a caught error is narrowed with isMutationError before reading normalizedErrors, fieldErrors, rawError or response, then re-thrown. Hooks must aggregate loading and submitting state from every query and mutation they use. Warnings driven by API data are partner UI: they belong on the flow bag and are rendered in example/src, never inside a *Form.tsx. A mutation bound with createClientMutation already returns a memoized mutateAsyncOrThrow; do not wrap it again. For loading, add each query's isLoading to initialLoading; for submitting, add each original mutation's isPending to isSubmitting, never the wrapped function.

## Flow findings to report

Report only bugs a user can hit through ordinary use. Skip failures that need two independent requests to fail, or an interaction inside a sub-second window, unless the result is data loss or a wrong submission. When several findings share one root cause, report them as one comment.
