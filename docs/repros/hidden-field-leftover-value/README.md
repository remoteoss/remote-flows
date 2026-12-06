# Hidden field with a leftover value blocks validation

A field that the form hides can still hold an old answer. In this schema, that old answer makes another hidden field required, so the step can't be submitted and no input on the page can fix it.

## Files

| File                            | What it is                                                                                                         |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `conflicting-rules.schema.json` | Two rules that disagree: carryover "yes" makes `carryover_details` required, and unlimited paid time off hides it. |
| `backend-fixed.schema.json`     | Same schema, but the carryover rule also requires the type not to be unlimited.                                    |
| `values-leftover-yes.json`      | Unlimited paid time off with a leftover carryover "yes".                                                           |
| `values-clean.json`             | Unlimited paid time off, no leftover answer.                                                                       |

## Reproduce by hand

1. Open the json-schema-form playground: https://json-schema-form.vercel.app/?path=/docs/playground--playground
2. Paste `conflicting-rules.schema.json` as the schema.
3. Set the initial values to `values-leftover-yes.json`.
4. Submit the form, or read the validation errors shown by the playground.
5. Write down: which fields are visible, and which errors appear.
6. Repeat 2 to 5 for each of the four combinations below.

| Schema              | Values                | What to record                                |
| ------------------- | --------------------- | --------------------------------------------- |
| `conflicting-rules` | `values-leftover-yes` | Visible fields. Error on `carryover_details`? |
| `conflicting-rules` | `values-clean`        | Visible fields. Any error?                    |
| `backend-fixed`     | `values-leftover-yes` | Visible fields. Any error?                    |
| `backend-fixed`     | `values-clean`        | Visible fields. Any error?                    |

Then do it as a user would, with no initial values: pick "Fixed", answer "Yes" to carryover, switch to "Unlimited", and submit. Record the same things.

## Reproduce in the example app

1. Run `pnpm run dev` in the repo root and `pnpm run dev` in `example/`.
2. Open Onboarding for a Canada employment and go to Contract details.
3. Pick "Fixed paid time off", answer "Yes" to carryover, then switch to "Unlimited paid time off".
4. Fill the rest and press Continue. Record whether the next step opens.
