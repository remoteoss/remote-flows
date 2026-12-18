import {
  acknowledgePreOnboardingRequirementMutation,
  createPreOnboardingDocumentMutation,
  preOnboardingDocumentOptions,
  preOnboardingRequirementsOptions,
  removeAcknowledgePreOnboardingRequirementMutation,
  selectPreOnboardingDocument,
  selectPreOnboardingRequirements,
  signPreOnboardingDocumentMutation,
} from '@remoteoss/remote-flows-core';
import { queryOptions, useMutation, useQuery } from '@tanstack/react-query';
import { FieldValues } from 'react-hook-form';
import {
  benefitOffersOptions,
  benefitOffersSchemaOptions,
  companyOptions,
  convertCurrencyMutation,
  createEmploymentMutation,
  createReserveInvoiceMutation,
  employmentAgreementPreviewOptions,
  employmentEngagementAgreementDetailsOptions,
  employmentInviteMutation,
  employmentOnboardingReservesStatusOptions,
  engagementAgreementDetailsOptions as coreEngagementAgreementDetailsOptions,
  jobTitleEligibilityCheckOptions as coreJobTitleEligibilityCheckOptions,
  onboardingBasicInformationSchemaOptions,
  onboardingContractDetailsSchemaOptions,
  selectBenefitOffers,
  selectBenefitOffersSchema,
  selectCompany,
  selectEmploymentAgreementPreview,
  selectEmploymentEngagementAgreementDetails,
  selectEmploymentOnboardingReservesStatus,
  selectEngagementAgreementDetailsSchema,
  selectJobTitleEligibilityCheck,
  selectOnboardingSchema,
  updateBenefitsOffersMutation,
  updateEmploymentEngagementAgreementDetailsMutation,
  updateEmploymentMutation,
  upsertContractEligibilityMutation,
} from '@remoteoss/remote-flows-core';
import { Client } from '@/src/client/client';
import { withClient as withPreOnboardingClient } from '@/src/lib/withClient';
import { EorHiringModel } from '@/src/client/types.gen';
import { CreateJobTitleEligibilityCheckParams } from '@/src/client';

