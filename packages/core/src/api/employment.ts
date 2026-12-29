import { getV1EmploymentsEmploymentId } from '../client/sdk.gen';
import type { Client } from '../client/client';
import { unwrapQueryOrThrow } from '../errors';
import type { $TSFixMe } from '../types';

export const employmentOptions = (
  client: Client,
  employmentId: string,
  queryParams?: $TSFixMe,
) => ({
  queryKey: ['employment', employmentId] as const,
  retry: false as const,
  queryFn: () =>
    getV1EmploymentsEmploymentId({
      client,
      headers: {
        Authorization: ``,
      },
      path: { employment_id: employmentId },
      query: queryParams,
    }),
});

/**
 * Temporary throwing counterpart to {@link employmentOptions}: React callers
 * still expect `employmentOptions` to resolve with `{ error }` on HTTP
 * failures, whereas Angular callers need TanStack Query errors to reject with a
 * {@link RequestError}. Remove once React migrates `employmentOptions`.
 */
export const strictEmploymentOptions = (
  ...args: Parameters<typeof employmentOptions>
) => {
  const options = employmentOptions(...args);
  return {
    ...options,
    queryFn: () =>
      unwrapQueryOrThrow(
        options.queryFn(),
        (body) =>
          body.data?.employment != null &&
          typeof body.data.employment === 'object',
      ),
  };
};

type EmploymentResponse = Awaited<
  ReturnType<ReturnType<typeof employmentOptions>['queryFn']>
>;

export const selectEmployment = (response: EmploymentResponse) =>
  response.data?.data?.employment;

export const isContractorOfRecord = (
  employment: ReturnType<typeof selectEmployment>,
) => employment?.contractor_type === 'cor';
