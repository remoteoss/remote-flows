import { useMemo } from 'react';
import {
  getV1ContractorsEmploymentsEmploymentIdContractorSubscriptions,
  getV1CountriesCountryCodeForm,
  ManageContractorPlusSubscriptionOperationsParams,
  postV1ContractorsEmploymentsEmploymentIdContractorPlusSubscription,
  EligibilityQuestionnaireJsonSchemaResponse,
  getV1ContractorsSchemasEligibilityQuestionnaire,
  SubmitEligibilityQuestionnaireRequest,
  postV1ContractorsEligibilityQuestionnaire,
  postV1ContractorsEmploymentsEmploymentIdContractorCorSubscription,
  postV1EmploymentsEmploymentIdContractOrigin,
  deleteV1ContractorsEmploymentsEmploymentIdContractorCorSubscription,
  Country,
  CreateContractDocument,
  PostV1EmploymentsEmploymentIdContractOriginData,
} from '@/src/client';
import { useClient } from '@/src/context';
import {
  useCreateContractorContractDocument,
  useUpdateContractorContractDocument,
} from '@/src/common/contract-documents/api';
export {
  useCreateContractorContractDocument,
  useGetContractDocumentSignatureSchema,
  useGetShowContractDocument,
  useHasCompanySignedContract,
  useSignContractDocument,
} from '@/src/common/contract-documents/api';
import { contractOriginSchema } from '@/src/flows/ContractorOnboarding/json-schemas/contractOrigin';
import { invoiceScheduleSchema } from '@/src/flows/ContractorOnboarding/json-schemas/invoiceSchedule';
import { selectContractorSubscriptionStepSchema } from '@/src/flows/ContractorOnboarding/json-schemas/selectContractorSubscriptionStep';
import {
  JSONSchemaFormResultWithFieldsets,
  JSONSchemaFormType,
  FlowOptions,
  JSFModify,
} from '@/src/flows/types';
import { Client } from '@/src/client/client';
// oxlint-disable-next-line no-restricted-imports -- TODO: move onto useHeadlessForm, see docs/USE_HEADLESS_FORM_ROLLOUT.md
import { createHeadlessForm } from '@/src/common/createHeadlessForm';
import { useDeepStable } from '@/src/common/hooks';
import { useHeadlessForm } from '@/src/common/useHeadlessForm';
import { useMutation, useQuery, UseQueryResult } from '@tanstack/react-query';
import { FieldValues } from 'react-hook-form';
import {
  contractorPlusProductIdentifier,
  contractorStandardProductIdentifier,
  corProductIdentifier,
} from '@/src/common/contract-documents/constants';
import {
  eorProductIdentifier,
  FEATURES_BY_IDENTIFIER,
  IR35_FILE_SUBTYPE,
  ProductType,
} from '@/src/flows/ContractorOnboarding/constants';
import { $TSFixMe } from '@/src/types/remoteFlows';
import { isMutationError, mutationToPromise } from '@/src/lib/mutations';
import {
  useDownloadFile,
  useEmploymentFiles,
  useUploadFile,
} from '@/src/common/api/files';
import { convertFromCents } from '@/src/components/form/utils';
import { countriesOptions } from '@/src/common/api/countries';
import { selectCountryStepSchema } from '@/src/common/selectCountryStep';
import { toOneOf } from '@/src/common/headlessForm';
import { shouldIncludeProduct } from '@/src/flows/ContractorOnboarding/utils';
import { useCompanyPricingPlans } from '@/src/common/api/companies';

