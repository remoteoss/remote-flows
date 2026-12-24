import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import { useQuery } from '@tanstack/react-query';
import { FieldValues } from 'react-hook-form';
import { getInitialValues } from '@remoteoss/remote-flows-core';
import {
  Fields,
  ValidationResult,
} from '@remoteoss/remote-json-schema-form-kit';
import { Client } from '@/src/client/client';
import { useEmploymentQuery } from '@/src/common/api/employment';
import { useContractorContractDetailsSchema } from '@/src/common/api/contractor-contract-details';
import {
  contractDocumentsOptions,
  useCreateContractorContractDocument,
  useGetShowContractDocument,
  useHasCompanySignedContract,
  useSignContractDocument,
} from '@/src/common/contract-documents/api';
import { corProductIdentifier } from '@/src/common/contract-documents/constants';
import { signatureSchema } from '@/src/common/contract-documents/json-schemas/signature';
import {
  buildContractDetailsJsfModify,
  buildContractPreviewJsfModify,
} from '@/src/common/contract-documents/jsfModify';
import {
  extractAiValidationError,
  transformAiErrorResponse,
} from '@/src/common/contract-documents/utils';
import { useDeepStable } from '@/src/common/hooks';
import { useHeadlessForm } from '@/src/common/useHeadlessForm';
import { useClient } from '@/src/context';
import {
  ContractDocumentContractDetailsPayload,
  ContractDocumentContractPreviewPayload,
  ContractDocumentStepKeys,
  UseContractDocumentOptions,
} from '@/src/flows/ContractDocument/types';
import {
  getProductIdentifier,
  STEPS,
  STEPS_ARRAY,
} from '@/src/flows/ContractDocument/utils';
import { useStepState } from '@/src/flows/useStepState';
import { mutationToPromise } from '@/src/lib/mutations';
import { createStructuredError, prettifyFormValues } from '@/src/lib/utils';
import { NestedMeta } from '@/src/types/remoteFlows';

/**
 * Headless hook powering the standalone contract-document flow: the contract details and
 * contract preview screens of contractor onboarding, mountable on their own for the
 * contractor named by `employmentId`.
 */
const getSteps = () => STEPS;

