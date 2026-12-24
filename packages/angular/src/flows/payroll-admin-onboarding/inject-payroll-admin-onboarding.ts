import {
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  Signal,
  untracked,
} from '@angular/core';
import {
  buildGPAdminSteps,
  buildGPSelectCountrySchema,
  countriesOptions,
  createGPEmploymentMutation,
  createStepState,
  employmentOptions,
  GP_ADMIN_FORM_BY_STEP,
  type GPAdminForm,
  type GPAdminStepName,
  getStepValues,
  goToNextStep,
  goToPreviousStep,
  goToStep as transitionToStep,
  gpFormSchemaOptions,
  type GPStepError,
  gpLegalEntitiesOptions,
  gpOnboardingStepsOptions,
  inviteGPEmployeeMutation,
  omitUnsetSavedValues,
  selectDefaultGPLegalEntityId,
  selectEmployment,
  selectGPCountryOptions,
  selectGPFormSchema,
  selectGPLegalEntities,
  selectGPOnboardingSteps,
  selectIsGPOnboardingComplete,
  setStepFieldValues,
  shouldSkipGPCountrySelection,
  type StepState,
  type SubmitError,
  toGPStepError,
  toGPSubmitError,
  updateGPAdministrativeDetailsMutation,
  updateGPBasicInformationMutation,
  updateGPContractDetailsMutation,
} from '@remoteoss/remote-flows-core';
import type {
  EmploymentCreationResponse,
  EmploymentDetailsOnlyResponse,
  SuccessResponse,
} from '@remoteoss/remote-flows-core/client/types.gen';
import { FIELD_COMPONENTS } from '../../forms/field-contract';
import { createFormStore } from '../../forms/form-store';
import { REMOTE_CLIENT } from '../../provide-remote-flows';
import { injectRemoteQueries } from '../../remote-query';

export type PayrollAdminStep = GPAdminStepName;

type PayrollAdminCommandContext = {
  action: 'submit' | 'sendInvite';
  step: PayrollAdminStep;
  employmentId: string | null;
};

type SavedStepResponse =
  | EmploymentCreationResponse
  | EmploymentDetailsOnlyResponse
  | undefined;

export type PayrollAdminCommandSuccess = PayrollAdminCommandContext & {
  status: 'succeeded';
} & (
    | { action: 'submit'; response: SavedStepResponse }
    | { action: 'sendInvite'; response: SuccessResponse | undefined }
  );

export type PayrollAdminCommandFailure = PayrollAdminCommandContext & {
  status: 'failed';
  error: GPStepError;
};

export type PayrollAdminCommandResult =
  | PayrollAdminCommandSuccess
  | PayrollAdminCommandFailure
  | (PayrollAdminCommandContext & { status: 'invalid' })
  | (PayrollAdminCommandContext & {
      status: 'skipped';
      reason:
        | 'already-invited'
        | 'busy'
        | 'employment-changed'
        | 'form-changed'
        | 'form-unavailable'
        | 'missing-employment';
    });

export type PayrollAdminInitialValues = {
  basic_information?: Record<string, unknown>;
  contract_details?: Record<string, unknown>;
  administrative_details?: Record<string, unknown>;
};

type FormSchema = ReturnType<typeof selectGPFormSchema>;

type PayrollAdminOnboardingOptions = {
  companyId: Signal<string>;
  countryCode?: Signal<string | undefined>;
  legalEntityId: Signal<string | undefined>;
  employmentId?: Signal<string | undefined>;
  initialValues?: Signal<PayrollAdminInitialValues | undefined>;
  onSuccess?: (result: PayrollAdminCommandSuccess) => void;
  onError?: (result: PayrollAdminCommandFailure) => void;
};

function initialValuesForStep(
  values: PayrollAdminInitialValues | undefined,
  currentStep: PayrollAdminStep,
): Record<string, unknown> {
  switch (currentStep) {
    case 'select_country':
      return values?.basic_information ?? {};
    case 'contract_details':
      return values?.contract_details ?? {};
    case 'administrative_details':
      return values?.administrative_details ?? {};
    default:
      return {};
  }
}

