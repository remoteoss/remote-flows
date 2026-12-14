import {
  queryOptions,
  useMutation,
  useQuery,
  UseQueryResult,
} from '@tanstack/react-query';
import { FieldValues } from 'react-hook-form';
import {
  companyOptions,
  createEmploymentMutation,
  onboardingBasicInformationSchemaOptions,
  onboardingContractDetailsSchemaOptions,
  selectCompany,
  selectOnboardingSchema,
  updateEmploymentMutation,
  upsertContractEligibilityMutation,
} from '@remoteoss/remote-flows-core';
import { Client } from '@/src/client/client';
import { EorHiringModel } from '@/src/client/types.gen';
import {
  ConvertCurrencyParams,
  EmploymentEngagementAgreementDetailsParams,
  getV1CompaniesCompanyIdEmploymentsEmploymentIdOnboardingReservesStatus,
  getV1CountriesCountryCodeForm,
  getV1EmploymentsEmploymentIdBenefitOffers,
  getV1EmploymentsEmploymentIdBenefitOffersSchema,
  getV1EmploymentsEmploymentIdEmploymentAgreementPreview,
  getV2EmploymentsEmploymentIdEngagementAgreementDetails,
  postV1CurrencyConverterEffective,
  postV1CurrencyConverterRaw,
  postV2EmploymentsEmploymentIdEngagementAgreementDetails,
  postV1EmploymentsEmploymentIdInvite,
  PostV1EmploymentsEmploymentIdInviteData,
  postV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirementsRequirementSlugDocuments,
  postV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirementsRequirementSlugAcknowledge,
  deleteV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirementsRequirementSlugAcknowledge,
  postV1OnboardingEmploymentsEmploymentIdPreOnboardingDocumentsIdSign,
  postV1RiskReserve,
  putV1EmploymentsEmploymentIdBenefitOffers,
  UnifiedEmploymentUpsertBenefitOffersRequest,
  getV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirements,
  getV1OnboardingEmploymentsEmploymentIdPreOnboardingDocumentsId,
  PostV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirementsRequirementSlugDocumentsData,
  CreateJobTitleEligibilityCheckParams,
  postV2EmploymentsEmploymentIdJobTitleEligibilityCheck,
} from '@/src/client';

import { useClient } from '@/src/context';
import {
  buildSelectCountryJsfModify,
  selectCountryStepSchema,
} from '@/src/common/selectCountryStep';
import {
  OnboardingFlowProps,
  OnboardingJsfModify,
} from '@/src/flows/Onboarding/types';
import {
  JSONSchemaFormResultWithFieldsets,
  JSONSchemaFormType,
  FlowOptions,
} from '@/src/flows/types';
import {
  CONTRACT_DETAILS_STRATEGY,
  getContractDetailsSchemaVersion,
  getBasicInformationSchemaVersion,
  getBenefitOffersSchemaVersion,
  withJobTitleEligibilityRiskAcknowledgement,
  withoutProhibitedTaxServicingCountries,
} from '@/src/flows/Onboarding/utils';
// oxlint-disable-next-line no-restricted-imports -- TODO: move onto useHeadlessForm, see docs/USE_HEADLESS_FORM_ROLLOUT.md
import { createHeadlessForm } from '@/src/common/createHeadlessForm';
import { HeadlessForm, useHeadlessForm } from '@/src/common/useHeadlessForm';
import { countriesOptions } from '@/src/common/api/countries';
import { useMemo } from 'react';
import { $TSFixMe } from '@/scripts/types';
import {
  extractFieldErrors,
  MutationErrorStructure,
} from '@/src/lib/mutations';
import { withClient } from '@/src/lib/withClient';

const useCompanyOptions = withClient(companyOptions);
const useBasicInformationSchemaOptions = withClient(
  onboardingBasicInformationSchemaOptions,
);
const useContractDetailsSchemaOptions = withClient(
  onboardingContractDetailsSchemaOptions,
);
const useCreateEmploymentOptions = withClient(createEmploymentMutation);
const useUpdateEmploymentOptions = withClient(updateEmploymentMutation);
const useUpsertContractEligibilityOptions = withClient(
  upsertContractEligibilityMutation,
);

