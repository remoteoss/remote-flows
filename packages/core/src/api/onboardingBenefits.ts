import type { Client } from '../client/client';
import {
  getV1EmploymentsEmploymentIdBenefitOffers,
  getV1EmploymentsEmploymentIdBenefitOffersSchema,
  putV1EmploymentsEmploymentIdBenefitOffers,
} from '../client/sdk.gen';
import type { UnifiedEmploymentUpsertBenefitOffersRequest } from '../client/types.gen';

export const benefitOffersOptions = (
  client: Client,
  employmentId: string | undefined,
) => ({
  queryKey: ['benefit-offers', employmentId] as const,
  retry: false as const,
  queryFn: async () => {
    const response = await getV1EmploymentsEmploymentIdBenefitOffers({
      client,
      path: { employment_id: employmentId as string },
    });

    if (response.error || !response.data) {
      throw new Error('Failed to fetch benefit offers data');
    }

    return response;
  },
});

type BenefitOffersResponse = Awaited<
  ReturnType<ReturnType<typeof benefitOffersOptions>['queryFn']>
>;

export const selectBenefitOffers = (response: BenefitOffersResponse) =>
  response.data?.data?.reduce(
    (acc, item) => ({
      ...acc,
      [item.benefit_group.slug]: {
        value: item.benefit_tier?.slug ?? 'no',
        ...(item.benefit_group?.filter?.slug
          ? { filter: item.benefit_group?.filter?.slug }
          : {}),
      },
    }),
    {} as Record<string, { value: string }>,
  );

export const benefitOffersSchemaOptions = (
  client: Client,
  employmentId: string,
  jsonSchemaVersion: number | 'latest',
) => ({
  queryKey: ['benefit-offers-schema', employmentId] as const,
  retry: false as const,
  queryFn: async () => {
    const response = await getV1EmploymentsEmploymentIdBenefitOffersSchema({
      client,
      path: { employment_id: employmentId },
      query: { json_schema_version: jsonSchemaVersion },
    });

    if (response.error || !response.data) {
      throw new Error('Failed to fetch benefit offers schema');
    }

    return response;
  },
});

type BenefitOffersSchemaResponse = Awaited<
  ReturnType<ReturnType<typeof benefitOffersSchemaOptions>['queryFn']>
>;

export const selectBenefitOffersSchema = (
  response: BenefitOffersSchemaResponse,
) => response.data?.data?.schema || {};

export const updateBenefitsOffersMutation = (
  client: Client,
  getJsonSchemaVersion: () => number | 'latest',
) => ({
  mutationFn: ({
    employmentId,
    ...payload
  }: UnifiedEmploymentUpsertBenefitOffersRequest & { employmentId: string }) =>
    putV1EmploymentsEmploymentIdBenefitOffers({
      client,
      body: payload,
      path: { employment_id: employmentId },
      query: { json_schema_version: getJsonSchemaVersion() },
    }),
});
