import type { Client } from '../client/client';
import {
  getV1CompaniesCompanyId,
  getV1CountriesCountryCodeForm,
  patchV1EmploymentsEmploymentId2,
  postV1Employments,
  postV1EmploymentsEmploymentIdContractEligibility,
} from '../client/sdk.gen';
import type {
  CreateContractEligibilityParams,
  EmploymentCreateParams,
  EmploymentFullParams,
} from '../client/types.gen';
import {
  withJobTitleEligibilityRiskAcknowledgement,
  withoutProhibitedTaxServicingCountries,
} from '../domains/onboarding/schemaTransforms';

export const companyOptions = (client: Client, companyId: string) => ({
  queryKey: ['company', companyId] as const,
  retry: false as const,
  queryFn: async () => {
    const response = await getV1CompaniesCompanyId({
      client,
      headers: { Authorization: `` },
      path: { company_id: companyId },
    });

    if (response.error || !response.data) {
      throw new Error('Failed to fetch employment data');
    }

    return response;
  },
});

type CompanyResponse = Awaited<
  ReturnType<ReturnType<typeof companyOptions>['queryFn']>
>;

export const selectCompany = (response: CompanyResponse) =>
  response.data.data.company;

export const onboardingBasicInformationSchemaOptions = (
  client: Client,
  countryCode: string,
  jsonSchemaVersion?: number | 'latest',
) => ({
  queryKey: [
    'onboarding-basic-information-schema',
    countryCode,
    jsonSchemaVersion,
  ] as const,
  retry: false as const,
  queryFn: async () => {
    const response = await getV1CountriesCountryCodeForm({
      client,
      headers: { Authorization: `` },
      path: {
        country_code: countryCode,
        form: 'employment_basic_information',
      },
      query: {
        skip_benefits: true,
        ...(jsonSchemaVersion && { json_schema_version: jsonSchemaVersion }),
      },
    });

    if (response.error || !response.data) {
      throw new Error('Failed to fetch onboarding schema');
    }

    return response;
  },
});

export const onboardingContractDetailsSchemaOptions = (
  client: Client,
  countryCode: string,
  jsonSchemaVersion?: number | 'latest',
  query: Record<string, unknown> = {},
) => ({
  queryKey: [
    'onboarding-contract-details-schema',
    countryCode,
    jsonSchemaVersion,
    query,
  ] as const,
  retry: false as const,
  queryFn: async () => {
    const response = await getV1CountriesCountryCodeForm({
      client,
      headers: { Authorization: `` },
      path: { country_code: countryCode, form: 'contract_details' },
      query: {
        skip_benefits: true,
        ...query,
        ...(jsonSchemaVersion && { json_schema_version: jsonSchemaVersion }),
      },
    });

    if (response.error || !response.data) {
      throw new Error('Failed to fetch onboarding schema');
    }

    return response;
  },
});

type OnboardingSchemaResponse = Awaited<
  ReturnType<
    ReturnType<typeof onboardingBasicInformationSchemaOptions>['queryFn']
  >
>;

const selectOnboardingSchema = (response: OnboardingSchemaResponse) =>
  response.data?.data;

export const selectBasicInformationSchema = (
  response: OnboardingSchemaResponse,
) => {
  const schema = selectOnboardingSchema(response);
  return schema && withoutProhibitedTaxServicingCountries(schema);
};

export const selectContractDetailsSchema = (
  response: OnboardingSchemaResponse,
) => {
  const schema = selectOnboardingSchema(response);
  return schema && withJobTitleEligibilityRiskAcknowledgement(schema);
};

export const createEmploymentMutation = (
  client: Client,
  jsonSchemaVersion: number | 'latest',
) => ({
  mutationFn: (payload: EmploymentCreateParams) =>
    postV1Employments({
      client,
      headers: { Authorization: `` },
      body: payload,
      query: { json_schema_version: jsonSchemaVersion },
    }),
});

export const updateEmploymentMutation = (
  client: Client,
  basicInformationSchemaVersion: number | 'latest',
  contractDetailsSchemaVersion: number | 'latest',
) => ({
  mutationFn: ({
    employmentId,
    ...payload
  }: EmploymentFullParams & { employmentId: string }) =>
    patchV1EmploymentsEmploymentId2({
      client,
      headers: { Authorization: `` },
      body: payload,
      path: { employment_id: employmentId },
      query: {
        skip_benefits: true,
        employment_basic_information_json_schema_version:
          basicInformationSchemaVersion,
        contract_details_json_schema_version: contractDetailsSchemaVersion,
      },
    }),
});

export const upsertContractEligibilityMutation = (client: Client) => ({
  mutationFn: ({
    employmentId,
    ...payload
  }: { employmentId: string } & CreateContractEligibilityParams) =>
    postV1EmploymentsEmploymentIdContractEligibility({
      client,
      path: { employment_id: employmentId },
      body: payload,
    }),
});