import { useClient } from '@/src/context';
import { selectCountryStepSchema } from '@/src/common/selectCountryStep';
import { toOneOf } from '@/src/common/headlessForm';
import {
  OnboardingFlowProps,
  OnboardingJsfModify,
} from '@/src/flows/Onboarding/types';
import {
  JSONSchemaFormResultWithFieldsets,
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
import { HeadlessForm, useHeadlessForm } from '@/src/common/useHeadlessForm';
import { countriesOptions } from '@/src/common/api/countries';
import { useMemo } from 'react';
import { $TSFixMe } from '@/scripts/types';
import {
  extractFieldErrors,
  MutationErrorStructure,
} from '@/src/lib/mutations';
import { withClient } from '@/src/lib/withClient';

export { EngagementAgreementDetailsError } from '@remoteoss/remote-flows-core';

const useBenefitOffersOptions = withClient(benefitOffersOptions);
const useBenefitOffersSchemaOptions = withClient(benefitOffersSchemaOptions);
const useEmploymentEngagementAgreementDetailsOptions = withClient(
  employmentEngagementAgreementDetailsOptions,
);
const useEngagementAgreementDetailsOptions = withClient(
  coreEngagementAgreementDetailsOptions,
);
const useUpdateBenefitsOffersOptions = withClient(updateBenefitsOffersMutation);
const useUpdateEmploymentEngagementAgreementDetailsOptions = withClient(
  updateEmploymentEngagementAgreementDetailsMutation,
);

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
const useEmploymentInviteOptions = withClient(employmentInviteMutation);
const useCreateReserveInvoiceOptions = withClient(createReserveInvoiceMutation);
const useConvertCurrencyOptions = withClient(convertCurrencyMutation);
const useEmploymentOnboardingReservesStatusOptions = withClient(
  employmentOnboardingReservesStatusOptions,
);
const useEmploymentAgreementPreviewOptions = withClient(
  employmentAgreementPreviewOptions,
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
  return useQuery({
    ...useBenefitOffersOptions(employmentId),
    enabled: !!employmentId,
    select: selectBenefitOffers,
  });
};

export const useEmploymentEngagementAgreementDetails = (
  employmentId: string | undefined,
  queryOptions?: { enabled?: boolean },
) => {
  return useQuery({
    ...useEmploymentEngagementAgreementDetailsOptions(employmentId),
    enabled: queryOptions?.enabled ?? !!employmentId,
    select: selectEmploymentEngagementAgreementDetails,
  });
};

/**
 * Use this hook to invite an employee to the onboarding flow
 * @returns
 */
export const useEmploymentInvite = () => {
  return useMutation(useEmploymentInviteOptions());
};

export const useCreateReserveInvoice = () => {
  return useMutation(useCreateReserveInvoiceOptions());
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
}): Omit<HeadlessForm, 'form'> & {
  data: JSONSchemaFormResultWithFieldsets | null;
  isLoading: boolean;
  isError: boolean;
} => {
  const {
    data: schema,
    isLoading,
    isError,
  } = useQuery({
    ...useContractDetailsSchemaOptions(countryCode, jsonSchemaVersion, query),
    enabled: options?.queryOptions?.enabled,
    select: selectContractDetailsSchema,
  });

  const { form, handleValidation, onValuesChange, parseFormValues } =
    useHeadlessForm({
      schema,
      initialValues,
      options: { jsfModify: options?.jsfModify },
      strategy: CONTRACT_DETAILS_STRATEGY,
    });

  return {
    data: form,
    isLoading,
    isError,
    handleValidation,
    onValuesChange,
    parseFormValues,
  };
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
  isError: boolean;
} => {
  const {
    data: schema,
    isLoading,
    isError,
  } = useQuery({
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
    isError,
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
  const { data: schema, isLoading } = useQuery({
    ...useBenefitOffersSchemaOptions(
      employmentId,
      getBenefitOffersSchemaVersion(options),
    ),
    enabled: !!employmentId,
    select: selectBenefitOffersSchema,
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
  return useMutation(useUpdateEmploymentEngagementAgreementDetailsOptions());
};

export const useUpdateBenefitsOffers = (
  options?: OnboardingFlowProps['options'],
) => {
  return useMutation(
    useUpdateBenefitsOffersOptions(() =>
      getBenefitOffersSchemaVersion(options),
    ),
  );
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

  const schema = useMemo(() => {
    const baseSchema = selectCountryStepSchema.data.schema;
    return {
      ...baseSchema,
      properties: {
        ...baseSchema.properties,
        country: {
          ...baseSchema.properties.country,
          oneOf: toOneOf(countries),
        },
      },
    };
  }, [countries]);

  const {
    form: selectCountryForm,
    handleValidation,
    onValuesChange,
    parseFormValues,
  } = useHeadlessForm({
    schema,
    options: { jsfModify: options?.jsfModify },
    strategy: 'buildOnce',
  });

  return {
    isLoading,
    selectCountryForm,
    countries,
    handleValidation,
    onValuesChange,
    parseFormValues,
  };
};

export const useConvertCurrency = ({
  type = 'spread',
}: {
  type?: 'spread' | 'no_spread';
}) => {
  return useMutation(useConvertCurrencyOptions(type));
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
  return useQuery({
    ...useEmploymentOnboardingReservesStatusOptions(companyId, employmentId),
    enabled: enabled && !!companyId && !!employmentId,
    select: selectEmploymentOnboardingReservesStatus,
  });
};

export const engagementAgreementDetailsOptions = (
  client: Client,
  countryCode: string,
  params?: {
    jsonSchemaVersion?: number | 'latest';
    employmentId?: string;
  },
) =>
  queryOptions(
    coreEngagementAgreementDetailsOptions(client, countryCode, params),
  );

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
  const { data: schema, isLoading } = useQuery({
    ...useEngagementAgreementDetailsOptions(countryCode, {
      jsonSchemaVersion: options?.jsonSchemaVersion,
      employmentId: options?.employmentId,
    }),
    enabled: options?.queryOptions?.enabled ?? !!countryCode,
    select: selectEngagementAgreementDetailsSchema,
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

const usePreOnboardingRequirementsOptions = withPreOnboardingClient(
  preOnboardingRequirementsOptions,
);
const useCreatePreOnboardingDocumentOptions = withPreOnboardingClient(
  createPreOnboardingDocumentMutation,
);
const usePreOnboardingDocumentOptions = withPreOnboardingClient(
  preOnboardingDocumentOptions,
);
const useSignPreOnboardingDocumentOptions = withPreOnboardingClient(
  signPreOnboardingDocumentMutation,
);
const useAcknowledgePreOnboardingRequirementOptions = withPreOnboardingClient(
  acknowledgePreOnboardingRequirementMutation,
);
const useRemoveAcknowledgePreOnboardingRequirementOptions =
  withPreOnboardingClient(removeAcknowledgePreOnboardingRequirementMutation);

/**
 * Get pre-onboarding requirements for an employment
 */
export const useGetPreOnboardingRequirements = (
  employmentId: string,
  options?: { queryOptions?: { enabled?: boolean } },
) => {
  return useQuery({
    ...usePreOnboardingRequirementsOptions(employmentId),
    enabled: options?.queryOptions?.enabled ?? true,
    select: selectPreOnboardingRequirements,
  });
};

/**
 * Create a pre-onboarding document
 */
export const useCreatePreOnboardingDocument = () => {
  return useMutation(useCreatePreOnboardingDocumentOptions());
};

/**
 * Get pre-onboarding document preview
 */
export const useGetPreOnboardingDocument = (
  employmentId: string,
  documentId: string | undefined,
  options?: { queryOptions?: { enabled?: boolean } },
) => {
  return useQuery({
    ...usePreOnboardingDocumentOptions(employmentId, documentId),
    enabled: (options?.queryOptions?.enabled ?? true) && !!documentId,
    select: selectPreOnboardingDocument,
  });
};

/**
 * Sign a pre-onboarding document
 */
export const useSignPreOnboardingDocument = () => {
  return useMutation(useSignPreOnboardingDocumentOptions());
};

/**
 * Acknowledge a pre-onboarding requirement
 */
export const useAcknowledgePreOnboardingRequirement = () => {
  return useMutation(useAcknowledgePreOnboardingRequirementOptions());
};

/**
 * Remove acknowledgement from a pre-onboarding requirement
 */
export const useRemoveAcknowledgePreOnboardingRequirement = () => {
  return useMutation(useRemoveAcknowledgePreOnboardingRequirementOptions());
};

/**
 * Get employment agreement preview
 */
export const useEmploymentAgreementPreview = (
  employmentId: string | undefined,
  options?: { queryOptions?: { enabled?: boolean } },
) => {
  return useQuery({
    ...useEmploymentAgreementPreviewOptions(employmentId),
    enabled: (options?.queryOptions?.enabled ?? true) && !!employmentId,
    select: selectEmploymentAgreementPreview,
  });
};

export const jobTitleEligibilityCheckOptions = (
  client: Client,
  employmentId: string,
  params: CreateJobTitleEligibilityCheckParams,
) => {
  const options = coreJobTitleEligibilityCheckOptions(
    client,
    employmentId,
    params,
  );
  return queryOptions({
    ...options,
    queryFn: async ({ signal }) => {
      const response = await options.queryFn({ signal });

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

      return selectJobTitleEligibilityCheck(response);
    },
  });
};