/** Fetch and build the country form schema for contractor onboarding. */
export const useContractorFormSchema = ({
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

/**
 * Get the contractor subscriptions for the given employment id
 * @param employmentId - The employment ID
 * @returns The contractor subscriptions available
 */
export const useGetContractorSubscriptions = ({
  employmentId,
  options,
}: {
  employmentId: string;
  options?: { queryOptions?: { enabled?: boolean } };
}) => {
  const { client } = useClient();
  return useQuery({
    queryKey: ['contractor-subscriptions', employmentId],
    queryFn: async () => {
      return getV1ContractorsEmploymentsEmploymentIdContractorSubscriptions({
        client: client as Client,
        path: { employment_id: employmentId },
      });
    },
    enabled: options?.queryOptions?.enabled,
    select: ({ data }) => {
      return data?.data;
    },
  });
};

/**
 * Upgrade or downgrade contractor subscription
 */
export const usePostManageContractorSubscriptions = () => {
  const { client } = useClient();
  return useMutation({
    mutationFn: async ({
      employmentId,
      payload,
    }: {
      employmentId: string;
      payload: ManageContractorPlusSubscriptionOperationsParams;
    }) => {
      return postV1ContractorsEmploymentsEmploymentIdContractorPlusSubscription(
        {
          client: client as Client,
          body: payload,
          path: {
            employment_id: employmentId,
          },
        },
      );
    },
  });
};

export const CONTRACT_PRODUCT_TITLES = {
  [contractorStandardProductIdentifier]: 'Contractor Management',
  [contractorPlusProductIdentifier]: 'Contractor Management Plus',
  [corProductIdentifier]: 'Contractor of Record',
};

const useEorSubscription = (options?: { enabled?: boolean }) => {
  const { data: pricingPlans, isLoading: isLoadingPricingPlans } =
    useCompanyPricingPlans({
      enabled: options?.enabled,
    });

  const eorPricingPlan = pricingPlans?.find(
    (plan) => plan.product.name === 'EOR Monthly',
  );

  const eorSubscription = useMemo(
    () =>
      eorPricingPlan
        ? {
            product: {
              identifier: eorProductIdentifier,
              short_name: 'EOR',
            },
            currency: eorPricingPlan.price.currency,
            price: {
              amount: convertFromCents(eorPricingPlan.price.amount),
            },
            features: [
              'Contract between Remote and employee',
              'Remote manages onboarding, payroll, and compliance',
              'Manages taxes, benefits, and time-off tracking',
              'Handles contracts, transfers, and terminations',
            ],
            description: 'Enables hiring in countries without a local entity',
            label: 'Employer of Record',
            value: eorProductIdentifier,
          }
        : null,
    [eorPricingPlan],
  );

  return { eorSubscription, isLoading: isLoadingPricingPlans };
};

type SelectedCountry =
  | (Pick<Country, 'eor_onboarding' | 'contractor_products_available'> & {
      label: string;
    })
  | undefined;

const addEorToFieldOptions = (
  fieldOptions: $TSFixMe[],
  eorSubscription: ReturnType<typeof useEorSubscription>['eorSubscription'],
  excludeProducts?: ProductType[],
) => {
  if (
    eorSubscription &&
    shouldIncludeProduct(eorProductIdentifier, excludeProducts)
  ) {
    fieldOptions.push({
      label: eorSubscription.label,
      value: eorSubscription.value,
      description: eorSubscription.description,
      meta: {
        features: eorSubscription.features,
        price: {
          amount: eorSubscription.price.amount,
          currencyCode: eorSubscription.currency?.code ?? '',
        },
      },
      disabled: false,
    });
  }
  return fieldOptions;
};

const withoutSubscriptionRequired = (existingRequired: string[]) =>
  existingRequired.filter((fieldName) => fieldName !== 'subscription');

export const useContractorSubscriptionSchemaField = (
  employmentId: string,
  selectedCountry: SelectedCountry,
  options?: FlowOptions & {
    queryOptions?: { enabled?: boolean };
    excludeProducts?: ProductType[];
  },
) => {
  const {
    data: contractorSubscriptions,
    isLoading,
    refetch,
  } = useGetContractorSubscriptions({
    employmentId: employmentId,
    options: {
      queryOptions: options?.queryOptions,
    },
  });

  const excludeProducts = useDeepStable(options?.excludeProducts);

  const filteredContractorSubscriptions = useMemo(
    () =>
      contractorSubscriptions?.filter((subscription) =>
        shouldIncludeProduct(
          subscription.product.identifier ?? '',
          excludeProducts,
        ),
      ) ?? [],
    [contractorSubscriptions, excludeProducts],
  );

  // maximum number of subscriptions
  const MAXIMUM_CONTRACTOR_SUBSCRIPTIONS_COUNT = 3;

  const isMissingSubscriptions = contractorSubscriptions
    ? contractorSubscriptions?.length < MAXIMUM_CONTRACTOR_SUBSCRIPTIONS_COUNT
    : false;

  const corSubscription = contractorSubscriptions?.find(
    (subscription) => subscription.product.identifier === corProductIdentifier,
  );

  const isEligibilityQuestionnaireBlocked =
    corSubscription?.eligibility_questionnaire?.is_blocking;

  const showEorSubscription =
    (isMissingSubscriptions || isEligibilityQuestionnaireBlocked) &&
    selectedCountry?.eor_onboarding &&
    !excludeProducts?.includes('eor');

  const { eorSubscription, isLoading: isLoadingEorSubscription } =
    useEorSubscription({
      enabled: showEorSubscription,
    });

  const hasAvailableOptions =
    filteredContractorSubscriptions.length > 0 ||
    (showEorSubscription && eorSubscription !== null);

  const subscriptionOptions = useMemo(() => {
    const contractorOptions = filteredContractorSubscriptions.map((opts) => {
      const product = opts.product;
      const price = opts.price.amount;
      const currencyCode = opts.currency.code;
      const title =
        CONTRACT_PRODUCT_TITLES[
          product.identifier as keyof typeof CONTRACT_PRODUCT_TITLES
        ] ?? '';
      const label = title;
      const value = product.identifier ?? '';
      const description = product.description ?? '';

      if (!product.description) {
        console.error(
          `[Data Integrity] Missing description for product: ${product.identifier}`,
          { product },
        );
      }

      const features =
        product.features ??
        FEATURES_BY_IDENTIFIER[
          product.identifier as keyof typeof FEATURES_BY_IDENTIFIER
        ] ??
        [];
      const meta = {
        features,
        price: {
          amount: convertFromCents(price),
          currencyCode: currencyCode,
        },
      };
      return {
        label,
        value,
        description,
        meta,
        disabled:
          isEligibilityQuestionnaireBlocked &&
          product.identifier !== contractorStandardProductIdentifier,
      };
    });

    contractorOptions.sort((a, b) => a.label.localeCompare(b.label));

    const otherOptions: $TSFixMe[] = [];
    if (showEorSubscription) {
      addEorToFieldOptions(
        otherOptions as unknown as $TSFixMe[],
        eorSubscription,
        excludeProducts,
      );

      // Add separator metadata to first "other" option
      // only the first option to avoid problems when iterating over the options
      if (otherOptions.length > 0) {
        otherOptions[0].meta = {
          ...otherOptions[0].meta,
          groupSeparator: {
            show: true,
          },
        };
      }
    }

    return [...contractorOptions, ...otherOptions];
  }, [
    filteredContractorSubscriptions,
    isEligibilityQuestionnaireBlocked,
    showEorSubscription,
    eorSubscription,
    excludeProducts,
  ]);

  const schema = useMemo(() => {
    const baseSchema = selectContractorSubscriptionStepSchema.data.schema;
    return {
      ...baseSchema,
      properties: {
        ...baseSchema.properties,
        subscription: {
          ...baseSchema.properties.subscription,
          oneOf: subscriptionOptions.map(
            ({ label, value, description, ...presentation }) => ({
              const: value,
              title: label,
              description,
              'x-jsf-presentation': presentation,
            }),
          ),
        },
      },
    };
  }, [subscriptionOptions]);

  const jsfModify = useMemo(
    () => ({
      ...options?.jsfModify,
      // If no filtered subscriptions are available, make the subscription field optional
      required: hasAvailableOptions
        ? options?.jsfModify?.required
        : withoutSubscriptionRequired,
    }),
    [options?.jsfModify, hasAvailableOptions],
  );

  const { form, handleValidation, onValuesChange, parseFormValues } =
    useHeadlessForm({
      schema,
      options: { jsfModify },
      strategy: 'buildOnce',
    });

  return {
    isLoading: isLoading || isLoadingEorSubscription,
    form,
    handleValidation,
    onValuesChange,
    parseFormValues,
    contractorSubscriptions,
    filteredContractorSubscriptions,
    refetch,
    isEligibilityQuestionnaireBlocked,
  };
};

export const useUpdateUKandSaudiFields = (
  createContractorContractDocumentMutation: ReturnType<
    typeof useCreateContractorContractDocument
  >,
  updateContractorContractDocumentMutation: ReturnType<
    typeof useUpdateContractorContractDocument
  >,
  uploadFileMutation: ReturnType<typeof useUploadFile>,
  parsedValues: FieldValues,
) => {
  const { mutateAsyncOrThrow: uploadFileMutationAsync } =
    mutationToPromise(uploadFileMutation);
  const { mutateAsyncOrThrow: createContractorContractDocumentMutationAsync } =
    mutationToPromise(createContractorContractDocumentMutation);
  const { mutateAsyncOrThrow: updateContractorContractDocumentMutationAsync } =
    mutationToPromise(updateContractorContractDocumentMutation);

  return {
    mutateAsync: async ({
      employmentId,
      contractDocumentId,
    }: {
      employmentId: string;
      contractDocumentId?: string;
    }) => {
      const createContractDocument = (payload: CreateContractDocument) =>
        createContractorContractDocumentMutationAsync({
          employmentId,
          payload,
        });
      const saveContractDocument = async (payload: CreateContractDocument) => {
        if (!contractDocumentId) {
          return createContractDocument(payload);
        }
        try {
          return await updateContractorContractDocumentMutationAsync({
            employmentId,
            contractDocumentId,
            payload,
          });
        } catch (error) {
          if (!isMutationError(error) || error.response?.status !== 422) {
            throw error;
          }
          return createContractDocument(payload);
        }
      };

      const {
        nationality_status: nationalityStatus,
        ir35: ir35Status,
        ir35_sds_file: ir35SdsFile,
      } = parsedValues;
      const ir35ContractDetailsPayload = {
        contract_document: {
          ir_35: ir35Status,
        },
      };
      const nationalityContractDetailsPayload = {
        contract_document: {
          nationality: nationalityStatus,
        },
      };
      if (ir35Status) {
        await saveContractDocument(ir35ContractDetailsPayload);

        if (ir35SdsFile) {
          return uploadFileMutationAsync({
            employment_id: employmentId,
            file: ir35SdsFile,
            sub_type: IR35_FILE_SUBTYPE,
          });
        }
        return Promise.resolve();
      }
      // nationality status is sent for the countries SAU, KWT, OMN, QAT, BHR
      if (nationalityStatus) {
        return saveContractDocument(nationalityContractDetailsPayload);
      }

      return Promise.resolve();
    },
  };
};

export const useGetIR35File = (
  employmentId: string,
  options?: { enabled?: boolean },
) => {
  const { data: ir35Files, isLoading: isLoadingFiles } = useEmploymentFiles(
    employmentId,
    {
      sub_type: IR35_FILE_SUBTYPE,
    },
    {
      ...options,
      select: ({ data }) =>
        data?.files?.filter((file) => file.sub_type === IR35_FILE_SUBTYPE),
    },
  );
  const id = ir35Files?.[0]?.id;

  const downloadQuery = useDownloadFile(id as string);

  return {
    ...downloadQuery,
    isLoading: isLoadingFiles || downloadQuery.isLoading,
  };
};

export const useGetEligibilityQuestionnaire = ({
  options,
  fieldValues,
}: {
  options?: FlowOptions & { queryOptions?: { enabled?: boolean } };
  fieldValues: FieldValues;
}) => {
  const { client } = useClient();
  return useQuery<
    EligibilityQuestionnaireJsonSchemaResponse['data'],
    Error,
    JSONSchemaFormResultWithFieldsets
  >({
    queryKey: ['eligibility-questionnaire'],
    queryFn: async (): Promise<
      EligibilityQuestionnaireJsonSchemaResponse['data']
    > => {
      const response = await getV1ContractorsSchemasEligibilityQuestionnaire({
        client: client as Client,
        query: {
          type: 'contractor_of_record',
          json_schema_version: 1,
        },
      });

      // Extract the data from the response wrapper
      if (response.error) {
        throw new Error('Failed to fetch eligibility questionnaire');
      }

      return response.data
        .data as EligibilityQuestionnaireJsonSchemaResponse['data'];
    },
    select: (data: EligibilityQuestionnaireJsonSchemaResponse['data']) => {
      const schema = data?.schema || {};
      return createHeadlessForm(schema, fieldValues, {
        jsfModify: options?.jsfModify,
      });
    },
    enabled: options?.queryOptions?.enabled,
  });
};

export const usePostCreateEligibilityQuestionnaire = () => {
  const { client } = useClient();
  return useMutation({
    mutationFn: async ({
      employmentId,
      payload,
    }: {
      employmentId: string;
      payload: SubmitEligibilityQuestionnaireRequest['responses'];
    }) => {
      return postV1ContractorsEligibilityQuestionnaire({
        client: client as Client,
        body: {
          employment_slug: employmentId,
          responses: payload,
          type: 'contractor_of_record',
        },
        query: {
          json_schema_version: 1, // TODO: json_schema_version should be dynamic but fixed for now
        },
      });
    },
  });
};

export const usePostManageContractorCorSubscription = () => {
  const { client } = useClient();
  return useMutation({
    mutationFn: async ({ employmentId }: { employmentId: string }) => {
      return postV1ContractorsEmploymentsEmploymentIdContractorCorSubscription({
        client: client as Client,
        path: {
          employment_id: employmentId,
        },
      });
    },
  });
};

export const useDeleteContractorCorSubscription = () => {
  const { client } = useClient();
  return useMutation({
    mutationFn: async ({ employmentId }: { employmentId: string }) => {
      return deleteV1ContractorsEmploymentsEmploymentIdContractorCorSubscription(
        {
          client: client as Client,
          path: { employment_id: employmentId },
        },
      );
    },
  });
};

export const useSetContractOrigin = () => {
  const { client } = useClient();
  return useMutation({
    mutationFn: async ({
      employmentId,
      contractOrigin,
      templateType,
    }: {
      employmentId: string;
      contractOrigin: PostV1EmploymentsEmploymentIdContractOriginData['body']['contract_origin'];
      templateType: PostV1EmploymentsEmploymentIdContractOriginData['body']['template_type'];
    }) => {
      return postV1EmploymentsEmploymentIdContractOrigin({
        client: client as Client,
        path: {
          employment_id: employmentId,
        },
        body: {
          contract_origin: contractOrigin,
          template_type: templateType,
        },
      });
    },
  });
};

export const useGetContractOriginSchema = ({
  fieldValues,
  options,
}: {
  fieldValues: FieldValues;
  options?: { queryOptions?: { enabled?: boolean }; jsfModify?: JSFModify };
}) => {
  return useQuery({
    queryKey: ['contract-origin-schema', options?.jsfModify],
    queryFn: async () => {
      return createHeadlessForm(contractOriginSchema, fieldValues, {
        jsfModify: options?.jsfModify,
      });
    },
    enabled: options?.queryOptions?.enabled,
  });
};

export const useGetInvoiceScheduleSchema = ({
  enabled,
  jsfModify,
}: {
  enabled?: boolean;
  jsfModify?: JSFModify;
}) => {
  return useMemo(() => {
    if (!enabled) {
      return null;
    }
    return createHeadlessForm(
      invoiceScheduleSchema,
      {},
      {
        jsfModify,
      },
    );
  }, [enabled, jsfModify]);
};

export const useCountriesSchemaField = (
  options?: Omit<FlowOptions, 'jsonSchemaVersion'> & {
    queryOptions?: { enabled?: boolean };
  },
) => {
  const { client } = useClient();
  const { data: countries, isLoading } = useQuery({
    ...countriesOptions(client as Client, 'contractor-onboarding-countries'),
    select: (response) => {
      return (
        response.data?.data?.map((country) => {
          return {
            label: country.name,
            value: country.code,
            eor_onboarding: country.eor_onboarding,
            contractor_products_available:
              country.contractor_products_available,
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
