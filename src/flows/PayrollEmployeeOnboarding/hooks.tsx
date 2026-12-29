import { useMemo, useCallback, useState, useEffect } from 'react';
import type { FieldValues } from 'react-hook-form';
import { useGPOnboardingSteps } from '@/src/common/api/gpOnboarding';
import { useEmploymentQuery } from '@/src/common/api/employment';
import { useDeepStable } from '@/src/common/hooks';
import { useHeadlessForm } from '@/src/common/useHeadlessForm';
import { useStepState } from '@/src/flows/useStepState';
import type { Step } from '@/src/flows/useStepState';
import type {
  PayrollEmployeeOnboardingFlowProps,
  TaxStepUnavailableReason,
} from '@/src/flows/PayrollEmployeeOnboarding/types';
import { useErrorReporting } from '@/src/components/error-handling/useErrorReporting';
import { isMutationError, mutationToPromise } from '@/src/lib/mutations';
import {
  useGPEmployeeBankAccount,
  useGPEmployeeFederalTaxes,
  useGPEmployeeFormSchema,
  useGPEmployeeHomeAddress,
  useGPEmployeePersonalDetails,
  useGPEmployeeStateTaxes,
  useGPUpdateBankAccount,
  useGPUpdateFederalTaxes,
  useGPUpdateHomeAddress,
  useGPUpdatePersonalDetails,
  useGPUpdateStateTaxes,
} from '@/src/flows/PayrollEmployeeOnboarding/api';
import type {
  JSONSchemaFormResultWithFieldsets,
  JSFModify,
} from '@/src/flows/types';
import { TaxPendingEnrollmentError } from '@/src/flows/PayrollEmployeeOnboarding/taxErrors';
import { toEmployeeFormValues } from '@/src/flows/PayrollEmployeeOnboarding/utils';

export type EmployeeStepKey =
  | 'personal_details'
  | 'home_address'
  | 'bank_account'
  | 'federal_taxes'
  | 'state_taxes';

// Stable module-level jsfModify configs for personal_details. Two variants:
// - USA: schema's mobile_number is a plain 10-digit string with `inputType: 'text'`.
//   Add a description so users know what's expected.
// - non-USA: schema's mobile_number is an `anyOf` of per-country dial-code
//   patterns. Force `inputType: 'tel'` so TelField renders a country picker +
//   national-number input. Without this it falls back to a plain text input
//   that silently fails the anyOf validation.
const PERSONAL_DETAILS_JSF_MODIFY_USA: JSFModify = {
  fields: {
    mobile_number: {
      description: 'Enter 10 digits, no country code (e.g. 5389274785)',
    },
  },
};

const PERSONAL_DETAILS_JSF_MODIFY_INTL: JSFModify = {
  fields: {
    mobile_number: { 'x-jsf-presentation': { inputType: 'tel' } },
  },
};

function getPersonalDetailsJsfModify(
  countryCode: string | undefined,
): JSFModify {
  return countryCode === 'USA'
    ? PERSONAL_DETAILS_JSF_MODIFY_USA
    : PERSONAL_DETAILS_JSF_MODIFY_INTL;
}

const buildEmployeeSteps = ({
  hasBankSubstep,
  federalTaxesVisible,
  stateTaxesVisible,
}: {
  hasBankSubstep: boolean;
  federalTaxesVisible: boolean;
  stateTaxesVisible: boolean;
}): Record<EmployeeStepKey, Step<EmployeeStepKey>> => ({
  personal_details: { index: 0, name: 'personal_details' },
  home_address: { index: 1, name: 'home_address' },
  bank_account: { index: 2, name: 'bank_account', visible: hasBankSubstep },
  federal_taxes: {
    index: 3,
    name: 'federal_taxes',
    visible: federalTaxesVisible,
  },
  state_taxes: { index: 4, name: 'state_taxes', visible: stateTaxesVisible },
});

const TAX_STEPS = ['federal_taxes', 'state_taxes'] as const;
type TaxStepKey = (typeof TAX_STEPS)[number];

type SavedStepValues = {
  data: Record<string, unknown> | undefined;
  isLoading: boolean;
};

function useEmployeeStepForm(
  schema: Record<string, unknown> | undefined,
  saved: SavedStepValues,
  jsfModify?: JSFModify,
) {
  return useHeadlessForm({
    schema: saved.isLoading ? undefined : schema,
    initialValues: saved.data,
    options: jsfModify ? { jsfModify } : undefined,
    strategy: 'buildOnce',
    allowInvalidSchema: true,
  });
}

