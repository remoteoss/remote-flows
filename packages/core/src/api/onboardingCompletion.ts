import type { Client } from '../client/client';
import {
  getV1CompaniesCompanyIdEmploymentsEmploymentIdOnboardingReservesStatus,
  getV1EmploymentsEmploymentIdEmploymentAgreementPreview,
  postV1CurrencyConverterEffective,
  postV1CurrencyConverterRaw,
  postV1EmploymentsEmploymentIdInvite,
  postV1RiskReserve,
  postV2EmploymentsEmploymentIdJobTitleEligibilityCheck,
} from '../client/sdk.gen';
import type {
  ConvertCurrencyParams,
  CreateJobTitleEligibilityCheckParams,
  PostV1EmploymentsEmploymentIdInviteData,
} from '../client/types.gen';

export const employmentOnboardingReservesStatusOptions = (
  client: Client,
  companyId: string | undefined,
  employmentId: string | undefined,
) => ({
  queryKey: [
    'employment-onboarding-reserves-status',
    companyId,
    employmentId,
  ] as const,
  retry: false as const,
  queryFn: async () => {
    const response =
      await getV1CompaniesCompanyIdEmploymentsEmploymentIdOnboardingReservesStatus(
        {
          client,
          headers: { Authorization: `` },
          path: {
            company_id: companyId as string,
            employment_id: employmentId as string,
          },
        },
      );

    if (response.error || !response.data) {
      throw new Error('Failed to fetch employment onboarding reserves status');
    }

    return response;
  },
});

type OnboardingReservesStatusResponse = Awaited<
  ReturnType<
    ReturnType<typeof employmentOnboardingReservesStatusOptions>['queryFn']
  >
>;

export const selectEmploymentOnboardingReservesStatus = (
  response: OnboardingReservesStatusResponse,
) => response.data?.data?.status;

export const createReserveInvoiceMutation = (client: Client) => ({
  mutationFn: (payload: { employment_slug: string }) =>
    postV1RiskReserve({ client, body: payload }),
});

export const employmentInviteMutation = (client: Client) => ({
  mutationFn: (payload: PostV1EmploymentsEmploymentIdInviteData['path']) =>
    postV1EmploymentsEmploymentIdInvite({
      client,
      headers: { Authorization: `` },
      path: payload,
    }),
});

export const employmentAgreementPreviewOptions = (
  client: Client,
  employmentId: string | undefined,
) => ({
  queryKey: ['employment-agreement-preview', employmentId] as const,
  retry: false as const,
  queryFn: async () => {
    const response =
      await getV1EmploymentsEmploymentIdEmploymentAgreementPreview({
        client,
        path: { employment_id: employmentId as string },
      });

    if (response.error || !response.data) {
      throw new Error('Failed to fetch employment agreement preview');
    }

    return response;
  },
});

type EmploymentAgreementPreviewResponse = Awaited<
  ReturnType<ReturnType<typeof employmentAgreementPreviewOptions>['queryFn']>
>;

export const selectEmploymentAgreementPreview = (
  response: EmploymentAgreementPreviewResponse,
) => response.data?.data.employment_agreement;

export const convertCurrencyMutation = (
  client: Client,
  type: 'spread' | 'no_spread' = 'spread',
) => ({
  mutationFn: (payload: ConvertCurrencyParams) => {
    const apiFn =
      type === 'no_spread'
        ? postV1CurrencyConverterRaw
        : postV1CurrencyConverterEffective;
    return apiFn({ client, body: payload });
  },
});

export const jobTitleEligibilityCheckOptions = (
  client: Client,
  employmentId: string,
  params: CreateJobTitleEligibilityCheckParams,
) => ({
  queryKey: ['job-title-eligibility-check', employmentId, params] as const,
  retry: false as const,
  staleTime: Infinity,
  queryFn: ({ signal }: { signal: AbortSignal }) =>
    postV2EmploymentsEmploymentIdJobTitleEligibilityCheck({
      client,
      headers: { Authorization: `` },
      body: params,
      path: { employment_id: employmentId },
      signal,
    }),
});

type JobTitleEligibilityCheckResponse = Awaited<
  ReturnType<ReturnType<typeof jobTitleEligibilityCheckOptions>['queryFn']>
>;

export const selectJobTitleEligibilityCheck = (
  response: JobTitleEligibilityCheckResponse & {
    data: NonNullable<JobTitleEligibilityCheckResponse['data']>;
  },
) => response.data.data.job_title_eligibility_check;
