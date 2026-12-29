import { RequestError } from '@remoteoss/remote-flows-core';
import { $TSFixMe, NestedMeta } from '@/src/types/remoteFlows';
import { UseMutationResult } from '@tanstack/react-query';

type MutationData<T> =
  T extends UseMutationResult<infer R, $TSFixMe, $TSFixMe, $TSFixMe>
    ? R
    : never;
type MutationVariables<T> =
  T extends UseMutationResult<$TSFixMe, $TSFixMe, infer V, $TSFixMe>
    ? V
    : never;
type MutationError<T> =
  T extends UseMutationResult<$TSFixMe, infer E, $TSFixMe, $TSFixMe>
    ? E
    : never;

/**
 * Unwraps the .data property from the response type
 * This matches the runtime behavior of mutateAsyncOrThrow which resolves with response.data
 */
type UnwrapData<T> = T extends { data: infer D } ? D : T;

export interface SuccessResponse<D> {
  data: D;
  error: null;
}

export interface FieldError {
  field: string;
  messages: string[];
}

/**
 * Standard structure for mutation errors thrown by mutateAsyncOrThrow
 */
export interface MutationErrorStructure {
  error: Error;
  rawError: Record<string, unknown>;
  normalizedErrors: Record<string, unknown>;
  fieldErrors: FieldError[];
  response?: Response;
}

/**
 * Type guard to check if an error is a MutationErrorStructure
 * @param error - The error to check
 * @returns true if the error is a MutationErrorStructure
 */
export function isMutationError(
  error: unknown,
): error is MutationErrorStructure {
  return (
    typeof error === 'object' &&
    error !== null &&
    'error' in error &&
    'rawError' in error &&
    'normalizedErrors' in error &&
    'fieldErrors' in error &&
    Array.isArray((error as MutationErrorStructure).fieldErrors)
  );
}

export interface ErrorResponse<E> {
  data: null;
  error: E;
  rawError: Record<string, unknown>;
  fieldErrors: FieldError[];
}

type PromiseResult<D, E> = SuccessResponse<D> | ErrorResponse<E>;

const GENERIC_ERROR_MESSAGE = 'Something went wrong. Please try again later.';

function readNestedMessage(
  errorData: $TSFixMe,
): { message: string; param?: string } | undefined {
  const nested = errorData?.message;
  if (
    nested === null ||
    typeof nested !== 'object' ||
    typeof nested.message !== 'string' ||
    !nested.message
  ) {
    return undefined;
  }
  return {
    message: nested.message,
    param:
      typeof nested.param === 'string' && nested.param
        ? nested.param
        : undefined,
  };
}

function readErrorMessage(errorData: $TSFixMe): string {
  if (typeof errorData?.message === 'string') {
    return errorData.message;
  }
  const nested = readNestedMessage(errorData);
  return nested && !nested.param ? nested.message : GENERIC_ERROR_MESSAGE;
}

/**
 * Extracts field errors from error response into a structured format
 * @param error - The error response object
 * @returns Array of field errors with field name and messages
 */
export function extractFieldErrors(error: $TSFixMe): FieldError[] {
  const errors = error?.error || error;
  if (!errors || !errors.errors || typeof errors.errors !== 'object') {
    const detail = readNestedMessage(errors);
    return detail?.param
      ? [{ field: detail.param, messages: [detail.message] }]
      : [];
  }

  const fieldErrors: FieldError[] = [];

  Object.entries(errors.errors).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      // The backend's normalize_errors wraps non-list values in an array, so a
      // field error can arrive as an array of structured objects (e.g. the
      // REMOTE_AI validation error: [{ error, source, skippable }]). Those are
      // surfaced to the user through the field's statement/skip flow, not as a
      // plain inline message, so we skip object entries here to avoid rendering
      // "[object Object]". Only primitive messages are kept.
      const messages = value
        .filter((msg: $TSFixMe) => msg === null || typeof msg !== 'object')
        .map((msg: $TSFixMe) => String(msg));
      if (messages.length > 0) {
        fieldErrors.push({ field: key, messages });
      }
      return;
    }
    if (value && typeof value === 'object') {
      Object.entries(value).forEach(([nestedKey, nestedValue]) => {
        if (Array.isArray(nestedValue)) {
          fieldErrors.push({
            field: nestedKey,
            messages: nestedValue.map((msg: $TSFixMe) => String(msg)),
          });
        }
      });
    }
  });
  return fieldErrors;
}

