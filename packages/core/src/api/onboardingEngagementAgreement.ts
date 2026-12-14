import type { Client } from '../client/client';
import {
  getV1CountriesCountryCodeForm,
  getV2EmploymentsEmploymentIdEngagementAgreementDetails,
  postV2EmploymentsEmploymentIdEngagementAgreementDetails,
} from '../client/sdk.gen';
import type { EmploymentEngagementAgreementDetailsParams } from '../client/types.gen';

export class EngagementAgreementDetailsError extends Error {
  status?: number;

  constructor(status?: number) {
    super('Failed to fetch engagement agreement details');
    this.status = status;
  }
}

export const employmentEngagementAgreementDetailsOptions = (
  client: Client,
  employmentId: string | undefined,
) => ({
  queryKey: ['employment-engagement-agreement-details', employmentId] as const,
  retry: false as const,
  queryFn: async () => {
    const response =
      await getV2EmploymentsEmploymentIdEngagementAgreementDetails({
        client,
        headers: { Authorization: `` },
        path: { employment_id: employmentId as string },
      });

    if (response.error || !response.data) {
      throw new EngagementAgreementDetailsError(response.response?.status);
    }

    return response;
  },
});

type EmploymentEngagementAgreementDetailsResponse = Awaited<
  ReturnType<
    ReturnType<typeof employmentEngagementAgreementDetailsOptions>['queryFn']
  >
>;

export const selectEmploymentEngagementAgreementDetails = (
  response: EmploymentEngagementAgreementDetailsResponse,
) => response.data?.data?.details;

export const engagementAgreementDetailsOptions = (
  client: Client,
  countryCode: string,
  params?: {
    jsonSchemaVersion?: number | 'latest';
    employmentId?: string;
  },
) => ({
  queryKey: [
    'engagement-agreement-details',
    countryCode,
    params?.jsonSchemaVersion,
    params?.employmentId,
  ] as const,
  retry: false as const,
  queryFn: async () => {
    const response = await getV1CountriesCountryCodeForm({
      client,
      headers: { Authorization: `` },
      path: { country_code: countryCode, form: 'engagement_agreement_details' },
      query: {
        ...(params?.jsonSchemaVersion && {
          json_schema_version: params.jsonSchemaVersion,
        }),
        ...(params?.employmentId && { employment_id: params.employmentId }),
      },
    });

    if (response.error || !response.data) {
      throw new EngagementAgreementDetailsError(response.response?.status);
    }

    return response;
  },
});

type EngagementAgreementDetailsSchemaResponse = Awaited<
  ReturnType<ReturnType<typeof engagementAgreementDetailsOptions>['queryFn']>
>;

export const selectEngagementAgreementDetailsSchema = (
  response: EngagementAgreementDetailsSchemaResponse,
) => response.data?.data || {};

export const updateEmploymentEngagementAgreementDetailsMutation = (
  client: Client,
) => ({
  mutationFn: ({
    employmentId,
    ...payload
  }: EmploymentEngagementAgreementDetailsParams & { employmentId: string }) =>
    postV2EmploymentsEmploymentIdEngagementAgreementDetails({
      client,
      headers: { Authorization: `` },
      body: payload,
      path: { employment_id: employmentId },
    }),
});