const selectBasicInformationSchema = (
  response: Parameters<typeof selectOnboardingSchema>[0],
) => {
  const schema = selectOnboardingSchema(response);
  return schema && withoutProhibitedTaxServicingCountries(schema);
};

const selectContractDetailsSchema = (
  response: Parameters<typeof selectOnboardingSchema>[0],
) => {
  const schema = selectOnboardingSchema(response);
  return schema && withJobTitleEligibilityRiskAcknowledgement(schema);
};

export const useCompany = (companyId: string) => {
  return useQuery({
    ...useCompanyOptions(companyId),
    enabled: !!companyId,
    select: selectCompany,
  });
};

export const useBenefitOffers = (employmentId: string | undefined) => {
  const { client } = useClient();
  return useQuery({
    queryKey: ['benefit-offers', employmentId],
    retry: false,
    enabled: !!employmentId,
    queryFn: async () => {
      return getV1EmploymentsEmploymentIdBenefitOffers({
        client: client as Client,
        path: {
          employment_id: employmentId as string,
        },
      }).then((response) => {
        // If response status is 404 or other error, throw an error to trigger isError
        if (response.error || !response.data) {
          throw new Error('Failed to fetch benefit offers data');
        }

        return response;
      });
    },
    select: ({ data }) =>
      data?.data?.reduce(
        (acc, item) => {
          return {
            ...acc,
            [item.benefit_group.slug]: {
              value: item.benefit_tier?.slug ?? 'no',
              ...(item.benefit_group?.filter?.slug
                ? { filter: item.benefit_group?.filter?.slug }
                : {}),
            },
          };
        },
        {} as Record<string, { value: string }>,
      ),
  });
};

export const useEmploymentEngagementAgreementDetails = (
  employmentId: string | undefined,
  queryOptions?: { enabled?: boolean },
) => {
  const { client } = useClient();
  return useQuery({
    queryKey: ['employment-engagement-agreement-details', employmentId],
    retry: false,
    enabled: queryOptions?.enabled ?? !!employmentId,
    queryFn: async () => {
      return getV2EmploymentsEmploymentIdEngagementAgreementDetails({
        client: client as Client,
        headers: {
          Authorization: ``,
        },
        path: {
          employment_id: employmentId as string,
        },
      }).then((response) => {
        if (response.error || !response.data) {
          throw new EngagementAgreementDetailsError(response.response?.status);
        }
        return response;
      });
    },
    select: ({ data }) => data?.data?.details,
  });
};

/**
 * Use this hook to invite an employee to the onboarding flow
 * @returns
 */
export const useEmploymentInvite = () => {
  const { client } = useClient();

  return useMutation({
    mutationFn: (payload: PostV1EmploymentsEmploymentIdInviteData['path']) => {
      return postV1EmploymentsEmploymentIdInvite({
        client: client as Client,
        headers: {
          Authorization: ``,
        },
        path: payload,
      });
    },
  });
};

export const useCreateReserveInvoice = () => {
  const { client } = useClient();
  return useMutation({
    mutationFn: (payload: { employment_slug: string }) => {
      return postV1RiskReserve({
        client: client as Client,
        body: payload,
      });
    },
  });
};

/**
 * Use this hook to get the JSON schema form for the onboarding flow
 * @param param0
 * @returns
 */
export const useJSONSchemaForm = ({
  countryCode,
  form,
  fieldValues,
  options,
  query = {},
  jsonSchemaVersion,
}: {
  countryCode: string;
  form: JSONSchemaFormType;
  fieldValues: FieldValues;
  options?: FlowOptions & { queryOptions?: { enabled?: boolean } };
  query?: Record<string, unknown>;
  jsonSchemaVersion?: number | 'latest';
}): UseQueryResult<JSONSchemaFormResultWithFieldsets> => {
  const { client } = useClient();
  const jsonSchemaQueryParam = jsonSchemaVersion
    ? {
        json_schema_version: jsonSchemaVersion,
      }
    : {};
  return useQuery({
    queryKey: [
      'onboarding-json-schema-form',
      countryCode,
      form,
      jsonSchemaVersion,
    ],
    retry: false,
    queryFn: async () => {
      const response = await getV1CountriesCountryCodeForm({
        client: client as Client,
        headers: {
          Authorization: ``,
        },
        path: {
          country_code: countryCode,
          form: form,
        },
        query: {
          skip_benefits: true,
          ...query,
          ...jsonSchemaQueryParam,
        },
      });

      // If response status is 404 or other error, throw an error to trigger isError
      if (response.error || !response.data) {
        throw new Error('Failed to fetch onboarding schema');
      }

      return response;
    },
    enabled: options?.queryOptions?.enabled,
    select: ({ data }) => {
      const jsfSchema = data?.data || {};
      return createHeadlessForm(jsfSchema, fieldValues, options);
    },
  });
};

