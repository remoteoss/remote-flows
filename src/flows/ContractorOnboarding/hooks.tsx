import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FieldValues } from 'react-hook-form';
import equal from 'fast-deep-equal';
import omit from 'lodash.omit';
import {
  buildCreateInvoiceSchedulePayload,
  buildInvoiceScheduleFormValues,
  getInitialValues,
  selectContractorInvoicePreview,
} from '@remoteoss/remote-flows-core';
import { ValidationResult } from '@remoteoss/remote-json-schema-form-kit';
import { $TSFixMe, JSFFields, NestedMeta } from '@/src/types/remoteFlows';
import {
  CreateContractDocument,
  Employment,
  EmploymentCreateParams,
} from '@/src/client/types.gen';
import { parseJSFToValidate } from '@/src/components/form/utils';
import {
  useContractorFormSchema,
  usePostManageContractorSubscriptions,
  useContractorSubscriptionSchemaField,
  useGetShowContractDocument,
  useSignContractDocument,
  useUpdateUKandSaudiFields,
  useGetIR35File,
  useGetEligibilityQuestionnaire,
  usePostCreateEligibilityQuestionnaire,
  usePostManageContractorCorSubscription,
  useDeleteContractorCorSubscription,
  useCountriesSchemaField,
  CONTRACT_PRODUCT_TITLES,
  useHasCompanySignedContract,
  useSetContractOrigin,
} from '@/src/flows/ContractorOnboarding/api';
import { contractOriginSchema } from '@/src/flows/ContractorOnboarding/json-schemas/contractOrigin';
import { invoiceScheduleSchema } from '@/src/flows/ContractorOnboarding/json-schemas/invoiceSchedule';
import { signatureSchema } from '@/src/flows/ContractorOnboarding/json-schemas/signature';
import { useDeepStable } from '@/src/common/hooks';
import { useHeadlessForm } from '@/src/common/useHeadlessForm';
import {
  useCreateInvoiceSchedule,
  useGetCreateInvoiceScheduleSchema,
  useGetExistingInvoiceSchedule,
  usePreviewContractorInvoice,
  useSkipInvoiceSchedule,
  useUpdateInvoiceSchedule,
} from '@/src/common/invoice-schedules/api';
import { useCompanyOpenTasks } from '@/src/common/api/companies';
import { useContractorContractDetailsSchema } from '@/src/common/api/contractor-contract-details';
import {
  useCreateContractorContractDocument,
  useGetContractDocuments,
  useUpdateContractorContractDocument,
} from '@/src/common/contract-documents/api';
import {
  contractorStandardProductIdentifier,
  contractorPlusProductIdentifier,
  corProductIdentifier,
} from '@/src/common/contract-documents/constants';
import { buildContractDetailsJsfModify } from '@/src/common/contract-documents/jsfModify';
import {
  extractAiValidationError,
  getLatestContractDocument,
  getUsableContractDocument,
  isContractDocumentSigned,
  transformAiErrorResponse,
} from '@/src/common/contract-documents/utils';
import {
  ContractorOnboardingFlowProps,
  ContractorOnboardingHookOptions,
} from '@/src/flows/ContractorOnboarding/types';
import {
  buildInvoiceSchedulePrefill,
  syncInvoiceSchedulePrefill,
  buildSteps,
  reviewStepAllowedEmploymentStatus,
  disabledInviteButtonEmploymentStatus,
  StepKeys,
  getBasicInformationSchemaVersion,
  isNationalityCountryCode,
  haveDocumentExtraFieldsChanged,
} from '@/src/flows/ContractorOnboarding/utils';
import {
  useCreateEmployment,
  useUpdateEmployment,
} from '@/src/flows/Onboarding/api';
import { FlowOptions, JSFModify, JSONSchemaFormType } from '@/src/flows/types';
import { useStepState } from '@/src/flows/useStepState';
import { isMutationError, mutationToPromise } from '@/src/lib/mutations';
import { createStructuredError, prettifyFormValues } from '@/src/lib/utils';
import { JSFFieldset } from '@/src/types/remoteFlows';
import { eorProductIdentifier } from '@/src/flows/ContractorOnboarding/constants';
import {
  buildBasicInformationJsfModify,
  buildContractPreviewJsfModify,
} from '@/src/flows/ContractorOnboarding/jsfModify';
import { useUploadFile } from '@/src/common/api/files';
import { dataURLtoFile } from '@/src/lib/files';
import {
  useEmploymentQuery,
  useBasicInformationQuery,
} from '@/src/common/api/employment';
import { useDefaultLegalEntity } from '@/src/common/api/legal-entities';

type useContractorOnboardingProps = Omit<
  ContractorOnboardingFlowProps,
  'render' | 'options'
> & {
  options: ContractorOnboardingHookOptions;
};

const stepToFormSchemaMap: Record<StepKeys, JSONSchemaFormType | null> = {
  select_country: null,
  basic_information: 'employment_basic_information',
  contract_origin: null,
  invoice_schedule: null,
  create_invoice_schedule: null,
  contract_details: null,
  eligibility_questionnaire: null,
  pricing_plan: null,
  contract_preview: null,
  review: null,
};

const jsonSchemaToEmployment: Partial<
  Record<JSONSchemaFormType, keyof Employment>
> = {
  employment_basic_information: 'basic_information',
};

const contractOriginMapping: Record<string, string> = {
  remote_contract: 'provided_by_remote',
  // Add other mappings as needed
};

// Inverse mapping: frontend -> backend
const contractOriginToBackend: Record<string, string> = {
  provided_by_remote: 'remote_contract',
  // Add other mappings as needed
};

