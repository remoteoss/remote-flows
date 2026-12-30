import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { FieldValues } from 'react-hook-form';
import { resolveGPAdminJsonSchemaVersion } from '@remoteoss/remote-flows-core';
import {
  useGPOnboardingSteps,
  useGPLegalEntities,
} from '@/src/common/api/gpOnboarding';
import { useStepState } from '@/src/flows/useStepState';
import type { Step } from '@/src/flows/useStepState';
import type { PayrollAdminOnboardingFlowProps } from '@/src/flows/PayrollAdminOnboarding/types';
import { useEmploymentQuery } from '@/src/common/api/employment';
import { useErrorReporting } from '@/src/components/error-handling/useErrorReporting';
import { mutationToPromise } from '@/src/lib/mutations';
import { toAdminFormValues } from '@/src/flows/PayrollAdminOnboarding/utils';
import {
  useGPFormSchema,
  useGPCountrySelectSchema,
  useGPCreateEmployment,
  useGPUpdateBasicInformation,
  useGPUpdateContractDetails,
  useGPUpdateAdministrativeDetails,
  useGPRefreshSavedEmployment,
  type GPAdminSchemaType,
} from '@/src/flows/PayrollAdminOnboarding/api';
import type { JSONSchemaFormResultWithFieldsets } from '@/src/flows/types';

export type AdminStepKey =
  | 'select_country'
  | 'contract_details'
  | 'administrative_details'
  | 'invite';

const buildAdminSteps = (
  skipCountry: boolean,
): Record<AdminStepKey, Step<AdminStepKey>> => {
  let index = 0;
  return {
    select_country: {
      index: index++,
      name: 'select_country',
      visible: !skipCountry,
    },
    contract_details: { index: index++, name: 'contract_details' },
    administrative_details: {
      index: index++,
      name: 'administrative_details',
    },
    invite: { index: index++, name: 'invite' },
  };
};

