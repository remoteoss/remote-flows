import { asRecord, readableErrorMessage, RequestError } from '../../errors';

export type GPEmployeeTaxStep = 'federal_taxes' | 'state_taxes';

export type GPEmployeeTaxSchemaErrorKind = 'schema_unavailable' | 'load_error';

function getStatus(error: unknown): number | undefined {
  const record = asRecord(error);
  const status = record?.status ?? asRecord(record?.response)?.status;
  return typeof status === 'number' ? status : undefined;
}

/**
 * Pass only tax PUT errors, never saved-values GET errors, which can also
 * return HTTP 404 with "Tax task not found".
 */
export function isGPEmployeeTaxSubmitPendingEnrollment(
  taxStep: GPEmployeeTaxStep,
  error: unknown,
): boolean {
  const status = getStatus(error);
  const body =
    error instanceof RequestError
      ? error.body
      : (asRecord(error)?.rawError ?? error);
  const messages = [
    readableErrorMessage(body),
    readableErrorMessage(asRecord(body)?.error),
  ];

  return messages.some((message) => {
    if (!message) {
      return false;
    }
    if (taxStep === 'federal_taxes') {
      return status === 404 && /tax task not found/i.test(message);
    }
    return (
      taxStep === 'state_taxes' &&
      ((status === 404 &&
        /jurisdiction not found for this employment/i.test(message)) ||
        (status === 422 &&
          /state tax submission is not available for this employment/i.test(
            message,
          )))
    );
  });
}

export function classifyGPEmployeeTaxSchemaError(
  error: unknown,
): GPEmployeeTaxSchemaErrorKind {
  const status = getStatus(error);
  return status === 400 || status === 404 || status === 422
    ? 'schema_unavailable'
    : 'load_error';
}