export const useContractDocument = ({
  employmentId,
  options,
}: UseContractDocumentOptions) => {
  const { client } = useClient();
  const {
    fieldValues,
    setFieldValues,
    stepState,
    nextStep,
    previousStep,
    goToStep,
  } = useStepState<ContractDocumentStepKeys>(getSteps);
  const [createdContractDocumentId, setCreatedContractDocumentId] = useState<
    string | undefined
  >(undefined);
  const [
    hasOpenedExistingContractDocument,
    setHasOpenedExistingContractDocument,
  ] = useState(false);
  const fieldsMetaRef = useRef<{
    contract_details: NestedMeta;
    contract_preview: NestedMeta;
  }>({
    contract_details: {},
    contract_preview: {},
  });
  const isContractDetailsStep =
    stepState.currentStep.name === 'contract_details';
  const isContractPreviewStep =
    stepState.currentStep.name === 'contract_preview';

  const {
    data: employment,
    isLoading: isLoadingEmployment,
    isSuccess: hasEmploymentResponse,
    error: employmentQueryError,
  } = useEmploymentQuery({
    employmentId,
    queryParams: { exclude_files: true },
    enabled: Boolean(employmentId),
  });
  const employmentError =
    employmentQueryError ??
    (hasEmploymentResponse && !employment
      ? new Error('Failed to fetch employment')
      : null);

  const { data: contractDocuments, isLoading: isLoadingContractDocuments } =
    useQuery({
      ...contractDocumentsOptions(client as Client, employmentId),
      enabled: Boolean(employmentId),
      select: ({ data }) => data.data.contract_documents,
    });

  const existingContractDocumentId = contractDocuments?.[0]?.id;
  const contractDocumentId =
    createdContractDocumentId ?? existingContractDocumentId;

  const isOpeningExistingContractDocument =
    Boolean(existingContractDocumentId) && !hasOpenedExistingContractDocument;

  const {
    data: documentPreviewPdf,
    isLoading: isLoadingDocumentPreviewPdf,
    error: documentPreviewPdfError,
    refetch: refetchDocumentPreviewPdf,
  } = useGetShowContractDocument({
    employmentId,
    contractDocumentId: contractDocumentId as string,
    options: { queryOptions: { enabled: Boolean(contractDocumentId) } },
  });

  const { hasCompanySignedContract } = useHasCompanySignedContract({
    employmentId,
    contractDocumentId: contractDocumentId as string,
    options: { queryOptions: { enabled: Boolean(contractDocumentId) } },
  });

  const countryCode = employment?.country?.code;
  const productIdentifier = getProductIdentifier(employment?.contractor_type);
  const isContractorOfRecord = productIdentifier === corProductIdentifier;

  const contractDetailsSavedValues = useMemo(
    () => ({
      ...employment?.contract_details,
      service_duration: {
        ...(employment?.contract_details?.service_duration as object),
        provisional_start_date: format(new Date(), 'yyyy-MM-dd'),
      },
    }),
    [employment?.contract_details],
  );

  const stableContractDetailsJsfModify = useDeepStable(
    options?.jsfModify?.contract_details,
  );
  const contractDetailsJsfModify = useMemo(
    () =>
      buildContractDetailsJsfModify(
        stableContractDetailsJsfModify,
        undefined,
        productIdentifier,
        isContractorOfRecord,
      ),
    [stableContractDetailsJsfModify, productIdentifier, isContractorOfRecord],
  );

  const {
    data: contractDetailsForm,
    isLoading: isLoadingContractDetailsForm,
    error: contractDetailsFormError,
    handleValidation: handleContractDetailsValidation,
    onValuesChange: onContractDetailsValuesChange,
    parseFormValues: parseContractDetailsFormValues,
  } = useContractorContractDetailsSchema({
    countryCode: countryCode as string,
    employmentId,
    initialValues: contractDetailsSavedValues,
    options: {
      queryOptions: { enabled: Boolean(countryCode) },
      jsfModify: contractDetailsJsfModify,
    },
  });

  const contractDetailsFields = useMemo(
    () => (contractDetailsForm?.fields ?? []) as Fields,
    [contractDetailsForm?.fields],
  );

  const contractPreviewSavedValues = useMemo(() => {
    const companySignatory =
      documentPreviewPdf?.contract_document?.signatories?.find(
        (signatory) => signatory.type === 'company',
      );
    return {
      signature: companySignatory?.signature,
      ...((hasCompanySignedContract ||
        Boolean(companySignatory?.signature)) && {
        review_completed: true,
      }),
    };
  }, [documentPreviewPdf, hasCompanySignedContract]);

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
    form: signatureForm,
    handleValidation: handleSignatureValidation,
    onValuesChange: onSignatureValuesChange,
    parseFormValues: parseSignatureValues,
  } = useHeadlessForm({
    schema: signatureSchema,
    initialValues: contractPreviewSavedValues,
    options: { jsfModify: contractPreviewJsfModify },
    strategy: 'buildOnce',
  });

  const signatureFields = useMemo(
    () => (signatureForm?.fields ?? []) as Fields,
    [signatureForm?.fields],
  );

  const isExistingContractDocumentReady =
    signatureFields.length > 0 &&
    Boolean(documentPreviewPdf || documentPreviewPdfError);

  useEffect(() => {
    if (isOpeningExistingContractDocument && isExistingContractDocumentReady) {
      setHasOpenedExistingContractDocument(true);
      goToStep('contract_preview');
    }
  }, [
    isOpeningExistingContractDocument,
    isExistingContractDocumentReady,
    goToStep,
  ]);

  const contractDetailsInitialValues = useMemo(
    () => getInitialValues(contractDetailsFields, contractDetailsSavedValues),
    [contractDetailsFields, contractDetailsSavedValues],
  );

  const contractPreviewInitialValues = useMemo(
    () => getInitialValues(signatureFields, contractPreviewSavedValues),
    [signatureFields, contractPreviewSavedValues],
  );

  const createContractDocumentMutation = useCreateContractorContractDocument();
  const { mutateAsyncOrThrow: createContractDocument } = mutationToPromise(
    createContractDocumentMutation,
  );
  const signContractDocumentMutation = useSignContractDocument();
  const { mutateAsyncOrThrow: signContractDocument } = mutationToPromise(
    signContractDocumentMutation,
  );

  const latestFieldValuesRef = useRef(fieldValues);
  useEffect(() => {
    latestFieldValuesRef.current = fieldValues;
  }, [fieldValues]);

  const checkFieldUpdates = useCallback(
    (values: FieldValues) => {
      latestFieldValuesRef.current = values;
      setFieldValues(values);
      if (isContractPreviewStep) {
        void onSignatureValuesChange(values);
      } else {
        void onContractDetailsValuesChange(values);
      }
    },
    [
      setFieldValues,
      isContractPreviewStep,
      onSignatureValuesChange,
      onContractDetailsValuesChange,
    ],
  );

  const markContractAsReviewed = useCallback(() => {
    const nextValues = {
      ...latestFieldValuesRef.current,
      review_completed: true,
    };
    latestFieldValuesRef.current = nextValues;
    setFieldValues(nextValues);
    void onSignatureValuesChange(nextValues);
  }, [setFieldValues, onSignatureValuesChange]);

  const handleValidation = useCallback(
    async (values: FieldValues): Promise<ValidationResult | null> => {
      if (isContractPreviewStep) {
        return handleSignatureValidation(values);
      }
      return handleContractDetailsValidation(values);
    },
    [
      isContractPreviewStep,
      handleSignatureValidation,
      handleContractDetailsValidation,
    ],
  );

  const parseContractDetails = useCallback(
    (values: FieldValues) => parseContractDetailsFormValues(values),
    [parseContractDetailsFormValues],
  );

  const buildPayload = useCallback(
    (parsedValues: FieldValues): ContractDocumentContractDetailsPayload => {
      const {
        services_and_deliverables_ai_warning: _aiWarning,
        services_and_deliverables_error_skippable: _errorSkippable,
        ...contractDetails
      } = parsedValues;

      return {
        contract_document: contractDetails,
        skip_ai_checks:
          fieldValues.services_and_deliverables_error_skippable === true,
      };
    },
    [fieldValues.services_and_deliverables_error_skippable],
  );

  const parseFormValues = useCallback(
    async (
      values: FieldValues,
    ): Promise<
      | ContractDocumentContractDetailsPayload
      | ContractDocumentContractPreviewPayload
    > => {
      if (isContractPreviewStep) {
        const { signature } = await parseSignatureValues(values);
        return { signature };
      }
      return buildPayload(await parseContractDetails(values));
    },
    [
      isContractPreviewStep,
      parseSignatureValues,
      buildPayload,
      parseContractDetails,
    ],
  );

  const signContract = useCallback(
    async (values: FieldValues) => {
      const parsedValues = await parseSignatureValues(values);
      fieldsMetaRef.current.contract_preview = prettifyFormValues(
        parsedValues,
        signatureFields,
      );

      if (hasCompanySignedContract) {
        return { data: { contract_document: { id: contractDocumentId } } };
      }

      const response = await signContractDocument({
        employmentId,
        contractDocumentId: contractDocumentId as string,
        payload: { signature: parsedValues.signature },
      });
      await refetchDocumentPreviewPdf();
      return response;
    },
    [
      parseSignatureValues,
      signatureFields,
      hasCompanySignedContract,
      contractDocumentId,
      signContractDocument,
      employmentId,
      refetchDocumentPreviewPdf,
    ],
  );

  const createContract = useCallback(
    async (values: FieldValues) => {
      const parsedValues = await parseContractDetails(values);
      fieldsMetaRef.current.contract_details = prettifyFormValues(
        parsedValues,
        contractDetailsFields,
      );
      const payload = buildPayload(parsedValues);

      try {
        const response = await createContractDocument({
          employmentId,
          payload,
        });
        const createdId = response?.data?.contract_document?.id;
        if (!createdId) {
          throw createStructuredError('Contract document ID not found');
        }
        setCreatedContractDocumentId(createdId);

        return response;
      } catch (error) {
        const aiError = extractAiValidationError(error);
        if (aiError) {
          setFieldValues({
            ...values,
            services_and_deliverables_ai_warning:
              transformAiErrorResponse(isContractorOfRecord),
            services_and_deliverables_error_skippable: aiError.skippable,
          });
        }

        throw error;
      }
    },
    [
      employmentId,
      parseContractDetails,
      contractDetailsFields,
      buildPayload,
      createContractDocument,
      setFieldValues,
      isContractorOfRecord,
    ],
  );

  const onSubmit = useCallback(
    async (values: FieldValues) => {
      if (!employmentId) {
        throw createStructuredError(
          'No contractor to act on. Pass a non-empty `employmentId` to the flow.',
        );
      }
      return isContractPreviewStep
        ? signContract(values)
        : createContract(values);
    },
    [employmentId, isContractPreviewStep, signContract, createContract],
  );

  return {
    /**
     * Current step state containing the current step and total number of steps.
     */
    stepState,
    /**
     * Every step of the flow, in order.
     */
    steps: STEPS_ARRAY,
    /**
     * Moves to the next step.
     */
    next: nextStep,
    /**
     * Moves to the previous step.
     */
    back: previousStep,
    /**
     * Moves to a specific step.
     */
    goTo: goToStep,
    /**
     * Form fields for the current step.
     */
    fields: isContractDetailsStep ? contractDetailsFields : signatureFields,
    /**
     * Current values of the form fields for the current step.
     */
    fieldValues,
    /**
     * Feed the latest form values back in so conditional fields re-evaluate.
     */
    checkFieldUpdates,
    /**
     * Validation handler for the current step's form.
     */
    handleValidation,
    /**
     * Turns the current step's form values into the API payload without submitting.
     */
    parseFormValues,
    /**
     * Submits the current step: creates the contract document from the contract details, or
     * signs it on the preview step unless the company has already signed.
     */
    onSubmit,
    /**
     * Initial values per step.
     */
    initialValues: {
      contract_details: contractDetailsInitialValues,
      contract_preview: contractPreviewInitialValues,
    },
    /**
     * Field metadata per step, for building error messages and rendering fieldsets.
     */
    meta: {
      fields: fieldsMetaRef.current,
      fieldsets: isContractDetailsStep
        ? contractDetailsForm?.meta?.['x-jsf-fieldsets']
        : undefined,
    },
    /**
     * The contractor the contract document will be created for.
     */
    employmentId,
    /**
     * The contractor's employment.
     */
    employment,
    /**
     * Whether the contractor is a Contractor of Record.
     */
    isContractorOfRecord,
    /**
     * The product the contractor is on, read off the employment.
     */
    productIdentifier,
    /**
     * The contract documents the contractor already has. `undefined` until they have
     * loaded, or when loading them failed.
     */
    contractDocuments,
    /**
     * The contract document being previewed: the one created in this flow, or the
     * contractor's existing one.
     */
    contractDocumentId,
    /**
     * Document preview PDF data
     */
    documentPreviewPdf,
    /**
     * Function to mark the contract as reviewed
     */
    markContractAsReviewed,
    /**
     * True when the last submission was rejected by the AI misclassification check and the
     * user may submit again to continue at their own risk.
     */
    canSkipAiValidation:
      fieldValues.services_and_deliverables_error_skippable === true,
    /**
     * True until the contractor and the current step are known: `employmentId` is empty, or
     * the employment, its contract documents, the current step's schema or the previewed
     * document are still loading.
     */
    isLoading:
      !employmentId ||
      isLoadingEmployment ||
      isLoadingContractDocuments ||
      isOpeningExistingContractDocument ||
      (isContractDetailsStep && isLoadingContractDetailsForm) ||
      (isContractPreviewStep && isLoadingDocumentPreviewPdf),
    /**
     * True while the contract document is being created or signed.
     */
    isSubmitting:
      createContractDocumentMutation.isPending ||
      signContractDocumentMutation.isPending,
    /**
     * The error that stopped the current step from loading, if any: the employment, the
     * contract details schema, or on the preview step the previewed contract document.
     */
    error:
      employmentError ??
      contractDetailsFormError ??
      (isContractPreviewStep ? documentPreviewPdfError : null) ??
      null,
  };
};