export const useContractDetailsSchema = ({
  countryCode,
  initialValues,
  options,
  query = {},
  jsonSchemaVersion,
}: {
  countryCode: string;
  initialValues?: FieldValues;
  options?: FlowOptions & { queryOptions?: { enabled?: boolean } };
  query?: Record<string, unknown>;
  jsonSchemaVersion?: number | 'latest';
}): Omit<HeadlessForm, 'form' | 'onValuesChange'> & {
  data: JSONSchemaFormResultWithFieldsets | null;
  isLoading: boolean;
} => {
  const { data: schema, isLoading } = useQuery({
    ...useContractDetailsSchemaOptions(countryCode, jsonSchemaVersion, query),
    enabled: options?.queryOptions?.enabled,
    select: selectContractDetailsSchema,
  });

  const { form, handleValidation, parseFormValues } = useHeadlessForm({
    schema,
    initialValues,
    options: { jsfModify: options?.jsfModify },
    strategy: CONTRACT_DETAILS_STRATEGY,
  });

  return { data: form, isLoading, handleValidation, parseFormValues };
};

export const useBasicInformationSchema = ({
  countryCode,
  initialValues,
  options,
  jsonSchemaVersion,
}: {
  countryCode: string;
  initialValues?: FieldValues;
  options?: FlowOptions & { queryOptions?: { enabled?: boolean } };
  jsonSchemaVersion?: number | 'latest';
}): Omit<HeadlessForm, 'form'> & {
  data: JSONSchemaFormResultWithFieldsets | null;
  isLoading: boolean;
} => {
  const { data: schema, isLoading } = useQuery({
    ...useBasicInformationSchemaOptions(countryCode, jsonSchemaVersion),
    enabled: options?.queryOptions?.enabled,
    select: selectBasicInformationSchema,
  });

  const { form, handleValidation, onValuesChange, parseFormValues } =
    useHeadlessForm({
      schema,
      initialValues,
      options: { jsfModify: options?.jsfModify },
      strategy: 'buildOnce',
    });

  return {
    data: form,
    isLoading,
    handleValidation,
    onValuesChange,
    parseFormValues,
  };
};

export const useBenefitOffersSchema = (
  employmentId: string,
  initialValues: FieldValues | undefined,
  options: OnboardingFlowProps['options'],
): Omit<HeadlessForm, 'form'> & {
  data: JSONSchemaFormResultWithFieldsets | null;
  isLoading: boolean;
} => {
  const { client } = useClient();
  const jsonSchemaQueryParam = {
    json_schema_version: getBenefitOffersSchemaVersion(options),
  };

  const { data: schema, isLoading } = useQuery({
    queryKey: ['benefit-offers-schema', employmentId],
    retry: false,
    enabled: !!employmentId,
    queryFn: async () => {
      const response = await getV1EmploymentsEmploymentIdBenefitOffersSchema({
        client: client as Client,
        path: {
          employment_id: employmentId,
        },
        query: jsonSchemaQueryParam,
      });

      // If response status is 404 or other error, throw an error to trigger isError
      if (response.error || !response.data) {
        throw new Error('Failed to fetch benefit offers schema');
      }

      return response;
    },
    select: ({ data }) => data?.data?.schema || {},
  });

  const { form, handleValidation, onValuesChange, parseFormValues } =
    useHeadlessForm({
      schema,
      initialValues,
      options: { jsfModify: options?.jsfModify?.benefits },
      strategy: 'buildOnce',
    });

  return {
    data: form,
    isLoading,
    handleValidation,
    onValuesChange,
    parseFormValues,
  };
};