function useEmployeeTaxForm(
  schemaQuery: { data: Record<string, unknown> | undefined; isError: boolean },
  saved: SavedStepValues,
) {
  const schema = saved.isLoading ? undefined : schemaQuery.data;
  const headlessForm = useHeadlessForm({
    schema,
    initialValues: saved.data,
    strategy: 'buildOnce',
    allowInvalidSchema: true,
  });
  return {
    ...headlessForm,
    isUnavailable:
      schemaQuery.isError || (schema !== undefined && !headlessForm.form),
  };
}

export const usePayrollEmployeeOnboarding = ({
  employmentId,
  countryCode: countryCodeProp,
  jurisdiction: jurisdictionProp,
  initialValues,
  options,
}: Omit<PayrollEmployeeOnboardingFlowProps, 'render'>) => {
  // Per-step failures detected at submit time. Used to retroactively flip a
  // tax step to `pending_enrollment` after the backend returns 404 with
  // `Tax task not found...`.
  const [taxSubmitFailures, setTaxSubmitFailures] = useState<
    Partial<Record<TaxStepKey, TaxStepUnavailableReason>>
  >({});

  const { updateErrorContext } = useErrorReporting({
    flow: 'payroll_employee_onboarding',
  });

  // Only fetch the employment when the consumer hasn't supplied countryCode
  // themselves. This lookup requires a token that can reach
  // `/v1/employments/:id` — fine for a proxy that mints a different token per
  // path, but a plain employee-scoped assertion token gets a 401 here. So
  // consumers whose `auth` resolves to a single employee-scoped token for the
  // whole client must supply `countryCode` (and `jurisdiction`) explicitly.
  const { data: employment, isLoading: isLoadingEmployment } =
    useEmploymentQuery({ employmentId, enabled: !countryCodeProp });

  const countryCode = countryCodeProp ?? employment?.country?.code;
  // Prefer the work address state when present; fall back to the home
  // address state. State code is only meaningful for USA employments.
  const workState = (
    employment?.work_address_details as { state?: string } | undefined
  )?.state;
  const homeState = (
    employment?.address_details as { state?: string } | undefined
  )?.state;
  const jurisdiction = jurisdictionProp ?? (workState || homeState);

  const onStepChange = useCallback(
    (step: Step<EmployeeStepKey>) => {
      updateErrorContext({ step: step.name });
    },
    [updateErrorContext],
  );

  // ── API steps ───────────────────────────────────────────────────────────────

  const {
    data: apiSteps,
    isLoading: isLoadingSteps,
    refetch: refetchSteps,
  } = useGPOnboardingSteps(employmentId);

  const selfOnboardingSubsteps = useMemo(() => {
    const selfOnboarding = apiSteps?.find((s) => s.type === 'self_onboarding');
    return selfOnboarding?.sub_steps ?? [];
  }, [apiSteps]);

  const isComplete =
    apiSteps?.find((s) => s.type === 'completion')?.sub_steps?.[0]?.status ===
    'completed';

  // ── Step visibility — drop steps the backend says are unneeded ──────────────
  const isUSA = countryCode === 'USA';
  const isPostEnrollment = isComplete ?? false;
  const hasBankSubstep = selfOnboardingSubsteps.some(
    (s) => s.type === 'employee_provides_bank_details',
  );

  const federalTaxesVisible = isUSA && isPostEnrollment;
  const stateTaxesVisible = isUSA && !!jurisdiction && isPostEnrollment;

  const getSteps = useCallback(
    () =>
      buildEmployeeSteps({
        hasBankSubstep,
        federalTaxesVisible,
        stateTaxesVisible,
      }),
    [hasBankSubstep, federalTaxesVisible, stateTaxesVisible],
  );

  const {
    stepState,
    nextStep,
    previousStep,
    goToStep,
    setStepValues,
    fieldValues,
    setFieldValues,
  } = useStepState<EmployeeStepKey>(getSteps, onStepChange, {
    preserveDraftOnJump: true,
  });

  const currentStep = stepState.currentStep.name;

  const savedPersonalDetails = useGPEmployeePersonalDetails(employmentId);
  const savedHomeAddress = useGPEmployeeHomeAddress(employmentId);
  const savedBankAccount = useGPEmployeeBankAccount(employmentId, {
    enabled: hasBankSubstep,
  });
  const savedFederalTaxes = useGPEmployeeFederalTaxes(employmentId, {
    enabled: federalTaxesVisible,
  });
  const savedStateTaxes = useGPEmployeeStateTaxes(employmentId, jurisdiction, {
    enabled: stateTaxesVisible,
  });

  // A tax step flagged `pending_enrollment` after a 404 would otherwise stay
  // flagged for the whole session, trapping the user even once the backend tax
  // task appears. Clear the flag when the user (re)enters the step so revisiting
  // it re-attempts the submit instead of showing not-available forever.
  useEffect(() => {
    if (currentStep !== 'federal_taxes' && currentStep !== 'state_taxes') {
      return;
    }
    setTaxSubmitFailures((prev) => {
      if (!prev[currentStep]) {
        return prev;
      }
      const next = { ...prev };
      delete next[currentStep];
      return next;
    });
  }, [currentStep]);

  // ── Tax-step availability ───────────────────────────────────────────────────
  //
  // The federal_taxes and state_taxes endpoints only respond once Tiger creates
  // the corresponding tax_task — which happens when the employment becomes
  // `active`. We don't have a clean signal callable with the employee token
  // (employments/:id returns 401, employee/current returns user+company only),
  // so we use the `completion` step as the best upfront probe and, when even
  // that is insufficient (e.g. step status is completed but employment lifecycle
  // is `onboarded`), we fall back to retroactively flipping the step to
  // `pending_enrollment` after the PUT returns 404. See `taxSubmitFailures`.

  // ── Schema queries ──────────────────────────────────────────────────────────

  const personalDetailsSchema = useGPEmployeeFormSchema(
    countryCode,
    'global_payroll_personal_details',
    { enabled: currentStep === 'personal_details', employmentId },
  );

  const homeAddressSchema = useGPEmployeeFormSchema(
    countryCode,
    'address_details',
    { enabled: currentStep === 'home_address', employmentId },
  );

  const bankAccountSchema = useGPEmployeeFormSchema(
    countryCode,
    'global_payroll_bank_account_details',
    { enabled: currentStep === 'bank_account', employmentId },
  );

  // The tax-step schema queries are gated only on country + active. We can't
  // gate on `taxStepsAvailability` here because availability itself depends on
  // the query outcome (schema_unavailable when 400/404), which would create a
  // dependency cycle. The query just won't surface in the UI when the step
  // isn't current — and a failed fetch flips availability to schema_unavailable
  // via the dedicated effect below.
  const federalTaxesSchema = useGPEmployeeFormSchema(
    countryCode,
    'global_payroll_federal_taxes',
    {
      enabled: isUSA && isPostEnrollment && currentStep === 'federal_taxes',
      employmentId,
    },
  );

  const stateTaxesSchema = useGPEmployeeFormSchema(
    countryCode,
    'global_payroll_state_taxes',
    {
      enabled:
        isUSA &&
        !!jurisdiction &&
        isPostEnrollment &&
        currentStep === 'state_taxes',
      employmentId,
      jurisdiction,
    },
  );

  const personalDetailsForm = useEmployeeStepForm(
    personalDetailsSchema.data,
    savedPersonalDetails,
    getPersonalDetailsJsfModify(countryCode),
  );
  const homeAddressForm = useEmployeeStepForm(
    homeAddressSchema.data,
    savedHomeAddress,
  );
  const bankAccountForm = useEmployeeStepForm(
    bankAccountSchema.data,
    savedBankAccount,
  );
  const federalTaxesForm = useEmployeeTaxForm(
    federalTaxesSchema,
    savedFederalTaxes,
  );
  const stateTaxesForm = useEmployeeTaxForm(stateTaxesSchema, savedStateTaxes);
  const federalTaxSchemaUnavailable = federalTaxesForm.isUnavailable;
  const stateTaxSchemaUnavailable = stateTaxesForm.isUnavailable;
  const {
    form,
    handleValidation,
    onValuesChange,
    parseFormValues: parseStepValues,
  } = {
    personal_details: personalDetailsForm,
    home_address: homeAddressForm,
    bank_account: bankAccountForm,
    federal_taxes: federalTaxesForm,
    state_taxes: stateTaxesForm,
  }[currentStep];
  const federalTaxFields = federalTaxesForm.form?.fields;
  const stateTaxFields = stateTaxesForm.form?.fields;

  // Saved tax answers come back in API units (money in cents), so they can
  // only become form defaults once the step's schema says which fields are money.
  const savedValues = useMemo<
    Partial<Record<EmployeeStepKey, Record<string, unknown>>>
  >(
    () => ({
      personal_details: savedPersonalDetails.data,
      home_address: savedHomeAddress.data,
      bank_account: savedBankAccount.data,
      federal_taxes: toEmployeeFormValues(
        savedFederalTaxes.data,
        federalTaxFields,
      ),
      state_taxes: toEmployeeFormValues(savedStateTaxes.data, stateTaxFields),
    }),
    [
      savedPersonalDetails.data,
      savedHomeAddress.data,
      savedBankAccount.data,
      savedFederalTaxes.data,
      savedStateTaxes.data,
      federalTaxFields,
      stateTaxFields,
    ],
  );

  const partnerValues = useDeepStable(
    initialValues?.[currentStep] as FieldValues | undefined,
  );
  const savedStepValues = savedValues[currentStep];
  const draftValues = stepState.values?.[currentStep];

  useEffect(() => {
    if (form) {
      void onValuesChange({
        ...partnerValues,
        ...savedStepValues,
        ...draftValues,
        ...fieldValues,
      });
    }
  }, [
    form,
    onValuesChange,
    partnerValues,
    savedStepValues,
    draftValues,
    fieldValues,
  ]);

  const savedValuesQueryByStep: Partial<
    Record<EmployeeStepKey, { isLoading: boolean }>
  > = {
    personal_details: savedPersonalDetails,
    home_address: savedHomeAddress,
    bank_account: savedBankAccount,
    federal_taxes: {
      isLoading: savedFederalTaxes.isLoading || federalTaxesSchema.isLoading,
    },
    state_taxes: {
      isLoading: savedStateTaxes.isLoading || stateTaxesSchema.isLoading,
    },
  };
  const isLoadingSavedValues =
    savedValuesQueryByStep[currentStep]?.isLoading ?? false;

  // Availability is computed AFTER schema queries so we can fold their error
  // state (e.g. backend returns 400 for an unseeded schema) into a friendly
  // `schema_unavailable` reason instead of letting the consumer render an
  // empty form.
  const taxStepsAvailability = useMemo(() => {
    const federalReason = ((): TaxStepUnavailableReason | null => {
      if (!isUSA) {
        return 'unsupported_country';
      }
      if (taxSubmitFailures.federal_taxes) {
        return taxSubmitFailures.federal_taxes;
      }
      if (!isPostEnrollment) {
        return 'pending_enrollment';
      }
      if (federalTaxSchemaUnavailable) {
        return 'schema_unavailable';
      }
      return null;
    })();

    const stateReason = ((): TaxStepUnavailableReason | null => {
      if (!isUSA) {
        return 'unsupported_country';
      }
      if (!jurisdiction) {
        return 'no_jurisdiction';
      }
      if (taxSubmitFailures.state_taxes) {
        return taxSubmitFailures.state_taxes;
      }
      if (!isPostEnrollment) {
        return 'pending_enrollment';
      }
      if (stateTaxSchemaUnavailable) {
        return 'schema_unavailable';
      }
      return null;
    })();

    return {
      federal_taxes: {
        isAvailable: federalReason === null,
        unavailableReason: federalReason,
      },
      state_taxes: {
        isAvailable: stateReason === null,
        unavailableReason: stateReason,
      },
    };
  }, [
    isUSA,
    isPostEnrollment,
    jurisdiction,
    taxSubmitFailures,
    federalTaxSchemaUnavailable,
    stateTaxSchemaUnavailable,
  ]);

  const isLoadingSchema =
    personalDetailsSchema.isLoading ||
    homeAddressSchema.isLoading ||
    bankAccountSchema.isLoading ||
    federalTaxesSchema.isLoading ||
    stateTaxesSchema.isLoading;

  // ── Mutations ───────────────────────────────────────────────────────────────

  const updatePersonalDetailsMutation =
    useGPUpdatePersonalDetails(employmentId);
  const updateHomeAddressMutation = useGPUpdateHomeAddress(employmentId);
  const updateBankAccountMutation = useGPUpdateBankAccount(employmentId);
  const updateFederalTaxesMutation = useGPUpdateFederalTaxes(employmentId);
  const updateStateTaxesMutation = useGPUpdateStateTaxes(
    jurisdiction,
    employmentId,
  );

  const { mutateAsyncOrThrow: updatePersonalDetailsAsync } = mutationToPromise(
    updatePersonalDetailsMutation,
  );
  const { mutateAsyncOrThrow: updateHomeAddressAsync } = mutationToPromise(
    updateHomeAddressMutation,
  );
  const { mutateAsyncOrThrow: updateBankAccountAsync } = mutationToPromise(
    updateBankAccountMutation,
  );
  const { mutateAsyncOrThrow: updateFederalTaxesAsync } = mutationToPromise(
    updateFederalTaxesMutation,
  );
  const { mutateAsyncOrThrow: updateStateTaxesAsync } = mutationToPromise(
    updateStateTaxesMutation,
  );

  const isSubmitting =
    updatePersonalDetailsMutation.isPending ||
    updateHomeAddressMutation.isPending ||
    updateBankAccountMutation.isPending ||
    updateFederalTaxesMutation.isPending ||
    updateStateTaxesMutation.isPending;

  // ── Form helpers ────────────────────────────────────────────────────────────

  const parseFormValues = useCallback(
    async (values: FieldValues): Promise<Record<string, unknown>> =>
      form ? parseStepValues(values) : values,
    [form, parseStepValues],
  );

  /**
   * Tiger's tax endpoints return 404 with `{message: "Tax task not found..."}`
   * when the employment hasn't reached post-enrollment. Convert that to a
   * `pending_enrollment` availability flip so the consumer can render the
   * not-available state instead of surfacing a raw error.
   */
  const handleTaxSubmitError = useCallback(
    (taxStep: TaxStepKey, error: unknown): boolean => {
      if (!isMutationError(error)) {
        return false;
      }
      const message =
        typeof error.rawError === 'object' &&
        error.rawError !== null &&
        'message' in error.rawError
          ? String((error.rawError as { message?: unknown }).message ?? '')
          : '';
      // Only a "tax task not found" response means the task isn't provisioned
      // yet (pending enrollment). Other 404s are genuine errors and must
      // surface rather than being hidden behind the pending-enrollment state.
      if (/tax task not found/i.test(message)) {
        setTaxSubmitFailures((prev) => ({
          ...prev,
          [taxStep]: 'pending_enrollment' as TaxStepUnavailableReason,
        }));
        return true;
      }
      return false;
    },
    [],
  );

  const onSubmit = useCallback(
    async (values: FieldValues) => {
      const parsedValues = await parseFormValues(values);

      switch (currentStep) {
        case 'personal_details': {
          const data = await updatePersonalDetailsAsync(parsedValues);
          await refetchSteps();
          return data;
        }
        case 'home_address': {
          const data = await updateHomeAddressAsync(parsedValues);
          await refetchSteps();
          return data;
        }
        case 'bank_account': {
          const data = await updateBankAccountAsync(parsedValues);
          await refetchSteps();
          return data;
        }
        case 'federal_taxes': {
          try {
            const data = await updateFederalTaxesAsync(parsedValues);
            await refetchSteps();
            return data;
          } catch (e) {
            if (handleTaxSubmitError('federal_taxes', e)) {
              throw new TaxPendingEnrollmentError();
            }
            throw e;
          }
        }
        case 'state_taxes': {
          try {
            const data = await updateStateTaxesAsync(parsedValues);
            await refetchSteps();
            return data;
          } catch (e) {
            if (handleTaxSubmitError('state_taxes', e)) {
              throw new TaxPendingEnrollmentError();
            }
            throw e;
          }
        }
        default:
          return;
      }
    },
    [
      currentStep,
      parseFormValues,
      updatePersonalDetailsAsync,
      updateHomeAddressAsync,
      updateBankAccountAsync,
      updateFederalTaxesAsync,
      updateStateTaxesAsync,
      refetchSteps,
      handleTaxSubmitError,
    ],
  );

  return {
    stepState,
    isLoading:
      isLoadingEmployment ||
      isLoadingSteps ||
      isLoadingSchema ||
      isLoadingSavedValues,
    isSubmitting,
    isComplete: isComplete ?? false,
    employmentId,
    countryCode,
    jurisdiction,
    initialValues,
    savedValues,
    isLoadingSavedValues,
    options,
    apiSteps,
    selfOnboardingSubsteps,
    taxStepsAvailability,
    refetchSteps,
    fields: form?.fields ?? [],
    meta: (form?.meta ?? {}) as JSONSchemaFormResultWithFieldsets['meta'],
    fieldValues,
    setFieldValues,
    handleValidation,
    parseFormValues,
    onSubmit,
    next: nextStep,
    back: previousStep,
    goToStep,
    setStepValues,
  };
};