export const usePayrollAdminOnboardingSession = ({
  companyId,
  legalEntityId: providedLegalEntityId,
  countryCode: initialCountryCode,
  employmentId: initialEmploymentId,
  initialValues,
  options,
}: Omit<PayrollAdminOnboardingFlowProps, 'render'>) => {
  // Always fetch, even when the caller already pinned a legal entity — so
  // `legalEntities` below stays accurate for callers that inspect it (e.g. to
  // render their own "no GP-enabled legal entity" state) instead of always
  // reporting empty just because the fetch was skipped.
  const {
    data: legalEntities,
    isLoading: isLoadingLegalEntities,
    isError: isErrorLegalEntities,
  } = useGPLegalEntities(companyId);

  // If there are no GP-enabled legal entities, this stays undefined — the
  // consumer is expected to check `legalEntities` and not render the flow.
  const legalEntityId = providedLegalEntityId ?? legalEntities?.[0]?.id;

  const [internalEmploymentId, setInternalEmploymentId] = useState<
    string | undefined
  >(initialEmploymentId);

  const initialValuesCountryCode = (
    initialValues?.basic_information as { country_code?: string } | undefined
  )?.country_code;
  const startingCountryCode = initialCountryCode ?? initialValuesCountryCode;

  const [internalCountryCode, setInternalCountryCode] = useState<
    string | undefined
  >(startingCountryCode);
  const [countrySwitch, setCountrySwitch] = useState<{
    step: AdminStepKey;
    countryCode: string;
    values: FieldValues;
  }>();
  const [session, setSession] = useState({ companyId });
  const activeSession = useRef(session);
  const isMounted = useRef(true);

  useLayoutEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const isCurrentSession = useCallback(
    () => isMounted.current && activeSession.current === session,
    [session],
  );

  function forCurrentSession<Args extends unknown[]>(
    action: (...args: Args) => void,
  ) {
    return (...args: Args) => {
      if (isCurrentSession()) {
        action(...args);
      }
    };
  }

  // Only skip country selection when resuming an existing employment — both
  // country and employmentId must be known upfront. Providing only countryCode
  // would bypass the select_country branch (the only place createEmployment
  // runs) and leave the flow with no employmentId for subsequent steps.
  // internalCountryCode also covers country inferred from initialValues, not
  // just the explicit countryCode prop.
  const skipCountry = !!internalCountryCode && !!initialEmploymentId;

  const getSteps = useCallback(
    () => buildAdminSteps(skipCountry),
    [skipCountry],
  );

  const { updateErrorContext } = useErrorReporting({
    flow: 'payroll_admin_onboarding',
  });

  const onStepChange = useCallback((step: Step<AdminStepKey>) => {
    setCountrySwitch((snapshot) =>
      snapshot?.step === step.name ? snapshot : undefined,
    );
  }, []);

  const {
    stepState,
    nextStep,
    previousStep,
    goToStep,
    setStepValues,
    fieldValues,
    setFieldValues,
    resetSteps,
  } = useStepState<AdminStepKey>(getSteps, onStepChange);

  if (session.companyId !== companyId) {
    setSession({ companyId });
    setInternalEmploymentId(initialEmploymentId);
    setInternalCountryCode(startingCountryCode);
    setCountrySwitch(undefined);
    resetSteps(buildAdminSteps(!!startingCountryCode && !!initialEmploymentId));
  }

  const currentStep = stepState.currentStep.name;

  useEffect(() => {
    updateErrorContext({ step: currentStep });
  }, [currentStep, updateErrorContext]);

  const schemaTypeByStep: Partial<Record<AdminStepKey, GPAdminSchemaType>> = {
    select_country: 'global_payroll_basic_information',
    contract_details: 'global_payroll_contract_details',
    administrative_details: 'global_payroll_administrative_details',
  };
  const schemaType = schemaTypeByStep[currentStep];
  const jsonSchemaVersion = schemaType
    ? resolveGPAdminJsonSchemaVersion(options, internalCountryCode, schemaType)
    : undefined;
  const schemaRequest = useMemo(
    () => ({
      schemaType,
      internalCountryCode,
      internalEmploymentId,
      jsonSchemaVersion,
    }),
    [schemaType, internalCountryCode, internalEmploymentId, jsonSchemaVersion],
  );
  const activeSchemaRequest = useRef({ request: schemaRequest, options });
  useLayoutEffect(() => {
    activeSchemaRequest.current = { request: schemaRequest, options };
  }, [schemaRequest, options]);

  // Country-picker schema for the select_country step, before a country is chosen.
  const {
    form: countrySelectForm,
    isLoading: isLoadingCountrySelect,
    handleValidation: handleCountrySelectValidation,
    parseFormValues: parseCountrySelectFormValues,
  } = useGPCountrySelectSchema();

  const isSavedValuesStep =
    currentStep === 'contract_details' ||
    currentStep === 'administrative_details';

  // Only an employment the partner passed in has anything saved: one created
  // in this session starts empty, and its in-session edits are step values.
  const { data: employment, isLoading: isLoadingEmployment } =
    useEmploymentQuery({
      employmentId: initialEmploymentId as string,
      enabled: !!initialEmploymentId,
    });

  const savedSection = isSavedValuesStep
    ? employment?.[currentStep]
    : undefined;

  // A saved null or empty value means "not set", so it must not overwrite the
  // partner's initialValues for that field.
  const savedApiValues = useMemo(
    () =>
      savedSection
        ? (Object.fromEntries(
            Object.entries(savedSection).filter(
              ([, value]) => value !== null && value !== '',
            ),
          ) as FieldValues)
        : undefined,
    [savedSection],
  );

  const partnerStepValues = initialValues?.[
    currentStep === 'select_country' ? 'basic_information' : currentStep
  ] as FieldValues | undefined;
  const selectedCountryCode =
    currentStep === 'select_country' &&
    internalCountryCode !== startingCountryCode
      ? internalCountryCode
      : undefined;
  const draftStepValues = stepState.values?.[currentStep];
  const countrySwitchValues =
    countrySwitch?.step === currentStep &&
    countrySwitch.countryCode === internalCountryCode
      ? countrySwitch.values
      : undefined;
  const draftValues = useMemo(() => {
    if (!selectedCountryCode && !countrySwitchValues) {
      return draftStepValues;
    }
    return {
      ...draftStepValues,
      ...countrySwitchValues,
      ...(selectedCountryCode ? { country_code: selectedCountryCode } : {}),
    };
  }, [draftStepValues, countrySwitchValues, selectedCountryCode]);

  const {
    form: gpForm,
    isLoading: isLoadingGPForm,
    handleValidation: handleGPValidation,
    onValuesChange: onGPValuesChange,
    parseFormValues: parseGPFormValues,
  } = useGPFormSchema(internalCountryCode, schemaType, savedApiValues, {
    companyId,
    jsonSchemaVersion,
    employmentId:
      currentStep !== 'select_country' ? internalEmploymentId : undefined,
  });
  const loadedSchemaVersion = useRef<typeof jsonSchemaVersion>(undefined);
  useLayoutEffect(() => {
    if (gpForm) {
      loadedSchemaVersion.current = jsonSchemaVersion;
    }
  }, [gpForm, jsonSchemaVersion]);

  // On the select_country step: show the country-picker schema until a country
  // is chosen, then switch to the basic-information schema.
  const isSelectCountryPhase =
    currentStep === 'select_country' && !internalCountryCode;

  const syncedFormRef = useRef<typeof gpForm>(null);

  // useHeadlessForm is seeded strictly with API-unit savedApiValues (cents).
  // Replay display-unit partner/draft/country-switch values through
  // onValuesChange once per newly built form so parseJSFToValidate owns all
  // display-to-API conversions (including nested and conditional money fields).
  useEffect(() => {
    if (!gpForm || isSelectCountryPhase) {
      syncedFormRef.current = null;
      return;
    }
    if (syncedFormRef.current === gpForm) {
      return;
    }
    syncedFormRef.current = gpForm;
    if (!partnerStepValues && !draftValues) {
      return;
    }
    void onGPValuesChange({
      ...partnerStepValues,
      ...toAdminFormValues(savedApiValues, gpForm.fields),
      ...draftValues,
    });
  }, [
    gpForm,
    isSelectCountryPhase,
    partnerStepValues,
    savedApiValues,
    draftValues,
    onGPValuesChange,
  ]);
  const currentForm = isSelectCountryPhase ? countrySelectForm : gpForm;
  const isLoadingSchema = isSelectCountryPhase
    ? isLoadingCountrySelect
    : isLoadingGPForm;
  const handleValidation = isSelectCountryPhase
    ? handleCountrySelectValidation
    : handleGPValidation;

  // Saved money comes back in cents, so it only becomes a form default once
  // the step's schema says which fields are money.
  const stepInitialValues = useMemo(() => {
    if (!isSavedValuesStep) {
      return initialValues;
    }
    return {
      ...initialValues,
      [currentStep]: {
        ...(initialValues?.[currentStep] as FieldValues | undefined),
        ...toAdminFormValues(savedApiValues, gpForm?.fields),
      },
    };
  }, [
    initialValues,
    isSavedValuesStep,
    currentStep,
    savedApiValues,
    gpForm?.fields,
  ]);

  const isLoadingSavedValues =
    isSavedValuesStep && !!initialEmploymentId && isLoadingEmployment;

  const refreshSavedEmployment = useGPRefreshSavedEmployment();

  const createEmploymentMutation = useGPCreateEmployment();
  const updateBasicInformationMutation = useGPUpdateBasicInformation();
  const updateContractDetailsMutation = useGPUpdateContractDetails();
  const updateAdminDetailsMutation = useGPUpdateAdministrativeDetails();

  const { reset: resetCreateEmployment } = createEmploymentMutation;
  const { reset: resetBasicInformation } = updateBasicInformationMutation;
  const { reset: resetContractDetails } = updateContractDetailsMutation;
  const { reset: resetAdminDetails } = updateAdminDetailsMutation;

  useLayoutEffect(() => {
    if (activeSession.current === session) {
      return;
    }
    activeSession.current = session;
    resetCreateEmployment();
    resetBasicInformation();
    resetContractDetails();
    resetAdminDetails();
  }, [
    session,
    resetCreateEmployment,
    resetBasicInformation,
    resetContractDetails,
    resetAdminDetails,
  ]);

  const { mutateAsyncOrThrow: createEmploymentAsync } = mutationToPromise(
    createEmploymentMutation,
    { settleAfterReset: true },
  );
  const { mutateAsyncOrThrow: updateBasicInformationAsync } = mutationToPromise(
    updateBasicInformationMutation,
    { settleAfterReset: true },
  );
  const { mutateAsyncOrThrow: updateContractDetailsAsync } = mutationToPromise(
    updateContractDetailsMutation,
    { settleAfterReset: true },
  );
  const { mutateAsyncOrThrow: updateAdminDetailsAsync } = mutationToPromise(
    updateAdminDetailsMutation,
    { settleAfterReset: true },
  );

  const isSubmitting =
    createEmploymentMutation.isPending ||
    updateBasicInformationMutation.isPending ||
    updateContractDetailsMutation.isPending ||
    updateAdminDetailsMutation.isPending;

  const {
    data: apiSteps,
    isLoading: isLoadingSteps,
    refetch: refetchSteps,
  } = useGPOnboardingSteps(internalEmploymentId);

  const isComplete =
    apiSteps?.find((s) => s.type === 'completion')?.sub_steps?.[0]?.status ===
    'completed';

  // Keep internalCountryCode in sync with the country_code field whenever it
  // changes — both when it's first picked on the country-picker phase, and if
  // it's later edited from the basic-information form (which also exposes the
  // field), so submission never uses a stale country code.
  const handleFieldValues = useCallback(
    (values: FieldValues) => {
      if (!isCurrentSession()) {
        return;
      }
      setFieldValues(values);
      const countryCode = values.country_code as string | undefined;
      if (countryCode && countryCode !== internalCountryCode) {
        setCountrySwitch({
          step: currentStep,
          countryCode,
          values: { ...values },
        });
        setInternalCountryCode(countryCode);
      } else if (!isSelectCountryPhase) {
        void onGPValuesChange(values);
      }
    },
    [
      currentStep,
      internalCountryCode,
      isCurrentSession,
      isSelectCountryPhase,
      onGPValuesChange,
      setFieldValues,
    ],
  );

  const parseFormValues = useCallback(
    async (values: FieldValues): Promise<Record<string, unknown>> => {
      if (isSelectCountryPhase) {
        return parseCountrySelectFormValues(values);
      }
      return gpForm ? parseGPFormValues(values) : values;
    },
    [
      isSelectCountryPhase,
      parseCountrySelectFormValues,
      gpForm,
      parseGPFormValues,
    ],
  );

  const onSubmit = useCallback(
    async (values: FieldValues) => {
      if (!isCurrentSession()) {
        return;
      }
      const activeOptions = activeSchemaRequest.current.options;
      if (
        schemaType &&
        !gpForm &&
        (activeOptions?.jsonSchemaVersion ||
          activeOptions?.jsonSchemaVersionByCountry ||
          (loadedSchemaVersion.current !== undefined &&
            loadedSchemaVersion.current !== 'latest'))
      ) {
        throw new Error('Wait for the form to load before submitting.');
      }
      const parsedValues = await parseFormValues(values);
      if (!isCurrentSession()) {
        return;
      }
      if (activeSchemaRequest.current.request !== schemaRequest) {
        throw new Error('The form changed before it could be submitted.');
      }

      switch (currentStep) {
        case 'select_country': {
          // Prefer the just-submitted country_code so the employment is created
          // with the same country the basicInformation was validated against,
          // even if the internalCountryCode sync hasn't caught up yet.
          const countryCode =
            (parsedValues.country_code as string | undefined) ??
            internalCountryCode;
          if (!countryCode) {
            throw new Error(
              'Country code is required to create an employment.',
            );
          }
          const basicInformationVersion = resolveGPAdminJsonSchemaVersion(
            activeSchemaRequest.current.options,
            countryCode,
            'global_payroll_basic_information',
          );
          if (
            basicInformationVersion !== jsonSchemaVersion ||
            (basicInformationVersion !== 'latest' &&
              countryCode !== internalCountryCode)
          ) {
            throw new Error(
              'Load the form for the selected country before submitting.',
            );
          }
          // Keep internalCountryCode in sync with the country being submitted so
          // the contract/administrative schemas (keyed on it) load once we
          // advance.
          if (countryCode !== internalCountryCode) {
            setInternalCountryCode(countryCode);
          }

          // If the employment already exists (resume, or returning to this step
          // to edit basic information), update it instead of creating a second
          // one — this also persists edits made on a repeat submit.
          if (internalEmploymentId) {
            const data = await updateBasicInformationAsync({
              employmentId: internalEmploymentId,
              basicInformation: parsedValues,
              jsonSchemaVersion: basicInformationVersion,
            });
            await refetchSteps();
            return data;
          }

          if (!legalEntityId) {
            throw new Error(
              'No GP-enabled legal entity available. Cannot create an employment.',
            );
          }

          const data = await createEmploymentAsync({
            countryCode,
            legalEntityId,
            basicInformation: parsedValues,
            jsonSchemaVersion: basicInformationVersion,
          });
          const empId = (data as { data?: { employment?: { id?: string } } })
            ?.data?.employment?.id;
          if (!empId) {
            throw new Error(
              'Employment was created but no ID was returned. Cannot proceed.',
            );
          }
          if (isCurrentSession()) {
            setInternalEmploymentId(empId);
          }
          return data;
        }

        case 'contract_details': {
          if (!internalEmploymentId) {
            throw new Error(
              'Employment ID is missing. Complete the previous step first.',
            );
          }
          const data = await updateContractDetailsAsync({
            employmentId: internalEmploymentId,
            contractDetails: parsedValues,
            jsonSchemaVersion,
          });
          await refreshSavedEmployment(internalEmploymentId);
          await refetchSteps();
          return data;
        }

        case 'administrative_details': {
          if (!internalEmploymentId) {
            throw new Error(
              'Employment ID is missing. Complete the previous step first.',
            );
          }
          const data = await updateAdminDetailsAsync({
            employmentId: internalEmploymentId,
            administrativeDetails: parsedValues,
            jsonSchemaVersion,
          });
          await refreshSavedEmployment(internalEmploymentId);
          await refetchSteps();
          return data;
        }

        default:
          return;
      }
    },
    [
      isCurrentSession,
      currentStep,
      gpForm,
      internalCountryCode,
      internalEmploymentId,
      jsonSchemaVersion,
      legalEntityId,
      parseFormValues,
      schemaRequest,
      schemaType,
      createEmploymentAsync,
      updateBasicInformationAsync,
      updateContractDetailsAsync,
      updateAdminDetailsAsync,
      refreshSavedEmployment,
      refetchSteps,
    ],
  );

  const adminBag = {
    stepState,
    isLoading:
      isLoadingSteps ||
      isLoadingSchema ||
      isLoadingLegalEntities ||
      isLoadingSavedValues,
    isSubmitting,
    isComplete: isComplete ?? false,
    companyId,
    legalEntityId,
    legalEntities: legalEntities ?? [],
    // An empty `legalEntities` array means "no GP-enabled legal entity" only
    // when this is false — check it before treating empty as that state,
    // since a failed fetch also leaves `legalEntities` empty.
    isErrorLegalEntities,
    countryCode: internalCountryCode,
    employmentId: internalEmploymentId,
    initialValues: stepInitialValues,
    options,
    apiSteps,
    refetchSteps,
    fields: currentForm?.fields ?? [],
    meta: (currentForm?.meta ??
      {}) as JSONSchemaFormResultWithFieldsets['meta'],
    fieldValues,
    setFieldValues: handleFieldValues,
    handleValidation,
    parseFormValues,
    onSubmit,
    setInternalCountryCode: forCurrentSession(setInternalCountryCode),
    setInternalEmploymentId: forCurrentSession(setInternalEmploymentId),
    next: forCurrentSession(nextStep),
    back: forCurrentSession(previousStep),
    goToStep: forCurrentSession(goToStep),
    setStepValues: forCurrentSession(setStepValues),
  };

  return { adminBag, isCurrentSession };
};

export const usePayrollAdminOnboarding = (
  props: Omit<PayrollAdminOnboardingFlowProps, 'render'>,
) => usePayrollAdminOnboardingSession(props).adminBag;