/**
 * Use this hook to create an employment
 * @returns
 */
export const useCreateEmployment = (
  options?: OnboardingFlowProps['options'],
) => {
  return useMutation(
    useCreateEmploymentOptions(getBasicInformationSchemaVersion(options)),
  );
};

export const useUpdateEmployment = (
  countryCode: string,
  options?: OnboardingFlowProps['options'],
  hiringModel?: EorHiringModel | null,
) => {
  return useMutation(
    useUpdateEmploymentOptions(
      getBasicInformationSchemaVersion(options),
      getContractDetailsSchemaVersion(options, countryCode, hiringModel) || 1,
    ),
  );
};

export const useUpdateEmploymentEngagementAgreementDetails = () => {
  const { client } = useClient();

  return useMutation({
    mutationFn: ({
      employmentId,
      ...payload
    }: EmploymentEngagementAgreementDetailsParams & {
      employmentId: string;
    }) => {
      return postV2EmploymentsEmploymentIdEngagementAgreementDetails({
        client: client as Client,
        headers: {
          Authorization: ``,
        },
        body: payload,
        path: {
          employment_id: employmentId,
        },
      });
    },
  });
};

export const useUpdateBenefitsOffers = (
  options?: OnboardingFlowProps['options'],
) => {
  const { client } = useClient();
  return useMutation({
    mutationFn: ({
      employmentId,
      ...payload
    }: UnifiedEmploymentUpsertBenefitOffersRequest & {
      employmentId: string;
    }) => {
      const jsonSchemaQueryParam = {
        json_schema_version: getBenefitOffersSchemaVersion(options),
      };

      return putV1EmploymentsEmploymentIdBenefitOffers({
        client: client as Client,
        body: payload,
        path: {
          employment_id: employmentId,
        },
        query: jsonSchemaQueryParam,
      });
    },
  });
};

export const useCountriesSchemaField = (
  options?: Omit<FlowOptions, 'jsonSchemaVersion'> & {
    queryOptions?: { enabled?: boolean };
  },
) => {
  const { client } = useClient();
  const { data: countries, isLoading } = useQuery({
    ...countriesOptions(client as Client, 'onboarding-countries'),
    select: (response) => {
      return (
        response.data?.data
          ?.filter((country) => country.eor_onboarding)
          .map((country) => {
            return {
              label: country.name,
              value: country.code,
              employment_agreement_preview_available:
                country.employment_agreement_preview_available,
            };
          }) || []
      );
    },
    enabled: options?.queryOptions?.enabled,
  });

  const selectCountryForm = useMemo(
    () =>
      createHeadlessForm(
        selectCountryStepSchema.data.schema,
        {},
        {
          jsfModify: buildSelectCountryJsfModify(countries, options?.jsfModify),
        },
      ),
    [countries, options?.jsfModify],
  );

  return {
    isLoading,
    selectCountryForm,
    countries,
  };
};

export const useConvertCurrency = ({
  type = 'spread',
}: {
  type?: 'spread' | 'no_spread';
}) => {
  const { client } = useClient();
  return useMutation({
    mutationFn: (payload: ConvertCurrencyParams) => {
      const apiFn =
        type === 'no_spread'
          ? postV1CurrencyConverterRaw
          : postV1CurrencyConverterEffective;
      return apiFn({
        client: client as Client,
        body: payload,
      });
    },
  });
};

export const useUpsertContractEligibility = () => {
  return useMutation(useUpsertContractEligibilityOptions());
};

/**
 * Hook to fetch onboarding reserves status for an employment
 * @param companyId - Company ID
 * @param employmentId - Employment ID
 * @param enabled - Whether the query should be enabled
 * @returns Query result with onboarding reserves status
 */
