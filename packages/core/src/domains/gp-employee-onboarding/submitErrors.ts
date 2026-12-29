import {
  asRecord,
  extractFieldErrors,
  formatSubmitErrorMessage,
  type NormalizedFieldError,
  readableErrorMessage,
  readableStepErrorMessage,
  RequestError,
  type SubmitError,
} from '../../errors';

const REQUEST_PREFIXES_BY_FORM = {
  global_payroll_personal_details: ['personal_details.'],
  address_details: ['address_details.'],
  global_payroll_bank_account_details: [
    'bank_account_details.local_details.',
    'bank_account_details.international_details.',
    'bank_account_details.',
  ],
  global_payroll_federal_taxes: ['federal_taxes.'],
  global_payroll_state_taxes: ['state_taxes.'],
};

export type GPEmployeeForm = keyof typeof REQUEST_PREFIXES_BY_FORM;

export function toGPEmployeeSubmitError(
  error: unknown,
  submittedForm: GPEmployeeForm,
  isShownOnField?: (fieldError: NormalizedFieldError) => boolean,
): SubmitError {
  const body = error instanceof RequestError ? error.body : error;
  const record = asRecord(body);
  const details = (asRecord(record?.error) ?? record)?.message;
  const bodies = Array.isArray(details)
    ? [body, ...details.map((message: unknown) => ({ message }))]
    : [body];
  const prefixes = REQUEST_PREFIXES_BY_FORM[submittedForm];
  const errorsByField = new Map<string, string[]>();

  for (const { field: path, messages } of bodies.flatMap(extractFieldErrors)) {
    const prefix = prefixes.find((prefix) => path.startsWith(prefix));
    const field = prefix ? path.slice(prefix.length) : path;
    errorsByField.set(field, [
      ...(errorsByField.get(field) ?? []),
      ...messages,
    ]);
  }

  const fieldErrors = Array.from(errorsByField, ([field, messages]) => ({
    field,
    messages,
    userFriendlyLabel: field,
  }));
  const message = bodies
    .map((entry) =>
      entry instanceof Error
        ? readableErrorMessage(entry)
        : readableStepErrorMessage(entry),
    )
    .filter(Boolean)
    .join('; ');

  return {
    message: formatSubmitErrorMessage(message, fieldErrors, isShownOnField),
    fieldErrors,
  };
}