function buildMutationError(
  rawError: $TSFixMe,
  response?: Response,
): MutationErrorStructure {
  const fieldErrors = extractFieldErrors(rawError);
  const errorData = rawError?.error || rawError;
  const normalizedErrors =
    (errorData && typeof errorData === 'object' && 'errors' in errorData
      ? errorData.errors
      : undefined) || {};
  return {
    error: new Error(readErrorMessage(errorData)),
    rawError,
    normalizedErrors,
    fieldErrors,
    response,
  };
}

/**
 * Converts a mutation to a promise-based API.
 * @param mutation
 * @returns
 */
export function mutationToPromise<
  T extends UseMutationResult<$TSFixMe, $TSFixMe, $TSFixMe, $TSFixMe>,
>(mutation: T, options?: { settleAfterReset?: boolean }) {
  type Data = MutationData<T>;
  type Variables = MutationVariables<T>;
  type Error = MutationError<T>;

  return {
    mutateAsyncOrThrow: (values: Variables): Promise<UnwrapData<Data>> => {
      return new Promise((resolve, reject) => {
        const callbacks = {
          onSuccess: (response) => {
            if (
              'data' in response &&
              response.data !== null &&
              !response.error
            ) {
              resolve(response.data as UnwrapData<Data>);
            } else {
              reject(buildMutationError(response.error, response.response));
            }
          },
          onError: (error) => {
            if (error instanceof RequestError) {
              reject(
                buildMutationError(
                  error.body,
                  error.response as Response | undefined,
                ),
              );
              return;
            }
            const fieldErrors = extractFieldErrors(error);
            const errorData = error.error || error;
            reject({
              error: error as Error,
              rawError: error,
              normalizedErrors: errorData.errors || {},
              fieldErrors,
              response: error?.response,
            } as MutationErrorStructure);
          },
        } satisfies NonNullable<Parameters<typeof mutation.mutate>[1]>;

        if (options?.settleAfterReset) {
          void mutation
            .mutateAsync(values)
            .then(callbacks.onSuccess, callbacks.onError);
        } else {
          mutation.mutate(values, callbacks);
        }
      });
    },
    /**
     * @deprecated Use mutateAsyncOrThrow instead, this method will be removed as the the one below handles errors better
     */
    mutateAsync: (values: Variables): Promise<PromiseResult<Data, Error>> => {
      return new Promise((resolve, reject) => {
        mutation.mutate(values, {
          onSuccess: (response) => {
            if (response.data) {
              resolve({
                data: response.data as Data,
                error: null,
              });
            } else {
              const fieldErrors = extractFieldErrors(response.error);
              // Unwrap the error if it is an object with an error property
              const errorData = response.error.error || response.error;
              const errorMessage = readErrorMessage(errorData);
              resolve({
                data: null,
                error: new Error(errorMessage) as unknown as Error,
                rawError: response.error,
                fieldErrors,
              });
            }
          },
          onError: (error) => {
            const fieldErrors = extractFieldErrors(error);
            reject({
              data: null,
              error: error as Error,
              rawError: error,
              fieldErrors,
            });
          },
        });
      });
    },
  };
}

/**
 * Enhanced FieldError interface with user-friendly labels
 */
export interface NormalizedFieldError extends FieldError {
  userFriendlyLabel: string;
}

/**
 * Utility function to normalize field errors using field metadata
 * @param fieldErrors - Array of field errors from API response
 * @param meta - Field metadata containing field names and labels
 * @returns Normalized field errors with user-friendly labels
 */
export function normalizeFieldErrors(
  fieldErrors: FieldError[],
  meta?: NestedMeta,
): NormalizedFieldError[] {
  if (!fieldErrors || fieldErrors.length === 0) {
    return [];
  }

  return fieldErrors.map((fieldError) => {
    let fieldMeta = meta?.[fieldError.field];
    let userFriendlyLabel: string = fieldError.field;

    // If not found directly, try nested path (e.g., "service_duration/expiration_date")
    if (!fieldMeta && meta && fieldError.field.includes('/')) {
      const pathParts = fieldError.field.split('/');
      let current: $TSFixMe = meta;

      for (const part of pathParts) {
        if (current && typeof current === 'object') {
          current = current[part];
        } else {
          current = undefined;
          break;
        }
      }

      fieldMeta = current;
    }

    if (typeof fieldMeta?.label === 'string') {
      userFriendlyLabel = fieldMeta.label;
    }

    return {
      ...fieldError,
      userFriendlyLabel,
      // Keep the original field name for form integration
      field: fieldError.field,
      messages: fieldError.messages,
    };
  });
}