export const useEmploymentOnboardingReservesStatus = (
  companyId: string | undefined,
  employmentId: string | undefined,
  enabled = true,
) => {
  const { client } = useClient();
  return useQuery({
    queryKey: [
      'employment-onboarding-reserves-status',
      companyId,
      employmentId,
    ],
    retry: false,
    enabled: enabled && !!companyId && !!employmentId,
    queryFn: async () => {
      const response =
        await getV1CompaniesCompanyIdEmploymentsEmploymentIdOnboardingReservesStatus(
          {
            client: client as Client,
            headers: {
              Authorization: ``,
            },
            path: {
              company_id: companyId as string,
              employment_id: employmentId as string,
            },
          },
        );

      if (response.error || !response.data) {
        throw new Error(
          'Failed to fetch employment onboarding reserves status',
        );
      }

      return response;
    },
    select: ({ data }) => data?.data?.status,
  });
};

export class EngagementAgreementDetailsError extends Error {
  status?: number;

  constructor(status?: number) {
    super('Failed to fetch engagement agreement details');
    this.status = status;
  }
}

export const engagementAgreementDetailsOptions = (
  client: Client,
  countryCode: string,
  params?: {
    jsonSchemaVersion?: number | 'latest';
    employmentId?: string;
  },
) =>
  queryOptions({
    queryKey: [
      'engagement-agreement-details',
      countryCode,
      params?.jsonSchemaVersion,
      params?.employmentId,
    ] as const,
    retry: false,
    queryFn: async () => {
      const response = await getV1CountriesCountryCodeForm({
        client,
        headers: {
          Authorization: ``,
        },
        path: {
          country_code: countryCode,
          form: 'engagement_agreement_details',
        },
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

export const useEngagementAgreementDetailsSchema = (
  countryCode: string,
  initialValues: FieldValues | undefined,
  options?: {
    jsfModify?: OnboardingJsfModify;
    queryOptions?: { enabled?: boolean };
    jsonSchemaVersion?: number | 'latest';
    employmentId?: string;
  },
): Omit<HeadlessForm, 'form'> & {
  data: JSONSchemaFormResultWithFieldsets | null;
  isLoading: boolean;
} => {
  const { client } = useClient();

  const { data: schema, isLoading } = useQuery({
    ...engagementAgreementDetailsOptions(client as Client, countryCode, {
      jsonSchemaVersion: options?.jsonSchemaVersion,
      employmentId: options?.employmentId,
    }),
    enabled: options?.queryOptions?.enabled ?? !!countryCode,
    select: ({ data }) => data?.data || {},
  });

  const { form, handleValidation, onValuesChange, parseFormValues } =
    useHeadlessForm({
      schema,
      initialValues,
      options: {
        jsfModify: options?.jsfModify?.engagement_agreement_details,
      },
      strategy: 'buildOnce',
    });

  return {
    data: form,
    isLoading,
    handleValidation,
    onValuesChange,
    parseFormValues,
  };
};

/**
 * Get pre-onboarding requirements for an employment
 */
export const useGetPreOnboardingRequirements = (
  employmentId: string,
  options?: { queryOptions?: { enabled?: boolean } },
) => {
  const { client } = useClient();

  return useQuery({
    queryKey: ['pre-onboarding-requirements', employmentId],
    queryFn: async () => {
      const response =
        await getV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirements({
          client: client as Client,
          path: {
            employment_id: employmentId,
          },
        });

      if (response.error || !response.data) {
        throw new Error('Failed to fetch pre-onboarding requirements');
      }

      return response;
    },
    enabled: options?.queryOptions?.enabled ?? true,
    select: (response) => response.data?.data,
  });
};

/**
 * Create a pre-onboarding document
 */
export const useCreatePreOnboardingDocument = () => {
  const { client } = useClient();

  return useMutation({
    mutationFn: ({
      employmentId,
      body,
    }: {
      employmentId: string;
      body: PostV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirementsRequirementSlugDocumentsData['path'];
    }) => {
      return postV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirementsRequirementSlugDocuments(
        {
          client: client as Client,
          path: {
            employment_id: employmentId,
            requirement_slug: body.requirement_slug,
          },
          query: {
            skip_initial_signature_email: true,
          },
        },
      );
    },
  });
};

/**
 * Get pre-onboarding document preview
 */
export const useGetPreOnboardingDocument = (
  employmentId: string,
  documentId: string | undefined,
  options?: { queryOptions?: { enabled?: boolean } },
) => {
  const { client } = useClient();

  return useQuery({
    queryKey: ['pre-onboarding-document', employmentId, documentId],
    queryFn: async () => {
      const response =
        await getV1OnboardingEmploymentsEmploymentIdPreOnboardingDocumentsId({
          client: client as Client,
          path: {
            employment_id: employmentId,
            id: documentId!,
          },
        });

      if (response.error || !response.data) {
        throw new Error('Failed to fetch pre-onboarding document');
      }

      return response;
    },
    enabled: (options?.queryOptions?.enabled ?? true) && !!documentId,
    select: (response) => response.data?.data,
  });
};

/**
 * Sign a pre-onboarding document
 */
export const useSignPreOnboardingDocument = () => {
  const { client } = useClient();

  return useMutation({
    mutationFn: ({
      employmentId,
      documentId,
      signature,
    }: {
      employmentId: string;
      documentId: string;
      signature: string;
    }) =>
      postV1OnboardingEmploymentsEmploymentIdPreOnboardingDocumentsIdSign({
        client: client as Client,
        path: {
          employment_id: employmentId,
          id: documentId,
        },
        body: {
          signature,
        },
      }),
  });
};

/**
 * Acknowledge a pre-onboarding requirement
 */
export const useAcknowledgePreOnboardingRequirement = () => {
  const { client } = useClient();

  return useMutation({
    mutationFn: ({
      employmentId,
      requirementSlug,
    }: {
      employmentId: string;
      requirementSlug: string;
    }) =>
      postV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirementsRequirementSlugAcknowledge(
        {
          client: client as Client,
          path: {
            employment_id: employmentId,
            requirement_slug: requirementSlug,
          },
        },
      ),
  });
};

/**
 * Remove acknowledgement from a pre-onboarding requirement
 */
export const useRemoveAcknowledgePreOnboardingRequirement = () => {
  const { client } = useClient();

  return useMutation({
    mutationFn: ({
      employmentId,
      requirementSlug,
    }: {
      employmentId: string;
      requirementSlug: string;
    }) =>
      deleteV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirementsRequirementSlugAcknowledge(
        {
          client: client as Client,
          path: {
            employment_id: employmentId,
            requirement_slug: requirementSlug,
          },
        },
      ),
  });
};

/**
 * Get employment agreement preview
 */
export const useEmploymentAgreementPreview = (
  employmentId: string | undefined,
  options?: { queryOptions?: { enabled?: boolean } },
) => {
  const { client } = useClient();

  return useQuery({
    queryKey: ['employment-agreement-preview', employmentId],
    retry: false,
    enabled: (options?.queryOptions?.enabled ?? true) && !!employmentId,
    queryFn: async () => {
      const response =
        await getV1EmploymentsEmploymentIdEmploymentAgreementPreview({
          client: client as Client,
          path: {
            employment_id: employmentId as string,
          },
        });

      if (response.error || !response.data) {
        throw new Error('Failed to fetch employment agreement preview');
      }

      return response;
    },
    select: (response) => response.data?.data.employment_agreement,
  });
};

export const jobTitleEligibilityCheckOptions = (
  client: Client,
  employmentId: string,
  params: CreateJobTitleEligibilityCheckParams,
) =>
  queryOptions({
    queryKey: ['job-title-eligibility-check', employmentId, params] as const,
    retry: false,
    staleTime: Infinity,
    queryFn: async ({ signal }) => {
      const response =
        await postV2EmploymentsEmploymentIdJobTitleEligibilityCheck({
          client,
          headers: {
            Authorization: ``,
          },
          body: params,
          path: {
            employment_id: employmentId,
          },
          signal,
        });

      if (response.error || !response.data) {
        const errorData =
          (response.error as $TSFixMe)?.error || response.error || {};
        const error: MutationErrorStructure = {
          error: new Error(
            typeof errorData.message === 'string'
              ? errorData.message
              : 'Something went wrong. Please try again later.',
          ),
          rawError: response.error as Record<string, unknown>,
          normalizedErrors: errorData.errors || {},
          fieldErrors: extractFieldErrors(response.error),
          response: response.response,
        };
        throw error;
      }

      return response.data.data.job_title_eligibility_check;
    },
  });