function countryFromValues(values: Record<string, unknown> | undefined) {
  const country = values?.country_code;
  return typeof country === 'string' && country ? country : undefined;
}

export function injectPayrollAdminOnboarding({
  companyId,
  countryCode: providedCountryCode,
  legalEntityId,
  employmentId: initialEmploymentId,
  initialValues,
  onSuccess,
  onError,
}: PayrollAdminOnboardingOptions) {
  const client = inject(REMOTE_CLIENT);
  const { query, mutation, queryClient, scopedOptions } = injectRemoteQueries();

  const inputCountryCode = computed(
    () =>
      providedCountryCode?.() ||
      countryFromValues(initialValues?.()?.basic_information),
  );
  const inputEmploymentId = computed(() => initialEmploymentId?.() || null);
  const createdEmployment = signal<{ id: string; sessionKey: number } | null>(
    null,
  );
  const employmentSession = linkedSignal<
    string | null,
    { id: string | null; key: number; resumedId: string | null }
  >({
    source: inputEmploymentId,
    computation: (nextId, previous) => {
      if (!previous) {
        return { id: nextId, key: 0, resumedId: nextId };
      }
      const created = untracked(createdEmployment);
      if (
        previous.value.id === null &&
        nextId !== null &&
        created?.id === nextId &&
        created.sessionKey === previous.value.key
      ) {
        return {
          id: nextId,
          key: previous.value.key,
          resumedId: previous.value.resumedId,
        };
      }
      return { id: nextId, key: previous.value.key + 1, resumedId: nextId };
    },
  });
  const sessionKey = computed(() => employmentSession().key);
  const resumedEmploymentId = computed(() => employmentSession().resumedId);
  const pickedCountry = linkedSignal(() => {
    sessionKey();
    return inputCountryCode();
  });
  const savingCountry = linkedSignal({
    source: sessionKey,
    computation: (): string | undefined => undefined,
  });
  const countryCode = computed(() => savingCountry() ?? pickedCountry());

  const steps = computed(() =>
    buildGPAdminSteps(
      shouldSkipGPCountrySelection({
        countryCode: countryCode(),
        initialEmploymentId: resumedEmploymentId() ?? undefined,
      }),
    ),
  );
  const state = linkedSignal(() => {
    sessionKey();
    return createStepState(untracked(steps));
  });
  const step = computed(() => state().currentStep.name);
  const employmentId = linkedSignal(() => {
    sessionKey();
    return resumedEmploymentId();
  });
  const isValidating = signal(false);
  const isSendingInvite = signal(false);
  const isInvitationAccepted = linkedSignal({
    source: () => employmentId(),
    computation: () => false,
  });

  const onboardingSteps = query(() => ({
    ...gpOnboardingStepsOptions(client, employmentId() ?? ''),
    enabled: Boolean(employmentId()),
    select: selectGPOnboardingSteps,
  }));

  const employmentQuery = query(() => {
    const id = resumedEmploymentId();
    return {
      ...employmentOptions(client, id ?? ''),
      enabled: Boolean(id),
      refetchOnWindowFocus: false,
      select: selectEmployment,
    };
  });

  const settledEmploymentId = signal<string | null>(null);
  effect(() => {
    const id = resumedEmploymentId();
    if (id && employmentQuery.isPending()) {
      settledEmploymentId.update((settledId) => (settledId === id ? id : null));
    } else {
      settledEmploymentId.set(id);
    }
  });

  const isSavedValuesStep = computed(
    () => step() === 'contract_details' || step() === 'administrative_details',
  );

  const hasSettledEmployment = computed(
    () =>
      resumedEmploymentId() !== null &&
      settledEmploymentId() === resumedEmploymentId(),
  );
  const isLoadingSavedValues = computed(
    () =>
      isSavedValuesStep() &&
      resumedEmploymentId() !== null &&
      !hasSettledEmployment(),
  );

  const savedValuesForStep = computed<Record<string, unknown>>(() => {
    if (!isSavedValuesStep() || !hasSettledEmployment()) {
      return {};
    }
    const employment = employmentQuery.data();
    const section =
      step() === 'contract_details'
        ? employment?.contract_details
        : employment?.administrative_details;
    return section ? omitUnsetSavedValues(section) : {};
  });

  const apiSteps = computed(() =>
    onboardingSteps.isSuccess() ? (onboardingSteps.data() ?? []) : [],
  );
  const isComplete = computed(() => selectIsGPOnboardingComplete(apiSteps()));

  const legalEntitiesQuery = query(() => ({
    ...gpLegalEntitiesOptions(client, companyId()),
    enabled: Boolean(companyId()),
    refetchOnWindowFocus: false,
    select: selectGPLegalEntities,
  }));

  const legalEntities = computed(() => legalEntitiesQuery.data() ?? []);

  const isErrorLegalEntities = computed(() => legalEntitiesQuery.isError());

  const resolvedLegalEntityId = computed(() =>
    selectDefaultGPLegalEntityId(legalEntities(), legalEntityId()),
  );

  const currentForm = computed(() => GP_ADMIN_FORM_BY_STEP[step()]);
  const isSelectCountryPhase = computed(
    () => step() === 'select_country' && !countryCode(),
  );
  const countriesQuery = query(() => ({
    ...countriesOptions(client, 'gp-admin'),
    enabled: isSelectCountryPhase(),
    select: selectGPCountryOptions,
  }));
  const countryPickerSchema = computed(() => {
    const options = countriesQuery.data();
    return options ? buildGPSelectCountrySchema(options) : undefined;
  });

  const requestedSchemaKey = computed(() => {
    const form = currentForm();
    const country = countryCode();
    const id = employmentId() ?? undefined;
    const needsEmployment = form !== 'global_payroll_basic_information';
    if (!form || !country || (needsEmployment && !id)) {
      return null;
    }
    return `${form}:${country}:${id ?? ''}`;
  });

  const schemaQuery = query(() => {
    const form = currentForm() ?? 'global_payroll_basic_information';
    const country = countryCode() ?? '';
    const id = employmentId() ?? undefined;
    return {
      ...gpFormSchemaOptions(client, country, form, id),
      enabled: requestedSchemaKey() !== null,
      select: selectGPFormSchema,
    };
  });

  const settledSchemaKey = signal<string | null>(null);
  effect(() => {
    settledSchemaKey.set(requestedSchemaKey());
  });

  const hasSettledSchema = computed(
    () =>
      requestedSchemaKey() !== null &&
      settledSchemaKey() === requestedSchemaKey(),
  );

  const schema = computed(() =>
    hasSettledSchema() ? schemaQuery.data() : undefined,
  );

  const formSchema = computed(() =>
    isSelectCountryPhase()
      ? countryPickerSchema()
      : isLoadingSavedValues()
        ? undefined
        : schema(),
  );
  const formKey = computed(
    () => `${step()}:${countryCode()}:${employmentId() ?? ''}`,
  );

  const store = createFormStore({
    fieldComponents: inject(FIELD_COMPONENTS, { optional: true }) ?? undefined,
    schema: formSchema,
    key: formKey,
    defaultValues: savedValuesForStep,
    partnerValues: () => initialValuesForStep(initialValues?.(), step()),
    draftValues: () => {
      const draft = getStepValues(state(), step());
      return step() === 'select_country'
        ? { ...draft, country_code: countryCode() ?? '' }
        : draft;
    },
    onValuesChange: syncFormCountry,
  });

  function syncFormCountry(values: Record<string, unknown>) {
    if (step() !== 'select_country') {
      return;
    }
    const lockedCountry = savingCountry();
    if (lockedCountry) {
      if (values.country_code !== lockedCountry) {
        store
          .fields()
          .find((field) => field.key === 'country_code')
          ?.control?.setValue(lockedCountry, { emitEvent: false });
      }
      return;
    }
    const country = countryFromValues(values);
    if (country && country !== countryCode()) {
      state.update((current) => setStepFieldValues(current, values));
      pickedCountry.set(country);
    }
  }

  const failure = linkedSignal<
    {
      step: PayrollAdminStep;
      countryCode: string | undefined;
      employmentId: string | null;
    },
    { error: unknown; form?: GPAdminForm; schema?: FormSchema } | null
  >({
    source: () => ({
      step: step(),
      countryCode: countryCode(),
      employmentId: employmentId(),
    }),
    computation: () => null,
  });

  const submitError = computed<SubmitError | null>(() => {
    const current = failure();
    return current
      ? toGPSubmitError(
          current.error,
          current.form,
          current.schema && current.schema === schema()
            ? store.isShownOnField
            : undefined,
        )
      : null;
  });

  function clearSubmitError() {
    failure.set(null);
    store.clearServerErrors();
  }

  const createEmployment = mutation(() => createGPEmploymentMutation(client));
  const updateBasicInformation = mutation(() =>
    updateGPBasicInformationMutation(client),
  );
  const updateContractDetails = mutation(() =>
    updateGPContractDetailsMutation(client),
  );
  const updateAdministrativeDetails = mutation(() =>
    updateGPAdministrativeDetailsMutation(client),
  );
  const invite = mutation(() => inviteGPEmployeeMutation(client));

  const isSubmitting = computed(
    () =>
      isValidating() ||
      isSendingInvite() ||
      createEmployment.isPending() ||
      updateBasicInformation.isPending() ||
      updateContractDetails.isPending() ||
      updateAdministrativeDetails.isPending() ||
      invite.isPending(),
  );

  const loadError = computed(() =>
    isSelectCountryPhase()
      ? (countriesQuery.error() ?? null)
      : hasSettledSchema()
        ? (schemaQuery.error() ?? null)
        : null,
  );

  const isLoading = computed(
    () =>
      !companyId() ||
      legalEntitiesQuery.isPending() ||
      onboardingSteps.isLoading() ||
      isLoadingSavedValues() ||
      (Boolean(currentForm()) && !formSchema() && !loadError()),
  );

  async function saveStep(
    submittedStep: PayrollAdminStep,
    values: Record<string, unknown>,
    id: string | null,
    submittedSessionKey: number,
    isCurrentEmployment: () => boolean,
  ): Promise<SavedStepResponse> {
    switch (submittedStep) {
      case 'select_country': {
        const country = countryFromValues(values) ?? countryCode();
        if (!country) {
          throw new Error('Country code is required to create an employment.');
        }
        if (id) {
          const response = await updateBasicInformation.mutateAsync({
            employmentId: id,
            basicInformation: values,
          });
          return response.data;
        }
        const legalEntity = resolvedLegalEntityId();
        if (!legalEntity) {
          throw new Error(
            'No GP-enabled legal entity available. Cannot create an employment.',
          );
        }
        const created = await createEmployment.mutateAsync({
          countryCode: country,
          legalEntityId: legalEntity,
          basicInformation: values,
        });
        if (isCurrentEmployment()) {
          createdEmployment.set({
            id: created.employmentId,
            sessionKey: submittedSessionKey,
          });
          employmentId.set(created.employmentId);
        }
        return created.data;
      }
      case 'contract_details': {
        const response = await updateContractDetails.mutateAsync({
          employmentId: id as string,
          contractDetails: values,
        });
        return response.data;
      }
      case 'administrative_details': {
        const response = await updateAdministrativeDetails.mutateAsync({
          employmentId: id as string,
          administrativeDetails: values,
        });
        return response.data;
      }
      default:
        return undefined;
    }
  }

  async function submit(): Promise<PayrollAdminCommandResult> {
    const submittedStep = step();
    const submittedEmploymentId = employmentId();
    const context = {
      action: 'submit',
      step: submittedStep,
      employmentId: submittedEmploymentId,
    } as const;
    if (isSubmitting()) {
      return { ...context, status: 'skipped', reason: 'busy' };
    }
    if (submittedStep !== 'select_country' && !submittedEmploymentId) {
      return { ...context, status: 'skipped', reason: 'missing-employment' };
    }
    const activeFormSchema = formSchema();
    const submittedForm = currentForm();
    if (!activeFormSchema || !submittedForm) {
      return { ...context, status: 'skipped', reason: 'form-unavailable' };
    }
    const submittedSessionKey = sessionKey();
    const submittedResumedEmploymentId = resumedEmploymentId();
    const isCurrentEmployment = () => sessionKey() === submittedSessionKey;
    const submittedCountry = countryCode();
    const submittedInputCountry = inputCountryCode();
    const submittedSchema = schema();
    const submittedValues = store.rawValues();
    clearSubmitError();
    isValidating.set(true);
    try {
      let response: SavedStepResponse;
      try {
        if (submittedStep === 'select_country') {
          const rawCountry = countryFromValues(submittedValues);
          if (rawCountry && rawCountry !== submittedCountry) {
            syncFormCountry(submittedValues);
            return { ...context, status: 'skipped', reason: 'form-changed' };
          }
        }
        const { hasErrors, values } = await store.submit();
        if (!isCurrentEmployment()) {
          return {
            ...context,
            status: 'skipped',
            reason: 'employment-changed',
          };
        }
        if (
          submittedCountry !== countryCode() ||
          (submittedStep === 'select_country' &&
            step() === submittedStep &&
            activeFormSchema !== formSchema())
        ) {
          return { ...context, status: 'skipped', reason: 'form-changed' };
        }
        if (hasErrors) {
          return { ...context, status: 'invalid' };
        }
        if (submittedStep === 'select_country') {
          const parsedCountry = countryFromValues(values);
          if (parsedCountry && parsedCountry !== submittedCountry) {
            syncFormCountry(values);
            return { ...context, status: 'skipped', reason: 'form-changed' };
          }
          savingCountry.set(submittedCountry);
        }
        response = await saveStep(
          submittedStep,
          values,
          submittedEmploymentId,
          submittedSessionKey,
          isCurrentEmployment,
        );
        if (
          submittedEmploymentId &&
          submittedResumedEmploymentId &&
          (submittedStep === 'contract_details' ||
            submittedStep === 'administrative_details')
        ) {
          await refetchSavedEmployment(submittedEmploymentId);
        }
        if (isCurrentEmployment() && submittedEmploymentId) {
          await refetchSteps();
        }
      } catch (error) {
        if (!isCurrentEmployment()) {
          return {
            ...context,
            status: 'skipped',
            reason: 'employment-changed',
          };
        }
        const errorSchema =
          savingCountry() && submittedInputCountry !== inputCountryCode()
            ? undefined
            : submittedSchema;
        failure.set({ error, form: submittedForm, schema: errorSchema });
        if (errorSchema && errorSchema === schema()) {
          store.showServerErrors(
            toGPSubmitError(error, submittedForm).fieldErrors,
          );
        }
        const result: PayrollAdminCommandFailure = {
          ...context,
          status: 'failed',
          error: toGPStepError(error, submittedForm),
        };
        onError?.(result);
        return result;
      }
      if (!isCurrentEmployment()) {
        return { ...context, status: 'skipped', reason: 'employment-changed' };
      }
      const result: PayrollAdminCommandSuccess = {
        ...context,
        status: 'succeeded',
        response,
      };
      onSuccess?.(result);
      if (isCurrentEmployment()) {
        state.update((current) =>
          advanceStep(
            transitionToStep(current, steps(), submittedStep),
            submittedValues,
          ),
        );
      }
      return result;
    } finally {
      if (isCurrentEmployment()) {
        const country = savingCountry();
        if (country) {
          pickedCountry.set(country);
          savingCountry.set(undefined);
        }
      }
      isValidating.set(false);
    }
  }

  let latestStepsRefresh = Promise.resolve();

  async function refetchSavedEmployment(id: string) {
    const filters = {
      queryKey: scopedOptions(employmentOptions(client, id)).queryKey,
      exact: true,
    };
    await queryClient.cancelQueries(filters);
    await queryClient.invalidateQueries(filters);
  }

  async function refetchSteps() {
    const id = employmentId();
    if (!id) {
      return;
    }
    latestStepsRefresh = (async () => {
      await queryClient.cancelQueries({
        queryKey: scopedOptions(gpOnboardingStepsOptions(client, id)).queryKey,
        exact: true,
      });
      if (employmentId() !== id) {
        return;
      }
      await onboardingSteps.refetch();
    })();
    let observedRefresh: Promise<void>;
    do {
      observedRefresh = latestStepsRefresh;
      await observedRefresh;
    } while (observedRefresh !== latestStepsRefresh);
  }

  async function sendInvite(): Promise<PayrollAdminCommandResult> {
    const id = employmentId();
    const context = {
      action: 'sendInvite',
      step: step(),
      employmentId: id,
    } as const;
    if (!id) {
      return { ...context, status: 'skipped', reason: 'missing-employment' };
    }
    if (isSubmitting()) {
      return { ...context, status: 'skipped', reason: 'busy' };
    }
    if (isInvitationAccepted()) {
      return { ...context, status: 'skipped', reason: 'already-invited' };
    }
    const submittedSessionKey = sessionKey();
    const isCurrentEmployment = () => sessionKey() === submittedSessionKey;
    isSendingInvite.set(true);
    try {
      failure.set(null);
      let response: SuccessResponse | undefined;
      try {
        const invitation = await invite.mutateAsync({ employmentId: id });
        response = invitation.data;
      } catch (error) {
        if (!isCurrentEmployment()) {
          return {
            ...context,
            status: 'skipped',
            reason: 'employment-changed',
          };
        }
        failure.set({ error });
        const result: PayrollAdminCommandFailure = {
          ...context,
          status: 'failed',
          error: toGPStepError(error),
        };
        onError?.(result);
        return result;
      }
      if (!isCurrentEmployment()) {
        return { ...context, status: 'skipped', reason: 'employment-changed' };
      }
      isInvitationAccepted.set(true);
      const result: PayrollAdminCommandSuccess = {
        ...context,
        status: 'succeeded',
        response,
      };
      onSuccess?.(result);
      if (isCurrentEmployment()) {
        await refetchSteps();
      }
      return result;
    } finally {
      isSendingInvite.set(false);
    }
  }

  function advanceStep(
    current: StepState<PayrollAdminStep>,
    values: Record<string, unknown>,
  ) {
    const next = goToNextStep(current, steps());
    if (next === current) {
      return current;
    }
    return setStepFieldValues(
      next,
      { ...getStepValues(current), ...values },
      current.currentStep.name,
    );
  }

  function next() {
    state.update((current) => advanceStep(current, store.rawValues()));
  }

  function back() {
    if (isSubmitting()) {
      return;
    }
    const current = state();
    const previous = goToPreviousStep(current, steps());
    if (previous === current) {
      return;
    }
    const values = store.rawValues();
    clearSubmitError();
    state.set(
      setStepFieldValues(
        previous,
        { ...getStepValues(current), ...values },
        current.currentStep.name,
      ),
    );
  }

  function goToStep(target: PayrollAdminStep) {
    state.update((current) => {
      const next = transitionToStep(current, steps(), target);
      if (target === current.currentStep.name || isSubmitting()) {
        return next;
      }
      return setStepFieldValues(
        next,
        { ...getStepValues(current), ...store.rawValues() },
        current.currentStep.name,
      );
    });
  }

  return {
    step,
    countryCode,
    employmentId: employmentId.asReadonly(),
    legalEntityId: resolvedLegalEntityId,
    legalEntities,
    isErrorLegalEntities,
    fields: store.fields,
    isLoading,
    loadError,
    onboardingStatusError: onboardingSteps.error,
    isFetchingOnboardingStatus: onboardingSteps.isFetching,
    submitError,
    isSubmitting,
    apiSteps,
    isComplete,
    isInvitationAccepted: isInvitationAccepted.asReadonly(),
    submit,
    sendInvite,
    refetchSteps,
    refreshOnboardingStatus: refetchSteps,
    next,
    back,
    goToStep,
  };
}
