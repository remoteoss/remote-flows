export type FieldError = { field: string; messages: string[] };

export type NormalizedFieldError = FieldError & { userFriendlyLabel: string };

/** A readable form-level message and the field errors returned by the API. */
export type SubmitError = {
  message: string;
  fieldErrors: NormalizedFieldError[];
};

export type StepError = {
  error: Error;
  rawError: Record<string, unknown>;
  fieldErrors: NormalizedFieldError[];
};

type ErrorRecord = Record<string, unknown>;

export const GENERIC_MESSAGE = 'Something went wrong. Please try again later.';
const FIELDS_NEED_CORRECTION = 'Some fields need a correction.';
const DESCRIPTOR_KEYS = [
  'code',
  'details',
  'error',
  'message',
  'skippable',
  'source',
];

export function asRecord(value: unknown): ErrorRecord | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as ErrorRecord)
    : undefined;
}

function isJson(text: string) {
  if (!text.startsWith('{') && !text.startsWith('[')) {
    return false;
  }
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

function readable(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const text = value.trim();
  return text && !text.includes('[object Object]') && !isJson(text)
    ? text
    : undefined;
}

function errorLevel(value: unknown): ErrorRecord | undefined {
  const record = asRecord(value);
  return record?.error ? asRecord(record.error) : record;
}

function errorEnvelope(value: unknown): ErrorRecord | undefined {
  const record = asRecord(value);
  return asRecord(record?.error) ?? record;
}

function nestedMessage(
  level: ErrorRecord | undefined,
): { message: string; param?: string } | undefined {
  const detail = asRecord(level?.message);
  const message = readable(detail?.message);
  if (!message) {
    return undefined;
  }
  const param = readable(detail?.param);
  return param ? { message, param } : { message };
}

function messageWithoutField(level: ErrorRecord | undefined) {
  const detail = nestedMessage(level);
  return detail && !detail.param ? detail.message : undefined;
}

function keyedErrors(value: unknown): ErrorRecord {
  const level = errorLevel(value);
  const errors = level?.errors;
  if (errors !== null && typeof errors === 'object') {
    return asRecord(errors) ?? {};
  }
  const detail = nestedMessage(level);
  return detail?.param ? { [detail.param]: [detail.message] } : {};
}

function isGenericError(errors: ErrorRecord) {
  return (
    typeof errors.message === 'string' &&
    Object.keys(errors).every((key) => key === 'code' || key === 'message')
  );
}

function apiMessage(body: unknown): string | undefined {
  const record = asRecord(body);
  if (!record) {
    return undefined;
  }
  const errors = keyedErrors(record);
  return (
    readable(record.message) ??
    messageWithoutField(errorLevel(record)) ??
    (isGenericError(errors) ? readable(errors.message) : undefined) ??
    readable(record.error) ??
    apiMessage(record.error)
  );
}

function reactStepMessage(body: unknown): string | undefined {
  const level = errorLevel(body);
  return readable(level?.message) ?? messageWithoutField(level);
}

export function stepErrorMessage(body: unknown): string {
  return reactStepMessage(body) ?? GENERIC_MESSAGE;
}

export function readableStepErrorMessage(body: unknown): string | undefined {
  return reactStepMessage(body) ?? apiMessage(errorEnvelope(body));
}

type ResponseLike = { readonly status: number };

export class RequestError<
  TResponse extends ResponseLike = ResponseLike,
> extends Error {
  readonly errors: ErrorRecord;

  constructor(
    readonly status: number | undefined,
    readonly body: unknown,
    message = apiMessage(body) ??
      `Request failed with status ${status ?? 'unknown'}`,
    readonly response?: TResponse,
  ) {
    super(message);
    this.name = 'RequestError';
    this.errors = keyedErrors(body);
  }
}

export async function unwrapOrThrow<
  T extends { error?: unknown; response?: ResponseLike },
>(request: Promise<T>): Promise<T> {
  const result = await request;
  if (result.error) {
    throw new RequestError(
      result.response?.status,
      result.error,
      undefined,
      result.response,
    );
  }
  return result;
}

function isEmptyRecord(value: unknown): boolean {
  const record = asRecord(value);
  return record !== undefined && Object.keys(record).length === 0;
}

function hasQueryData<T extends { data?: unknown }>(
  result: T,
): result is T & { data: NonNullable<T['data']> } {
  return (
    result.data != null && result.data !== '' && !isEmptyRecord(result.data)
  );
}

export async function unwrapQueryOrThrow<
  T extends { data?: unknown; error?: unknown; response?: ResponseLike },
>(
  request: Promise<T>,
  validate?: (data: NonNullable<T['data']>) => boolean,
): Promise<T & { data: NonNullable<T['data']> }> {
  const result = await request;
  const status = result.response?.status;
  if (
    result.error != null ||
    !hasQueryData(result) ||
    status === 204 ||
    (status !== undefined && (status < 200 || status >= 300)) ||
    (validate != null && !validate(result.data))
  ) {
    throw new RequestError(status, result.error, undefined, result.response);
  }
  return result;
}

export function readableErrorMessage(error: unknown): string | undefined {
  if (error instanceof RequestError) {
    return apiMessage(error.body);
  }
  return error instanceof Error ? readable(error.message) : apiMessage(error);
}

export function toFieldPath(field: string): string {
  return field
    .replace(/\[(["']?)([^\]"']+)\1\]/g, '.$2')
    .replace(/\//g, '.')
    .split('.')
    .filter(Boolean)
    .join('.');
}

// Unlike React's src/lib/mutations.ts, which flattens nested keys, core keeps full nested paths.
// React's nested field names will change when it adopts this.
export function extractFieldErrors(error: unknown): FieldError[] {
  const errors = keyedErrors(error);
  if (isGenericError(errors)) {
    return [];
  }
  const fields = new Map<string, string[]>();

  function add(path: string, messages: string[]) {
    if (messages.length) {
      const field = toFieldPath(path);
      fields.set(field, [...(fields.get(field) ?? []), ...messages]);
    }
  }

  function visit(value: unknown, path: string) {
    if (Array.isArray(value)) {
      add(
        path,
        value.map(readable).filter((message) => message !== undefined),
      );
      value.forEach((entry, index) => {
        if (entry !== null && typeof entry === 'object') {
          visit(entry, `${path}.${index}`);
        }
      });
      return;
    }
    const record = asRecord(value);
    if (!record) {
      const message = readable(value);
      add(path, message ? [message] : []);
    } else if (
      !Object.keys(record).every((key) => DESCRIPTOR_KEYS.includes(key))
    ) {
      Object.entries(record).forEach(([key, nested]) =>
        visit(nested, `${path}.${key}`),
      );
    }
  }

  Object.entries(errors).forEach(([key, value]) => visit(value, key));
  return Array.from(fields, ([field, messages]) => ({ field, messages }));
}

export function normalizeFieldErrors(
  fieldErrors: readonly FieldError[],
): NormalizedFieldError[] {
  return fieldErrors.map(({ field, messages }) => {
    const path = toFieldPath(field);
    return { field: path, messages, userFriendlyLabel: path };
  });
}

export function extractNormalizedFieldErrors(
  error: unknown,
): NormalizedFieldError[] {
  return extractFieldErrors(error).map((fieldError) => ({
    ...fieldError,
    userFriendlyLabel: fieldError.field,
  }));
}

export function formatSubmitErrorMessage(
  message: string | undefined,
  fieldErrors: readonly NormalizedFieldError[],
  isShownOnField: (fieldError: NormalizedFieldError) => boolean = () => false,
  fallback = GENERIC_MESSAGE,
): string {
  const entries = fieldErrors
    .filter((fieldError) => !isShownOnField(fieldError))
    .map(
      ({ userFriendlyLabel, messages }) =>
        `${userFriendlyLabel}: ${messages.join(', ')}`,
    );
  const text = [message, ...entries].filter(Boolean).join('; ');
  if (text) {
    return text;
  }
  return fieldErrors.length ? FIELDS_NEED_CORRECTION : fallback;
}

function readableSubmitMessage(error: unknown): string | undefined {
  if (error instanceof RequestError) {
    return readableStepErrorMessage(error.body);
  }
  return error instanceof Error
    ? readable(error.message)
    : readableStepErrorMessage(error);
}

export function toSubmitError(error: unknown, fallback?: string): SubmitError {
  const fieldErrors = extractNormalizedFieldErrors(error);
  return {
    message: formatSubmitErrorMessage(
      readableSubmitMessage(error),
      fieldErrors,
      undefined,
      fallback,
    ),
    fieldErrors,
  };
}

export function toStepError(error: unknown): StepError {
  const fieldErrors = extractNormalizedFieldErrors(error);
  const stepError =
    error instanceof RequestError
      ? new RequestError(
          error.status,
          error.body,
          readableStepErrorMessage(error.body) ?? GENERIC_MESSAGE,
          error.response,
        )
      : error instanceof Error
        ? error
        : new Error(readableStepErrorMessage(error) ?? GENERIC_MESSAGE);
  const body =
    error instanceof RequestError
      ? asRecord(error.body)
      : error instanceof Error
        ? undefined
        : asRecord(error);
  return {
    error: stepError,
    rawError: body ?? { message: stepError.message },
    fieldErrors,
  };
}