export const useContractorOnboarding = ({
  countryCode,
  externalId,
  partnerExternalId,
  employmentId,
  skipSteps,
  options,
  initialValues: onboardingInitialValues,
}: useContractorOnboardingProps) => {
  const onContractReviewedRef = useRef(options?.onContractReviewed);

  useEffect(() => {
    onContractReviewedRef.current = options?.onContractReviewed;
  }, [options?.onContractReviewed]);

  const [internalCountryCode, setInternalCountryCode] = useState<string | null>(
    countryCode || null,
  );
  const [internalEmploymentId, setInternalEmploymentId] = useState<
    string | undefined
  >(employmentId);
  const [internalContractDocumentId, setInternalContractDocumentId] = useState<
    string | undefined
  >(undefined);
  const fieldsMetaRef = useRef<{
    select_country: NestedMeta;
    basic_information: NestedMeta;
    contract_origin: NestedMeta;
    invoice_schedule: NestedMeta;
    create_invoice_schedule: NestedMeta;
    contract_details: NestedMeta;
    contract_preview: NestedMeta;
    pricing_plan: NestedMeta;
    eligibility_questionnaire: NestedMeta;
  }>({
    select_country: {},
    basic_information: {},
    contract_origin: {},
    invoice_schedule: {},
    create_invoice_schedule: {},
    contract_details: {},
    contract_preview: {},
    pricing_plan: {},
    eligibility_questionnaire: {},
  });

  const [isSavingContractOrigin, setIsSavingContractOrigin] = useState(false);
  const [isSavingContractDetails, setIsSavingContractDetails] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<string | undefined>(
    undefined,
  );

  const [includeEligibilityQuestionnaire, setIncludeEligibilityQuestionnaire] =
    useState<boolean>(false);

  const [includeContractPreview, setIncludeContractPreview] =
    useState<boolean>(true);

  const [includeContractDetails, setIncludeContractDetails] =
    useState<boolean>(true);

  const [includeContractOrigin, setIncludeContractOrigin] =
    useState<boolean>(true);

  const [includeInvoiceSchedule, setIncludeInvoiceSchedule] =
    useState<boolean>(false);

  const [includeCreateInvoiceSchedule, setIncludeCreateInvoiceSchedule] =
    useState<boolean>(false);

  const updateCreateInvoiceScheduleVisibility = useCallback(
    (invoiceSchedulePreference: unknown) => {
      setIncludeCreateInvoiceSchedule(invoiceSchedulePreference === 'schedule');
    },
    [],
  );

  const [pendingNavigationStep, setPendingNavigationStep] =
    useState<StepKeys | null>(null);

  const { steps, stepsArray } = useMemo(
    () =>
      buildSteps({
        includeSelectCountry: !skipSteps?.includes('select_country'),
        includeContractOrigin: includeContractOrigin,
        includeInvoiceSchedule: includeInvoiceSchedule,
        includeCreateInvoiceSchedule: includeCreateInvoiceSchedule,
        includeEligibilityQuestionnaire: includeEligibilityQuestionnaire,
        includeContractDetails: includeContractDetails,
        includeContractPreview: includeContractPreview,
      }),
    [
      includeContractOrigin,
      includeInvoiceSchedule,
      includeCreateInvoiceSchedule,
      includeEligibilityQuestionnaire,
      includeContractDetails,
      includeContractPreview,
      skipSteps,
    ],
  );

  const getSteps = useCallback(() => steps, [steps]);

  const {
    fieldValues,
    stepState,
    setFieldValues,
    previousStep,
    nextStep,
    goToStep,
    setStepValues,
  } = useStepState(getSteps);

  useEffect(() => {
    if (pendingNavigationStep) {
      // Now steps have been updated
      goToStep(pendingNavigationStep);
      setPendingNavigationStep(null);
    }
  }, [pendingNavigationStep, goToStep]);

  const {
    data: employment,
    isLoading: isLoadingEmployment,
    refetch: refetchEmployment,
  } = useEmploymentQuery({
    employmentId: internalEmploymentId as string,
    queryParams: { exclude_files: true },
  });

  const { data: basicInformation, refetch: refetchBasicInformation } =
    useBasicInformationQuery({
      employmentId: internalEmploymentId as string,
      enabled: !!internalEmploymentId,
    });

  const defaultLegalEntity = useDefaultLegalEntity();

  const { data: openTasks } = useCompanyOpenTasks({
    options: {
      queryOptions: {
        enabled: stepState.currentStep.name === 'review',
      },
    },
  });

  const { status: employmentStatus } = employment || {};

  const isEmploymentReadOnly =
    employmentStatus &&
    reviewStepAllowedEmploymentStatus.includes(employmentStatus);

  const canInvite =
    employmentStatus &&
    !disabledInviteButtonEmploymentStatus.includes(employmentStatus);

  const invitedStatus: 'invited' | 'not_invited' = useMemo(() => {
    const invitedStatuses = ['invited', 'initiated'];
    const isInvited =
      employmentStatus && invitedStatuses.includes(employmentStatus);

    return isInvited ? 'invited' : 'not_invited';
  }, [employmentStatus]);

  const createEmploymentMutation = useCreateEmployment();
  const updateEmploymentMutation = useUpdateEmployment(
    internalCountryCode as string,
    options as $TSFixMe, // TODO: done it as its shared between contractor and onboarding flows
  );
  const createContractorContractDocumentMutation =
    useCreateContractorContractDocument();
  const updateContractorContractDocumentMutation =
    useUpdateContractorContractDocument();
  const uploadFileMutation = useUploadFile();
  const { mutateAsync: updateUKandSaudiFieldsMutation } =
    useUpdateUKandSaudiFields(
      createContractorContractDocumentMutation,
      updateContractorContractDocumentMutation,
      uploadFileMutation,
      fieldValues,
    );
  const createEligibilityQuestionnaireMutation =
    usePostCreateEligibilityQuestionnaire();
  const manageContractorCorSubscriptionMutation =
    usePostManageContractorCorSubscription();
  const setContractOriginMutation = useSetContractOrigin();
  const createInvoiceScheduleMutation = useCreateInvoiceSchedule();
  const updateInvoiceScheduleMutation = useUpdateInvoiceSchedule();
  const skipInvoiceScheduleMutation = useSkipInvoiceSchedule();
  const previewContractorInvoiceMutation = usePreviewContractorInvoice();

  const { mutateAsyncOrThrow: updateEmploymentMutationAsync } =
    mutationToPromise(updateEmploymentMutation);
  const signContractDocumentMutation = useSignContractDocument();
  const manageContractorSubscriptionMutation =
    usePostManageContractorSubscriptions();
  const deleteContractorCorSubscriptionMutation =
    useDeleteContractorCorSubscription();

  const { mutateAsyncOrThrow: createEmploymentMutationAsync } =
    mutationToPromise(createEmploymentMutation);

  const { mutateAsyncOrThrow: createContractorContractDocumentMutationAsync } =
    mutationToPromise(createContractorContractDocumentMutation);

  const { mutateAsyncOrThrow: updateContractorContractDocumentMutationAsync } =
    mutationToPromise(updateContractorContractDocumentMutation);

  const { mutateAsyncOrThrow: signContractDocumentMutationAsync } =
    mutationToPromise(signContractDocumentMutation);

  const { mutateAsyncOrThrow: manageContractorSubscriptionMutationAsync } =
    mutationToPromise(manageContractorSubscriptionMutation);

  const { mutateAsyncOrThrow: createEligibilityQuestionnaireMutationAsync } =
    mutationToPromise(createEligibilityQuestionnaireMutation);

  const { mutateAsyncOrThrow: manageContractorCorSubscriptionMutationAsync } =
    mutationToPromise(manageContractorCorSubscriptionMutation);

  const { mutateAsyncOrThrow: deleteContractorCorSubscriptionMutationAsync } =
    mutationToPromise(deleteContractorCorSubscriptionMutation);

  const { mutateAsyncOrThrow: setContractOriginMutationAsync } =
    mutationToPromise(setContractOriginMutation);

  const { mutateAsyncOrThrow: createInvoiceScheduleMutationAsync } =
    createInvoiceScheduleMutation;

  const { mutateAsyncOrThrow: updateInvoiceScheduleMutationAsync } =
    updateInvoiceScheduleMutation;

  const { mutateAsyncOrThrow: skipInvoiceScheduleMutationAsync } =
    skipInvoiceScheduleMutation;

  const { mutateAsyncOrThrow: previewContractorInvoiceMutationAsync } =
    previewContractorInvoiceMutation;

  // if the employment is loaded, country code has not been set yet
  // we set the internal country code with the employment country code
  if (employmentId && employment?.country?.code && !internalCountryCode) {
    setInternalCountryCode(employment.country.code);
  }

  const {
    selectCountryForm,
    isLoading: isLoadingCountries,
    countries,
    handleValidation: handleSelectCountryValidation,
    onValuesChange: onSelectCountryValuesChange,
    parseFormValues: parseSelectCountryValues,
  } = useCountriesSchemaField({
    jsfModify: options?.jsfModify?.select_country,
  });

  const selectedCountry = useMemo(() => {
    return countries?.find((country) => country.value === internalCountryCode);
  }, [countries, internalCountryCode]);

  const countryName = useMemo(() => {
    return selectedCountry?.label;
  }, [selectedCountry]);

  const isPricingPlanEnabled =
    stepState.currentStep.name === 'pricing_plan' ||
    (Boolean(employmentId) && isEmploymentReadOnly);

  const {
    form: selectContractorSubscriptionForm,
    handleValidation: handleSubscriptionValidation,
    onValuesChange: onSubscriptionValuesChange,
    parseFormValues: parseSubscriptionFormValues,
    isLoading: isLoadingContractorSubscriptions,
    contractorSubscriptions,
    filteredContractorSubscriptions,
    refetch: refetchContractorSubscriptions,
    isEligibilityQuestionnaireBlocked,
  } = useContractorSubscriptionSchemaField(
    internalEmploymentId as string,
    selectedCountry,
    {
      jsonSchemaVersion: options?.jsonSchemaVersion,
      queryOptions: {
        enabled: isPricingPlanEnabled,
      },
      excludeProducts: options?.excludeProducts,
      jsfModify: options?.jsfModify?.pricing_plan,
    },
  );

  const hasEligibilityQuestionnaireSubmitted = useMemo(() => {
    return Boolean(
      contractorSubscriptions?.find(
        (subscription) =>
          subscription.product.identifier === corProductIdentifier,
      )?.eligibility_questionnaire?.submitted_at,
    );
  }, [contractorSubscriptions]);

  const shouldIncludeEligibilityQuestionnaire = useMemo(() => {
    if (hasEligibilityQuestionnaireSubmitted) {
      return false;
    }
    return selectedProduct === corProductIdentifier;
  }, [hasEligibilityQuestionnaireSubmitted, selectedProduct]);

  const shouldIncludeContractPreview = employment?.contractor_type !== 'cor';

  const rawContractOrigin =
    (stepState.currentStep.name === 'contract_origin'
      ? fieldValues.contract_origin
      : undefined) ??
    stepState.values?.contract_origin?.contract_origin ??
    basicInformation?.contract_origin;

  const selectedContractOrigin =
    contractOriginMapping[rawContractOrigin] ?? rawContractOrigin;

  const isContractProvidedByCustomer =
    selectedProduct === contractorStandardProductIdentifier &&
    selectedContractOrigin === 'provided_by_customer';

  useEffect(() => {
    setIncludeContractDetails(!isContractProvidedByCustomer);
  }, [isContractProvidedByCustomer]);

  useEffect(() => {
    setIncludeEligibilityQuestionnaire(
      !isContractProvidedByCustomer && shouldIncludeEligibilityQuestionnaire,
    );
  }, [isContractProvidedByCustomer, shouldIncludeEligibilityQuestionnaire]);

  useEffect(() => {
    setIncludeContractPreview(
      !isContractProvidedByCustomer && shouldIncludeContractPreview,
    );
  }, [isContractProvidedByCustomer, shouldIncludeContractPreview]);

  const eligibilityAnswers = useMemo(() => {
    return contractorSubscriptions?.find(
      (subscription) =>
        subscription.product.identifier === corProductIdentifier,
    )?.eligibility_questionnaire?.responses;
  }, [contractorSubscriptions]);

  const formType =
    stepToFormSchemaMap[stepState.currentStep.name] ||
    'contractor_basic_information';
  const employmentKey = jsonSchemaToEmployment[formType] as keyof Employment;
  const serverEmploymentData = (employment?.[employmentKey] || {}) as Record<
    string,
    unknown
  >;

  const useJSONSchema = ({
    form,
    options: jsonSchemaOptions = {},
    query = {},
    jsonSchemaVersion,
  }: {
    form: JSONSchemaFormType;
    options?: {
      jsfModify?: JSFModify;
      queryOptions?: { enabled?: boolean };
      jsonSchemaVersion?: FlowOptions['jsonSchemaVersion'];
    };
    query?: Record<string, string>;
    jsonSchemaVersion?: number | 'latest';
  }) => {
    const hasUserEnteredAnyValues = Object.keys(fieldValues).length > 0;
    // when you write on the fields, the values are stored in the fieldValues state
    // when values are stored in the stepState is when the user has navigated to the step
    // and then we have the values from the server and the onboardingInitialValues that the user can inject,
    const mergedFormValues = hasUserEnteredAnyValues
      ? {
          ...onboardingInitialValues,
          ...stepState.values?.[stepState.currentStep.name], // Restore values for the current step
          ...fieldValues,
        }
      : {
          ...onboardingInitialValues,
          ...serverEmploymentData,
        };

    return useContractorFormSchema({
      countryCode: internalCountryCode as string,
      form: form,
      fieldValues: mergedFormValues,
      query,
      options: {
        ...jsonSchemaOptions,
        queryOptions: {
          enabled: jsonSchemaOptions.queryOptions?.enabled ?? true,
        },
      },
      jsonSchemaVersion,
    });
  };

  const isBasicInformationDetailsEnabled = Boolean(
    internalCountryCode &&
    (stepState.currentStep.name === 'basic_information' ||
      Boolean(employmentId)),
  );

  const isIR35FileEnabled = Boolean(
    internalCountryCode === 'GBR' &&
    employmentId &&
    stepState.currentStep.name === 'basic_information',
  );

  const { data: ir35File, isLoading: isLoadingIR35File } = useGetIR35File(
    employmentId as string,
    {
      enabled: isIR35FileEnabled,
    },
  );

  const {
    data: contractDocuments,
    isLoading: isLoadingContractDocuments,
    refetch: refetchContractDocuments,
  } = useGetContractDocuments(internalEmploymentId as string, {
    enabled: Boolean(internalEmploymentId),
  });

  useEffect(() => {
    if (
      contractDocuments &&
      contractDocuments.length > 0 &&
      !internalContractDocumentId
    ) {
      setInternalContractDocumentId(
        (getUsableContractDocument(contractDocuments) ?? contractDocuments[0])
          .id,
      );
    }
  }, [contractDocuments, internalContractDocumentId]);

  const {
    data: basicInformationForm,
    isLoading: isLoadingBasicInformationForm,
  } = useJSONSchema({
    form: 'contractor_basic_information',
    options: {
      jsfModify: buildBasicInformationJsfModify(
        internalCountryCode as string,
        countryName,
        options,
      ),
      queryOptions: {
        enabled: isBasicInformationDetailsEnabled,
      },
    },
    jsonSchemaVersion: getBasicInformationSchemaVersion(options),
  });

  /**
   * When the user selects COR, the data isn't saved yet in the BE
   * We need to use the internalState to know what has happened
   */
  const selectedPricingPlan = useMemo(() => {
    const subscriptions = {
      standard: contractorStandardProductIdentifier,
      plus: contractorPlusProductIdentifier,
      cor: corProductIdentifier,
    };

    // HIGHEST PRIORITY: Current form value (user is actively selecting)
    if (fieldValues.subscription) {
      return fieldValues.subscription;
    }

    // SECOND: Previously submitted value in this session
    const subscription = stepState.values?.pricing_plan?.subscription;
    if (subscription && !isEligibilityQuestionnaireBlocked) {
      return subscription;
    }

    // THIRD: Backend state (eligibility submitted or employment contractor_type)
    if (
      hasEligibilityQuestionnaireSubmitted &&
      !isEligibilityQuestionnaireBlocked
    ) {
      return corProductIdentifier;
    }

    // Fourth: If the eligibility questionnaire is blocked and has been submitted, return the standard product
    if (
      isEligibilityQuestionnaireBlocked &&
      hasEligibilityQuestionnaireSubmitted
    ) {
      return contractorStandardProductIdentifier;
    }

    // Fifth: If there are no available subscriptions, return undefined
    const hasAvailableSubscriptions =
      filteredContractorSubscriptions &&
      filteredContractorSubscriptions.length > 0;

    if (!hasAvailableSubscriptions) {
      return undefined;
    }

    // FALLBACK: Employment contractor_type or default
    return (
      subscriptions[
        employment?.contractor_type as keyof typeof subscriptions
      ] || contractorStandardProductIdentifier
    );
  }, [
    fieldValues,
    stepState.values,
    hasEligibilityQuestionnaireSubmitted,
    employment?.contractor_type,
    isEligibilityQuestionnaireBlocked,
    filteredContractorSubscriptions,
  ]);

  useEffect(() => {
    if (selectedPricingPlan && selectedPricingPlan !== selectedProduct) {
      setSelectedProduct(selectedPricingPlan);
    }
  }, [selectedPricingPlan, selectedProduct]);

  useEffect(() => {
    setIncludeContractOrigin(
      !skipSteps?.includes('contract_origin') &&
        selectedPricingPlan === contractorStandardProductIdentifier,
    );
  }, [skipSteps, selectedPricingPlan]);

  // As in the Remote platform, invoice schedules are only offered during onboarding for CM and CM+: Contractor of
  // Record invoice schedules can only be created once the contractor is active.
  useEffect(() => {
    const isContractorOfRecord = selectedPricingPlan === corProductIdentifier;

    setIncludeInvoiceSchedule(
      !isContractorOfRecord &&
        (options?.features?.includes('create_invoice_schedule') ?? false),
    );

    if (isContractorOfRecord) {
      setIncludeCreateInvoiceSchedule(false);
    }
  }, [options?.features, selectedPricingPlan]);

  const eligibilityQuestionnaireSavedValues = useMemo(() => {
    return {
      ...onboardingInitialValues,
      ...eligibilityAnswers,
    };
  }, [onboardingInitialValues, eligibilityAnswers]);

  const isEligibilityQuestionnaireEnabled = useMemo(() => {
    return (
      (selectedPricingPlan === corProductIdentifier &&
        stepState.currentStep.name === 'eligibility_questionnaire') ||
      (Boolean(employmentId) &&
        isEmploymentReadOnly &&
        selectedPricingPlan === corProductIdentifier)
    );
  }, [
    selectedPricingPlan,
    stepState.currentStep.name,
    employmentId,
    isEmploymentReadOnly,
  ]);

  const {
    data: eligibilityQuestionnaireForm,
    isLoading: isLoadingEligibilityQuestionnaire,
    handleValidation: handleEligibilityQuestionnaireValidation,
    onValuesChange: onEligibilityQuestionnaireValuesChange,
    parseFormValues: parseEligibilityQuestionnaireValues,
  } = useGetEligibilityQuestionnaire({
    options: {
      queryOptions: {
        enabled: isEligibilityQuestionnaireEnabled,
      },
      jsfModify: options?.jsfModify?.eligibility_questionnaire,
    },
    initialValues: eligibilityQuestionnaireSavedValues,
  });

  const isContractorOnboardingDetailsEnabled = Boolean(
    (internalCountryCode &&
      stepState.currentStep.name === 'contract_details') ||
    isEmploymentReadOnly,
  );

  const savedBasicInfoStartDate =
    typeof employment?.basic_information?.provisional_start_date === 'string'
      ? employment.basic_information.provisional_start_date
      : undefined;

  const contractDetailsSavedValues = useMemo(
    () => ({
      service_duration: {
        provisional_start_date:
          employment?.basic_information?.provisional_start_date,
      },
      ...onboardingInitialValues,
      ...employment?.contract_details,
    }),
    [
      employment?.basic_information?.provisional_start_date,
      onboardingInitialValues,
      employment?.contract_details,
    ],
  );

  const stableContractDetailsJsfModify = useDeepStable(
    options?.jsfModify?.contract_details,
  );
  const contractDetailsJsfModify = useMemo(
    () =>
      buildContractDetailsJsfModify(
        stableContractDetailsJsfModify,
        savedBasicInfoStartDate,
        selectedPricingPlan,
        selectedPricingPlan === corProductIdentifier,
      ),
    [
      stableContractDetailsJsfModify,
      savedBasicInfoStartDate,
      selectedPricingPlan,
    ],
  );

  const {
    data: contractorOnboardingDetailsForm,
    isLoading: isLoadingContractorOnboardingDetailsForm,
    currencies,
    handleValidation: handleContractDetailsValidation,
    onValuesChange: onContractDetailsValuesChange,
    parseFormValues: parseContractDetailsValues,
  } = useContractorContractDetailsSchema({
    countryCode: internalCountryCode as string,
    initialValues: contractDetailsSavedValues,
    employmentId: internalEmploymentId as string,
    options: {
      queryOptions: {
        enabled: isContractorOnboardingDetailsEnabled,
      },
      jsfModify: contractDetailsJsfModify,
    },
  });

  const { hasCompanySignedContract } = useHasCompanySignedContract({
    employmentId: internalEmploymentId as string,
    contractDocumentId: internalContractDocumentId as string,
    options: {
      queryOptions: {
        enabled: Boolean(internalContractDocumentId),
      },
    },
  });

  const {
    data: documentPreviewPdf,
    isLoading: isLoadingDocumentPreviewForm,
    refetch: refetchDocumentPreviewForm,
  } = useGetShowContractDocument({
    employmentId: internalEmploymentId as string,
    contractDocumentId: internalContractDocumentId as string,
    options: {
      queryOptions: {
        enabled: Boolean(internalContractDocumentId),
      },
    },
  });

  const contractPreviewSavedValues = useMemo(() => {
    const signature = documentPreviewPdf?.contract_document?.signatories?.find(
      (signatory) => signatory.type === 'company',
    );
    return {
      ...onboardingInitialValues,
      signature: signature?.signature,
      ...((hasCompanySignedContract || Boolean(signature?.signature)) && {
        review_completed: true,
      }),
    };
  }, [onboardingInitialValues, documentPreviewPdf, hasCompanySignedContract]);

  const stableContractPreviewJsfModify = useDeepStable(
    options?.jsfModify?.contract_preview,
  );
  const contractPreviewJsfModify = useMemo(
    () =>
      buildContractPreviewJsfModify(
        stableContractPreviewJsfModify,
        Boolean(hasCompanySignedContract),
      ),
    [stableContractPreviewJsfModify, hasCompanySignedContract],
  );

  const {
    form: signatureSchemaForm,
    handleValidation: handleSignatureValidation,
    onValuesChange: onSignatureValuesChange,
    parseFormValues: parseSignatureValues,
  } = useHeadlessForm({
    schema: signatureSchema,
    initialValues: contractPreviewSavedValues,
    options: { jsfModify: contractPreviewJsfModify },
    strategy: 'buildOnce',
  });

  const {
    form: contractOriginForm,
    handleValidation: handleContractOriginValidation,
    onValuesChange: onContractOriginValuesChange,
    parseFormValues: parseContractOriginValues,
  } = useHeadlessForm({
    schema: contractOriginSchema,
    options: { jsfModify: options?.jsfModify?.contract_origin },
    strategy: 'buildOnce',
  });

  const {
    form: invoiceScheduleForm,
    handleValidation: handleInvoiceScheduleValidation,
    onValuesChange: onInvoiceScheduleValuesChange,
    parseFormValues: parseInvoiceScheduleValues,
  } = useHeadlessForm({
    schema: invoiceScheduleSchema,
    options: { jsfModify: options?.jsfModify?.invoice_schedule },
    strategy: 'buildOnce',
  });

  const {
    data: existingInvoiceSchedule,
    isLoading: isLoadingInvoiceSchedules,
    refetch: refetchInvoiceSchedule,
  } = useGetExistingInvoiceSchedule({
    employmentId: internalEmploymentId as string,
    options: {
      queryOptions: {
        enabled:
          includeInvoiceSchedule &&
          Boolean(internalEmploymentId) &&
          stepState.currentStep.name === 'invoice_schedule',
      },
    },
  });

  const submittedContractDetailsRef = useRef<FieldValues | undefined>(
    undefined,
  );
  const savedContractDetailsRef = useRef<
    { contractDocumentId: string; values: FieldValues } | undefined
  >(undefined);

  const currencyCodes = useMemo(
    () => currencies?.map(({ code }: { code: string }) => code),
    [currencies],
  );

  const getInvoiceSchedulePrefill = useCallback(
    (contractDetails?: FieldValues) =>
      buildInvoiceSchedulePrefill(
        { ...employment?.contract_details, ...contractDetails },
        currencyCodes,
      ),
    [employment?.contract_details, currencyCodes],
  );

  const inSessionContractDetails = stepState.values?.contract_details;

  const createInvoiceScheduleSavedValues = useMemo(
    () =>
      existingInvoiceSchedule
        ? buildInvoiceScheduleFormValues(existingInvoiceSchedule)
        : {
            ...getInvoiceSchedulePrefill(inSessionContractDetails),
            ...onboardingInitialValues,
          },
    [
      existingInvoiceSchedule,
      onboardingInitialValues,
      getInvoiceSchedulePrefill,
      inSessionContractDetails,
    ],
  );

  const {
    data: createInvoiceScheduleForm,
    handleValidation: handleCreateInvoiceScheduleValidation,
    onValuesChange: onCreateInvoiceScheduleValuesChange,
    parseFormValues: parseCreateInvoiceScheduleValues,
    isLoading: isLoadingCreateInvoiceScheduleForm,
  } = useGetCreateInvoiceScheduleSchema({
    enabled:
      includeInvoiceSchedule &&
      stepState.currentStep.name === 'create_invoice_schedule',
    employmentId: internalEmploymentId,
    jsfModify: options?.jsfModify?.create_invoice_schedule,
    includeFieldsets: true,
    initialValues: createInvoiceScheduleSavedValues,
  });

  const stepFields: Record<StepKeys, JSFFields> = useMemo(
    () => ({
      select_country: selectCountryForm?.fields || [],
      basic_information: basicInformationForm?.fields || [],
      contract_origin: contractOriginForm?.fields || [],
      invoice_schedule: invoiceScheduleForm?.fields || [],
      create_invoice_schedule: createInvoiceScheduleForm?.fields || [],
      pricing_plan: selectContractorSubscriptionForm?.fields || [],
      eligibility_questionnaire: eligibilityQuestionnaireForm?.fields || [],
      contract_details: contractorOnboardingDetailsForm?.fields || [],
      contract_preview: signatureSchemaForm?.fields || [],
      review: [],
    }),
    [
      selectCountryForm?.fields,
      basicInformationForm?.fields,
      contractOriginForm?.fields,
      invoiceScheduleForm?.fields,
      createInvoiceScheduleForm?.fields,
      selectContractorSubscriptionForm?.fields,
      contractorOnboardingDetailsForm?.fields,
      signatureSchemaForm?.fields,
      eligibilityQuestionnaireForm?.fields,
    ],
  );

  const stepFieldsWithFlatFieldsets: Record<
    StepKeys,
    JSFFieldset | null | undefined
  > = {
    select_country: null,
    basic_information: basicInformationForm?.meta['x-jsf-fieldsets'],
    contract_origin: null,
    invoice_schedule: null,
    create_invoice_schedule: createInvoiceScheduleForm?.meta['x-jsf-fieldsets'],
    pricing_plan: null,
    contract_details: contractorOnboardingDetailsForm?.meta['x-jsf-fieldsets'],
    eligibility_questionnaire: null,
    contract_preview: null,
    review: null,
  };

  const stepPresentation: Record<
    StepKeys,
    Record<string, unknown> | null | undefined
  > = {
    select_country: selectCountryForm?.meta?.['x-jsf-presentation'],
    basic_information: basicInformationForm?.meta?.['x-jsf-presentation'],
    contract_origin: contractOriginForm?.meta?.['x-jsf-presentation'],
    invoice_schedule: invoiceScheduleForm?.meta?.['x-jsf-presentation'],
    create_invoice_schedule:
      createInvoiceScheduleForm?.meta?.['x-jsf-presentation'],
    pricing_plan:
      selectContractorSubscriptionForm?.meta?.['x-jsf-presentation'],
    eligibility_questionnaire:
      eligibilityQuestionnaireForm?.meta?.['x-jsf-presentation'],
    contract_details:
      contractorOnboardingDetailsForm?.meta?.['x-jsf-presentation'],
    contract_preview: signatureSchemaForm?.meta?.['x-jsf-presentation'],
    review: null,
  };

  const {
    country,
    basic_information: employmentBasicInformation = {},
    contract_details: employmentContractDetails = {},
  } = employment || {};

  const employmentCountryCode = country?.code;

  const selectCountryInitialValues = useMemo(
    () =>
      getInitialValues(stepFields.select_country, {
        country: internalCountryCode || employmentCountryCode || '',
      }),
    [stepFields.select_country, internalCountryCode, employmentCountryCode],
  );

  // memoize file conversion to avoid re-converting the file on every render
  // noticed performance issues when not doing memoizing individually
  const convertedIr35File = useMemo(() => {
    if (!ir35File?.content) {
      return null;
    }
    return dataURLtoFile(ir35File.content as unknown as string, ir35File.name);
  }, [ir35File?.content, ir35File?.name]);

  const basicInformationInitialValues = useMemo(() => {
    const initialValues = {
      ...onboardingInitialValues,
      ...employmentBasicInformation,
      ir35: employment?.contract_details?.ir_35,
      nationality_status: employment?.contract_details?.nationality,
      ...(convertedIr35File && {
        ir35_sds_file: [convertedIr35File],
      }),
    };

    return getInitialValues(stepFields.basic_information, initialValues);
  }, [
    onboardingInitialValues,
    employmentBasicInformation,
    employment?.contract_details?.ir_35,
    employment?.contract_details?.nationality,
    convertedIr35File,
    stepFields.basic_information,
  ]);

  const contractOriginInitialValues = useMemo(() => {
    const initialValues = {
      ...onboardingInitialValues,
      contract_origin:
        contractOriginMapping[basicInformation?.contract_origin as string] ??
        basicInformation?.contract_origin,
    };
    return getInitialValues(stepFields.contract_origin, initialValues);
  }, [
    stepFields.contract_origin,
    onboardingInitialValues,
    basicInformation?.contract_origin,
  ]);

  const invoiceScheduleInitialValues = useMemo(() => {
    const initialValues = {
      ...onboardingInitialValues,
      // If an existing schedule exists, default to 'schedule' preference
      ...(existingInvoiceSchedule && {
        invoice_schedule_preference: 'schedule',
      }),
    };
    return getInitialValues(stepFields.invoice_schedule, initialValues);
  }, [
    stepFields.invoice_schedule,
    onboardingInitialValues,
    existingInvoiceSchedule,
  ]);

  const createInvoiceScheduleInitialValues = useMemo(
    () =>
      getInitialValues(
        stepFields.create_invoice_schedule,
        createInvoiceScheduleSavedValues,
      ),
    [stepFields.create_invoice_schedule, createInvoiceScheduleSavedValues],
  );

  const contractDetailsInitialValues = useMemo(
    () =>
      getInitialValues(stepFields.contract_details, contractDetailsSavedValues),
    [stepFields.contract_details, contractDetailsSavedValues],
  );

  const contractPreviewInitialValues = useMemo(
    () =>
      getInitialValues(stepFields.contract_preview, contractPreviewSavedValues),
    [stepFields.contract_preview, contractPreviewSavedValues],
  );

  const pricingPlanInitialValues = useMemo(() => {
    const preselectedPricingPlan = {
      subscription: selectedPricingPlan,
    };
    const initialValues = {
      ...preselectedPricingPlan,
      ...onboardingInitialValues,
    };

    return getInitialValues(stepFields.pricing_plan, initialValues);
  }, [stepFields.pricing_plan, onboardingInitialValues, selectedPricingPlan]);

  const eligibilityQuestionnaireInitialValues = useMemo(() => {
    return getInitialValues(
      stepFields.eligibility_questionnaire,
      eligibilityQuestionnaireSavedValues,
    );
  }, [
    stepFields.eligibility_questionnaire,
    eligibilityQuestionnaireSavedValues,
  ]);

  const initialValues = useMemo(() => {
    return {
      select_country: selectCountryInitialValues,
      basic_information: basicInformationInitialValues,
      contract_origin: contractOriginInitialValues,
      invoice_schedule: invoiceScheduleInitialValues,
      create_invoice_schedule: createInvoiceScheduleInitialValues,
      contract_details: contractDetailsInitialValues,
      contract_preview: contractPreviewInitialValues,
      pricing_plan: pricingPlanInitialValues,
      eligibility_questionnaire: eligibilityQuestionnaireInitialValues,
    };
  }, [
    selectCountryInitialValues,
    basicInformationInitialValues,
    contractOriginInitialValues,
    invoiceScheduleInitialValues,
    createInvoiceScheduleInitialValues,
    contractDetailsInitialValues,
    contractPreviewInitialValues,
    pricingPlanInitialValues,
    eligibilityQuestionnaireInitialValues,
  ]);

  const shouldHandleReadOnlyEmployment = Boolean(
    employmentId &&
    isEmploymentReadOnly &&
    stepState.currentStep.name !== 'review',
  );

  const initialLoading =
    isLoadingCountries ||
    isLoadingBasicInformationForm ||
    isLoadingEmployment ||
    isLoadingContractorOnboardingDetailsForm ||
    isLoadingContractorSubscriptions ||
    isLoadingDocumentPreviewForm ||
    isLoadingIR35File ||
    isLoadingContractDocuments ||
    isLoadingEligibilityQuestionnaire ||
    isLoadingCreateInvoiceScheduleForm ||
    isLoadingInvoiceSchedules;

  const isNavigatingToReview = useMemo(() => {
    const isCor = employment?.contractor_type === 'cor';
    const hasContractPreviewFields =
      isCor || stepFields.contract_preview.length > 0;

    return Boolean(
      shouldHandleReadOnlyEmployment &&
      !initialLoading &&
      Boolean(internalContractDocumentId) &&
      stepFields.basic_information.length > 0 &&
      stepFields.contract_details.length > 0 &&
      hasContractPreviewFields,
    );
  }, [
    shouldHandleReadOnlyEmployment,
    initialLoading,
    internalContractDocumentId,
    stepFields.basic_information.length,
    stepFields.contract_details.length,
    stepFields.contract_preview.length,
    employment?.contractor_type,
  ]);

  useEffect(() => {
    if (isNavigatingToReview) {
      fieldsMetaRef.current = {
        select_country: prettifyFormValues(
          selectCountryInitialValues,
          stepFields.select_country,
          { skipMoneyConversion: true },
        ),
        basic_information: prettifyFormValues(
          basicInformationInitialValues,
          stepFields.basic_information,
          { skipMoneyConversion: true },
        ),
        contract_origin: {},
        invoice_schedule: {},
        create_invoice_schedule: {},
        contract_details: prettifyFormValues(
          contractDetailsInitialValues,
          stepFields.contract_details,
          { skipMoneyConversion: true },
        ),
        contract_preview: prettifyFormValues(
          contractPreviewInitialValues,
          stepFields.contract_preview,
          { skipMoneyConversion: true },
        ),
        pricing_plan: prettifyFormValues(
          pricingPlanInitialValues,
          stepFields.pricing_plan,
          { skipMoneyConversion: true },
        ),
        eligibility_questionnaire: prettifyFormValues(
          eligibilityQuestionnaireInitialValues,
          stepFields.eligibility_questionnaire,
          { skipMoneyConversion: true },
        ),
      };

      setStepValues({
        select_country: selectCountryInitialValues,
        basic_information: basicInformationInitialValues,
        contract_origin: {},
        invoice_schedule: {},
        create_invoice_schedule: {},
        contract_details: contractDetailsInitialValues,
        contract_preview: contractPreviewInitialValues,
        pricing_plan: pricingPlanInitialValues,
        eligibility_questionnaire: eligibilityQuestionnaireInitialValues,
        review: {},
      });
      goToStep('review');
    }
  }, [
    isNavigatingToReview,
    goToStep,
    selectCountryInitialValues,
    basicInformationInitialValues,
    contractDetailsInitialValues,
    setStepValues,
    stepFields.select_country,
    stepFields.basic_information,
    stepFields.contract_details,
    stepFields.pricing_plan,
    pricingPlanInitialValues,
    stepFields.contract_preview,
    contractPreviewInitialValues,
    stepFields.eligibility_questionnaire,
    eligibilityQuestionnaireInitialValues,
  ]);

  const goTo = (step: StepKeys) => {
    goToStep(step);
  };

  const parseFormValues = async (values: FieldValues) => {
    if (selectCountryForm && stepState.currentStep.name === 'select_country') {
      return await parseSelectCountryValues(values);
    }

    if (
      basicInformationForm &&
      stepState.currentStep.name === 'basic_information'
    ) {
      return await parseJSFToValidate(values, basicInformationForm?.fields, {
        isPartialValidation: false,
      });
    }

    if (
      contractorOnboardingDetailsForm &&
      stepState.currentStep.name === 'contract_details'
    ) {
      return await parseContractDetailsValues(values);
    }

    if (
      signatureSchemaForm &&
      stepState.currentStep.name === 'contract_preview'
    ) {
      return await parseSignatureValues(values);
    }

    if (
      selectContractorSubscriptionForm &&
      stepState.currentStep.name === 'pricing_plan'
    ) {
      return await parseSubscriptionFormValues(values);
    }

    if (
      eligibilityQuestionnaireForm &&
      stepState.currentStep.name === 'eligibility_questionnaire'
    ) {
      return await parseEligibilityQuestionnaireValues(values);
    }

    if (
      contractOriginForm &&
      stepState.currentStep.name === 'contract_origin'
    ) {
      return await parseContractOriginValues(values);
    }

    if (
      invoiceScheduleForm &&
      stepState.currentStep.name === 'invoice_schedule'
    ) {
      return await parseInvoiceScheduleValues(values);
    }

    if (
      createInvoiceScheduleForm &&
      stepState.currentStep.name === 'create_invoice_schedule'
    ) {
      return await parseCreateInvoiceScheduleValues(values);
    }

    return {};
  };

  async function onSubmit(values: FieldValues) {
    const currentStepName = stepState.currentStep.name;
    const parsedValues = await parseFormValues(values);

    if (currentStepName in fieldsMetaRef.current) {
      fieldsMetaRef.current[
        currentStepName as keyof typeof fieldsMetaRef.current
      ] = prettifyFormValues(parsedValues, stepFields[currentStepName]);
    }
    switch (stepState.currentStep.name) {
      case 'select_country': {
        setInternalCountryCode(parsedValues.country);
        return Promise.resolve({ data: { countryCode: parsedValues.country } });
      }
      case 'basic_information': {
        const isEmploymentNotLoaded =
          !internalEmploymentId && internalCountryCode;
        const hasChangedCountry =
          internalEmploymentId &&
          internalCountryCode &&
          employment?.country &&
          employment?.country.code !== internalCountryCode;

        if (isEmploymentNotLoaded || hasChangedCountry) {
          const basicInformationParsedValues = omit(
            parsedValues,
            'nationality_status',
            'ir35',
            'ir35_sds_file',
          );
          const basicInformationPayload: EmploymentCreateParams = {
            basic_information: basicInformationParsedValues,
            type: 'contractor',
            country_code: internalCountryCode,
            external_id: externalId,
            partner_external_id: partnerExternalId,
          };
          const response = await createEmploymentMutationAsync(
            basicInformationPayload,
          );
          const employmentId = response?.data?.employment?.id;
          if (!employmentId) {
            throw createStructuredError('Employment ID not found');
          }

          await updateUKandSaudiFieldsMutation({
            employmentId: employmentId as string,
          });

          // Only update state (triggers queries with fully consistent backend state) if not caused a bug
          // if one of the updateUKandSaudiFieldsMutation fails with a 422 for example
          setInternalEmploymentId(employmentId);

          return response;
        } else if (internalEmploymentId) {
          const basicInformationParsedValues = omit(
            parsedValues,
            'nationality_status',
            'ir35',
            'ir35_sds_file',
          );

          const usableContractDocument =
            getUsableContractDocument(contractDocuments);
          const hasExtraFields = Boolean(
            parsedValues.ir35 || parsedValues.nationality_status,
          );
          if (
            hasExtraFields &&
            (!usableContractDocument ||
              (await haveDocumentExtraFieldsChanged(
                parsedValues,
                employment?.contract_details,
                convertedIr35File,
              )))
          ) {
            await updateUKandSaudiFieldsMutation({
              employmentId: internalEmploymentId,
              contractDocumentId: isContractDocumentSigned(
                usableContractDocument,
              )
                ? undefined
                : usableContractDocument?.id,
            });
            await refetchContractDocuments();
          }
          return updateEmploymentMutationAsync({
            employmentId: internalEmploymentId,
            basic_information: basicInformationParsedValues,
            external_id: externalId,
            partner_external_id: partnerExternalId,
          });
        }

        return;
      }
      case 'contract_details': {
        const {
          services_and_deliverables_ai_warning:
            _servicesAndDeliverablesAiWarning,
          services_and_deliverables_error_skippable:
            _servicesAndDeliverablesErrorSkippable,
          ...contractDetailsData
        } = parsedValues;

        const shouldSkipAiChecks =
          fieldValues.services_and_deliverables_error_skippable === true;
        const payload: CreateContractDocument = {
          contract_document: contractDetailsData,
          skip_ai_checks: shouldSkipAiChecks,
        };

        const usableContractDocument =
          getUsableContractDocument(contractDocuments);

        const hasExtraDocumentFields =
          internalCountryCode === 'GBR' ||
          isNationalityCountryCode(internalCountryCode ?? '');
        const hasSavedContractDetails =
          Object.keys(employmentContractDetails ?? {}).length > 0;
        const savedInSession =
          savedContractDetailsRef.current?.contractDocumentId ===
          usableContractDocument?.id
            ? savedContractDetailsRef.current?.values
            : undefined;
        const savedContractDetails =
          savedInSession ??
          (hasSavedContractDetails &&
          (!hasExtraDocumentFields ||
            isContractDocumentSigned(usableContractDocument))
            ? getInitialValues(
                stepFields.contract_details,
                employmentContractDetails,
              )
            : undefined);
        if (
          usableContractDocument &&
          savedContractDetails &&
          equal(
            omit(
              values,
              'services_and_deliverables_ai_warning',
              'services_and_deliverables_error_skippable',
            ),
            omit(
              savedContractDetails,
              'services_and_deliverables_ai_warning',
              'services_and_deliverables_error_skippable',
            ),
          )
        ) {
          setInternalContractDocumentId(usableContractDocument.id);
          return {
            data: { contract_document: { id: usableContractDocument.id } },
          };
        }

        setIsSavingContractDetails(true);
        try {
          const createContractDocument = () =>
            createContractorContractDocumentMutationAsync({
              employmentId: internalEmploymentId as string,
              payload,
            });
          let response;
          if (usableContractDocument) {
            try {
              response = await updateContractorContractDocumentMutationAsync({
                employmentId: internalEmploymentId as string,
                contractDocumentId: usableContractDocument.id,
                payload,
              });
            } catch (updateError) {
              if (
                !isMutationError(updateError) ||
                updateError.response?.status !== 422 ||
                extractAiValidationError(updateError)
              ) {
                throw updateError;
              }
              response = await createContractDocument();
            }
          } else {
            response = await createContractDocument();
          }
          const contractDocumentId = response?.data?.contract_document?.id;
          if (!contractDocumentId) {
            throw createStructuredError('Contract document ID not found');
          }
          setInternalContractDocumentId(contractDocumentId);
          await refetchContractDocuments();
          if (contractDocumentId === internalContractDocumentId) {
            await refetchDocumentPreviewForm();
          }
          const savedInvoiceSchedule =
            stepState.values?.create_invoice_schedule;
          if (
            !existingInvoiceSchedule &&
            savedInvoiceSchedule &&
            Object.keys(savedInvoiceSchedule).length > 0
          ) {
            setStepValues({
              ...stepState.values,
              create_invoice_schedule: syncInvoiceSchedulePrefill(
                savedInvoiceSchedule,
                getInvoiceSchedulePrefill(submittedContractDetailsRef.current),
                getInvoiceSchedulePrefill(values),
              ),
            } as Record<StepKeys, FieldValues>);
          }
          submittedContractDetailsRef.current = values;
          savedContractDetailsRef.current = {
            contractDocumentId,
            values,
          };

          return response;
        } catch (error) {
          const aiError = extractAiValidationError(error);
          if (aiError) {
            const isContractorOfRecord =
              selectedPricingPlan === corProductIdentifier;
            setFieldValues({
              ...values,
              services_and_deliverables_ai_warning:
                transformAiErrorResponse(isContractorOfRecord),
              services_and_deliverables_error_skippable: aiError.skippable,
            });
          }

          throw error;
        } finally {
          setIsSavingContractDetails(false);
        }
      }

      case 'contract_preview': {
        if (hasCompanySignedContract) {
          return Promise.resolve({
            data: {
              contract_document: {
                id: internalContractDocumentId,
              },
            },
          });
        }
        const response = await signContractDocumentMutationAsync({
          employmentId: internalEmploymentId as string,
          contractDocumentId: internalContractDocumentId as string,
          payload: {
            signature: parsedValues.signature,
          },
        });
        await refetchDocumentPreviewForm();
        return response;
      }
      case 'pricing_plan': {
        if (values.subscription === eorProductIdentifier) {
          // EOR selection - no API call needed at this step
          return Promise.resolve({
            data: {
              subscription: values.subscription,
            },
          });
        }
        // If there are no available contractor subscriptions, throw an error
        if (filteredContractorSubscriptions.length === 0) {
          throw createStructuredError('No available subscriptions.');
        }

        if (
          !values.subscription &&
          filteredContractorSubscriptions.length > 0
        ) {
          throw createStructuredError('Please select a subscription plan.');
        }

        const blockedProductsEligibility = [
          corProductIdentifier,
          contractorPlusProductIdentifier,
        ];

        if (
          isEligibilityQuestionnaireBlocked &&
          blockedProductsEligibility.includes(values.subscription)
        ) {
          throw createStructuredError(
            `This individual is not eligible for ${
              CONTRACT_PRODUCT_TITLES[
                values.subscription as keyof typeof CONTRACT_PRODUCT_TITLES
              ]
            }.`,
          );
        }

        if (
          hasEligibilityQuestionnaireSubmitted &&
          values.subscription !== corProductIdentifier
        ) {
          try {
            await deleteContractorCorSubscriptionMutationAsync({
              employmentId: internalEmploymentId as string,
            });
            await refetchContractorSubscriptions();
          } catch (error) {
            if ((error as $TSFixMe)?.response?.status !== 404) {
              throw error;
            }
            // Still refetch to update the UI state
            await refetchContractorSubscriptions();
          }
        }

        if (values.subscription == contractorStandardProductIdentifier) {
          return manageContractorSubscriptionMutationAsync({
            employmentId: internalEmploymentId as string,
            payload: {
              operation: 'downgrade',
            },
          });
        } else if (values.subscription == contractorPlusProductIdentifier) {
          return manageContractorSubscriptionMutationAsync({
            employmentId: internalEmploymentId as string,
            payload: {
              operation: 'upgrade',
            },
          });
        } else if (values.subscription == corProductIdentifier) {
          if (
            hasEligibilityQuestionnaireSubmitted &&
            employment?.contractor_type !== 'cor'
          ) {
            return manageContractorCorSubscriptionMutationAsync({
              employmentId: internalEmploymentId as string,
            });
          } else {
            return Promise.resolve({
              data: { subscription: values.subscription },
            });
          }
        }

        throw createStructuredError('invalid selection');
      }

      case 'contract_origin': {
        // provided_by_remote -> remote_contract to maintain retrocompatibility with the backend
        // provided_by_remote doesn't exist in the backend, so we need to map it to remote_contract
        const contractOrigin: $TSFixMe =
          contractOriginToBackend[parsedValues.contract_origin] ??
          parsedValues.contract_origin;
        const templateType =
          parsedValues.contract_origin === 'provided_by_customer'
            ? 'contractor_agreement'
            : 'contractor_services_agreement';
        if (basicInformation?.contract_origin !== contractOrigin) {
          setIsSavingContractOrigin(true);
          try {
            await setContractOriginMutationAsync({
              employmentId: internalEmploymentId as string,
              contractOrigin,
              templateType,
            });
            // Refetch basic information to get the updated contract_origin from server
            await refetchBasicInformation();
            const {
              data: refreshedContractDocuments,
              isError: isContractDocumentsRefreshError,
            } = await refetchContractDocuments();
            if (isContractDocumentsRefreshError) {
              throw createStructuredError(
                'Could not load the updated contract document',
              );
            }
            setInternalContractDocumentId(
              getLatestContractDocument(refreshedContractDocuments)?.id,
            );
          } finally {
            setIsSavingContractOrigin(false);
          }
        }

        return {
          data: { contractOrigin: values.contract_origin },
        };
      }

      case 'invoice_schedule': {
        updateCreateInvoiceScheduleVisibility(
          values.invoice_schedule_preference,
        );

        return {
          data: {
            invoiceSchedulePreference: values.invoice_schedule_preference,
          },
        };
      }

      case 'create_invoice_schedule': {
        if (!internalEmploymentId) {
          throw createStructuredError('Employment ID is required');
        }

        // Use update if we have an existing schedule, otherwise create
        if (existingInvoiceSchedule?.id) {
          const response = await updateInvoiceScheduleMutationAsync({
            scheduleId: existingInvoiceSchedule.id,
            values: parsedValues,
          });
          await refetchInvoiceSchedule();
          return response;
        }

        const response = await createInvoiceScheduleMutationAsync({
          payload: buildCreateInvoiceSchedulePayload(
            internalEmploymentId,
            parsedValues,
          ),
        });

        const failures = response?.data?.failures;
        if (failures && failures.length > 0) {
          throw createStructuredError('Failed to create invoice schedule');
        }

        await refetchInvoiceSchedule();
        return response;
      }

      case 'eligibility_questionnaire': {
        try {
          const response = await createEligibilityQuestionnaireMutationAsync({
            employmentId: internalEmploymentId as string,
            payload: parsedValues,
          });

          const isEligibilityQuestionnaireBlocked = response?.data?.is_blocking;

          if (isEligibilityQuestionnaireBlocked) {
            setIncludeEligibilityQuestionnaire(false);
            setPendingNavigationStep('pricing_plan');
            throw createStructuredError(
              'This individual is not eligible for Contractor of Record.',
            );
          }

          return await manageContractorCorSubscriptionMutationAsync({
            employmentId: internalEmploymentId as string,
          });
        } finally {
          // Always refetch to keep state in sync, even on error
          await refetchContractorSubscriptions();
        }
      }

      default: {
        throw createStructuredError('Invalid step state');
      }
    }
  }

  const markContractAsReviewed = () => {
    // Notify parent to sync form state
    onContractReviewedRef.current?.();
  };

  const skipInvoiceSchedule = async () => {
    if (!existingInvoiceSchedule?.id) {
      throw createStructuredError('No invoice schedule to skip');
    }

    await skipInvoiceScheduleMutationAsync({
      scheduleId: existingInvoiceSchedule.id,
    });
    await refetchInvoiceSchedule();
    setIncludeCreateInvoiceSchedule(false);
    setStepValues({
      ...stepState.values,
      invoice_schedule: {},
      create_invoice_schedule: {},
    } as Record<StepKeys, FieldValues>);
    goToStep('invoice_schedule');
  };

  const previewContractorInvoice = async (values: FieldValues) => {
    if (!internalEmploymentId) {
      throw createStructuredError('Employment ID is required');
    }

    // fieldValues are the raw, unparsed form values (e.g. money fields still
    // in display units) — run them through the same parsing/type-coercion
    // pipeline a real submit would use before building the preview payload.
    const parsedValues = await parseFormValues(values);

    const response = await previewContractorInvoiceMutationAsync({
      employmentId: internalEmploymentId,
      values: parsedValues,
    });

    return selectContractorInvoicePreview(response);
  };

  const handleNextStep = () => {
    if (internalEmploymentId) {
      refetchEmployment();
    }
    nextStep();
  };

  const handleValidation = useCallback(
    async (values: FieldValues): Promise<ValidationResult | null> => {
      if (
        selectCountryForm &&
        stepState.currentStep.name === 'select_country'
      ) {
        return handleSelectCountryValidation(values);
      }

      if (
        basicInformationForm &&
        stepState.currentStep.name === 'basic_information'
      ) {
        const parsedValues = await parseJSFToValidate(
          values,
          basicInformationForm?.fields,
          { isPartialValidation: false },
        );
        return basicInformationForm?.handleValidation(parsedValues);
      }

      if (
        contractorOnboardingDetailsForm &&
        stepState.currentStep.name === 'contract_details'
      ) {
        return handleContractDetailsValidation(values);
      }

      if (
        signatureSchemaForm &&
        stepState.currentStep.name === 'contract_preview'
      ) {
        return handleSignatureValidation(values);
      }

      if (
        selectContractorSubscriptionForm &&
        stepState.currentStep.name === 'pricing_plan'
      ) {
        return handleSubscriptionValidation(values);
      }

      if (
        eligibilityQuestionnaireForm &&
        stepState.currentStep.name === 'eligibility_questionnaire'
      ) {
        return handleEligibilityQuestionnaireValidation(values);
      }

      if (
        contractOriginForm &&
        stepState.currentStep.name === 'contract_origin'
      ) {
        return handleContractOriginValidation(values);
      }

      if (
        invoiceScheduleForm &&
        stepState.currentStep.name === 'invoice_schedule'
      ) {
        return handleInvoiceScheduleValidation(values);
      }

      if (
        createInvoiceScheduleForm &&
        stepState.currentStep.name === 'create_invoice_schedule'
      ) {
        return handleCreateInvoiceScheduleValidation(values);
      }

      return null;
    },
    [
      stepState.currentStep.name,
      selectCountryForm,
      handleSelectCountryValidation,
      basicInformationForm,
      contractorOnboardingDetailsForm,
      handleContractDetailsValidation,
      signatureSchemaForm,
      handleSignatureValidation,
      selectContractorSubscriptionForm,
      handleSubscriptionValidation,
      eligibilityQuestionnaireForm,
      handleEligibilityQuestionnaireValidation,
      contractOriginForm,
      handleContractOriginValidation,
      invoiceScheduleForm,
      handleInvoiceScheduleValidation,
      createInvoiceScheduleForm,
      handleCreateInvoiceScheduleValidation,
    ],
  );

  const checkFieldUpdates = useCallback(
    async (values: FieldValues) => {
      setFieldValues(values);
      if (stepState.currentStep.name === 'select_country') {
        await onSelectCountryValuesChange(values);
      }
      if (stepState.currentStep.name === 'pricing_plan') {
        await onSubscriptionValuesChange(values);
      }
      if (stepState.currentStep.name === 'contract_details') {
        await onContractDetailsValuesChange(values);
      }
      if (stepState.currentStep.name === 'contract_preview') {
        await onSignatureValuesChange(values);
      }
      if (stepState.currentStep.name === 'eligibility_questionnaire') {
        await onEligibilityQuestionnaireValuesChange(values);
      }
      if (stepState.currentStep.name === 'contract_origin') {
        await onContractOriginValuesChange(values);
      }
      if (stepState.currentStep.name === 'invoice_schedule') {
        updateCreateInvoiceScheduleVisibility(
          values.invoice_schedule_preference,
        );
        await onInvoiceScheduleValuesChange(values);
      }
      if (stepState.currentStep.name === 'create_invoice_schedule') {
        await onCreateInvoiceScheduleValuesChange(values);
      }
    },
    [
      setFieldValues,
      stepState.currentStep.name,
      onSelectCountryValuesChange,
      onSubscriptionValuesChange,
      onContractDetailsValuesChange,
      onSignatureValuesChange,
      onEligibilityQuestionnaireValuesChange,
      onContractOriginValuesChange,
      onInvoiceScheduleValuesChange,
      onCreateInvoiceScheduleValuesChange,
      updateCreateInvoiceScheduleVisibility,
    ],
  );

  const isLoading = initialLoading || shouldHandleReadOnlyEmployment;

  return {
    /**
     * Loading state indicating if the flow is loading data
     */
    isLoading,

    /**
     * Current state of the form fields for the current step.
     */
    fieldValues,

    /**
     * Current step state containing the current step and total number of steps
     */
    stepState,

    /**
     * Function to update the current form field values
     * @param values - New form values to set
     */
    checkFieldUpdates,

    /**
     * Function to mark the contract as reviewed
     * @param values - New form values to check
     * @returns {boolean}
     */
    markContractAsReviewed,

    /**
     * The existing invoice schedule for the current employment, if any.
     */
    existingInvoiceSchedule,

    /**
     * Skips (cancels) the existing invoice schedule and returns to the
     * invoice_schedule step.
     * @returns {Promise<void>}
     */
    skipInvoiceSchedule,

    /**
     * Whether a skip-invoice-schedule request is in flight.
     */
    isSkippingInvoiceSchedule: skipInvoiceScheduleMutation.isPending,

    /**
     * Previews a contractor invoice as a draft PDF from the given (typically
     * unsaved) form values, without persisting anything.
     * @param values - Form values to build the preview from
     * @returns {Promise<{name: string; content: string} | undefined>}
     */
    previewContractorInvoice,

    /**
     * Whether a preview-contractor-invoice request is in flight.
     */
    isPreviewingInvoiceSchedule: previewContractorInvoiceMutation.isPending,

    /**
     * Function to handle going back to the previous step
     * @returns {void}
     */
    back: previousStep,

    /**
     * Function to handle going to the next step
     * @returns {void}
     */
    next: handleNextStep,

    /**
     * Function to handle going to a specific step
     * @param step The step to go to.
     * @returns {void}
     */
    goTo: goTo,

    /**
     * Function to handle form submission
     * @param values - Form values to submit
     * @returns Promise resolving to the mutation result
     */
    onSubmit,

    /**
     * Array of form fields from the onboarding schema
     */
    fields: stepFields[stepState.currentStep.name],

    /**
     * Fields metadata for each step
     */
    meta: {
      fields: fieldsMetaRef.current,
      fieldsets: stepFieldsWithFlatFieldsets[stepState.currentStep.name],
      presentation: stepPresentation[stepState.currentStep.name],
    },

    /**
     * Function to parse form values before submission
     * @param values - Form values to parse
     * @returns Parsed form values
     */
    parseFormValues,

    /**
     * Indicates whether AI validation errors can be skipped (user can continue at their own risk).
     * True when there's a skippable AI validation error on services_and_deliverables field.
     * @returns {boolean}
     */
    canSkipAiValidation:
      fieldValues.services_and_deliverables_error_skippable === true,

    /**
     * Function to validate form values against the onboarding schema
     * @param values - Form values to validate
     * @returns Validation result or null if no schema is available
     */
    handleValidation,

    /**
     * Initial form values
     */
    initialValues,

    /**
     * Employment id
     */
    employmentId: internalEmploymentId,

    /**
     * Function to refetch the employment data
     * @returns {void}
     */
    refetchEmployment: refetchEmployment,

    /**
     * Loading state indicating if the onboarding mutation is in progress
     */
    isSubmitting:
      createEmploymentMutation.isPending ||
      updateEmploymentMutation.isPending ||
      createContractorContractDocumentMutation.isPending ||
      updateContractorContractDocumentMutation.isPending ||
      signContractDocumentMutation.isPending ||
      manageContractorSubscriptionMutation.isPending ||
      uploadFileMutation.isPending ||
      createEligibilityQuestionnaireMutation.isPending ||
      manageContractorCorSubscriptionMutation.isPending ||
      deleteContractorCorSubscriptionMutation.isPending ||
      setContractOriginMutation.isPending ||
      isSavingContractOrigin ||
      isSavingContractDetails ||
      createInvoiceScheduleMutation.isPending ||
      updateInvoiceScheduleMutation.isPending,

    /**
     * Document preview PDF data
     */
    documentPreviewPdf,

    /**
     * let's the user know if the company can invite employees
     * @returns {boolean}
     */
    canInvite,

    /**
     * let's the user know that the employment cannot be edited, happens when employment.status is invited
     * @returns {boolean}
     */
    isEmploymentReadOnly,
    /**
     * let's the user know if the employment is invited or not
     * @returns {'invited' | 'not_invited'}
     */
    invitedStatus,

    /**
     * Employment data
     * @returns {Employment}
     */
    employment,

    /**
     * Default legal entity
     * @returns {CompanyLegalEntity}
     */
    defaultLegalEntity,

    /**
     * Whether the company needs to complete KYB verification before contractors can be paid.
     * Use this to show a company verification nudge banner on the review step.
     */
    needsCompanyVerification:
      openTasks?.some((a) => a.type === 'verify_company') ?? false,

    /**
     * Whether the company needs to set up Remote Payments.
     * Use this to show a Remote Payments setup nudge banner on the review step.
     */
    needsRemotePaymentsSetup:
      openTasks?.some((a) => a.type === 'setup_remote_payments') ?? false,

    /**
     * Steps array
     * @returns {Array<{name: string, index: number, visible: boolean, label: string}>}
     */
    steps: stepsArray,
  };
};
