import {
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  Signal,
} from '@angular/core';
import {
  injectMutation,
  injectQuery,
  QueryClient,
} from '@tanstack/angular-query-experimental';
import {
  buildGPAdminSteps,
  createGPEmploymentMutation,
  createStepState,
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
  selectDefaultGPLegalEntityId,
  selectGPFormSchema,
  selectGPLegalEntities,
  selectGPOnboardingSteps,
  selectIsGPOnboardingComplete,
  setStepFieldValues,
  type StepState,
  type SubmitError,
  toGPStepError,
  toGPSubmitError,
  updateGPAdministrativeDetailsMutation,
  updateGPBasicInformationMutation,
  updateGPContractDetailsMutation,
} from '@remoteoss/remote-flows-core';
import { REMOTE_CLIENT } from '../../provide-remote-flows';
import { createFormStore } from '../../forms/form-store';

export type PayrollAdminStep = GPAdminStepName;

export type PayrollAdminInitialValues = {
  basic_information?: Record<string, unknown>;
  contract_details?: Record<string, unknown>;
  administrative_details?: Record<string, unknown>;
};

type FormSchema = ReturnType<typeof selectGPFormSchema>;

type PayrollAdminOnboardingOptions = {
  companyId: Signal<string>;
  countryCode: Signal<string>;
  legalEntityId: Signal<string | undefined>;
  initialValues?: Signal<PayrollAdminInitialValues | undefined>;
  onSuccess?: (data: unknown) => void;
  onError?: (error: GPStepError) => void;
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

export function injectPayrollAdminOnboarding({
  companyId,
  countryCode,
  legalEntityId,
  initialValues,
  onSuccess,
  onError,
}: PayrollAdminOnboardingOptions) {
  const client = inject(REMOTE_CLIENT);
  const queryClient = inject(QueryClient);

  const steps = buildGPAdminSteps(false);
  const state = signal(createStepState(steps));
  const step = computed(() => state().currentStep.name);
  const employmentId = signal<string | null>(null);
  const isValidating = signal(false);
  const isSendingInvite = signal(false);
  const isInvitationAccepted = signal(false);

  const onboardingSteps = injectQuery(() => ({
    ...gpOnboardingStepsOptions(client, employmentId() ?? ''),
    enabled: Boolean(employmentId()),
    select: selectGPOnboardingSteps,
  }));

  const apiSteps = computed(() =>
    onboardingSteps.isSuccess() ? (onboardingSteps.data() ?? []) : [],
  );
  const isComplete = computed(() => selectIsGPOnboardingComplete(apiSteps()));

  const legalEntitiesQuery = injectQuery(() => ({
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

  const schemaQuery = injectQuery(() => {
    const form = currentForm() ?? 'global_payroll_basic_information';
    const country = countryCode();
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

  const formKey = computed(() => `${step()}:${countryCode()}`);

  const store = createFormStore({
    schema,
    key: formKey,
    defaultValues: () => initialValuesForStep(initialValues?.(), step()),
    draftValues: () => getStepValues(state(), step()),
  });

  const failure = linkedSignal<
    { step: PayrollAdminStep; countryCode: string },
    { error: unknown; form?: GPAdminForm; schema?: FormSchema } | null
  >({
    source: () => ({ step: step(), countryCode: countryCode() }),
    computation: () => null,
  });

  const submitError = computed<SubmitError | null>(() => {
    const current = failure();
    return current
      ? toGPSubmitError(
          current.error,
          current.form,
          current.schema === schema() ? store.isShownOnField : undefined,
        )
      : null;
  });

  function clearSubmitError() {
    failure.set(null);
    store.clearServerErrors();
  }

  const createEmployment = injectMutation(() =>
    createGPEmploymentMutation(client),
  );
  const updateBasicInformation = injectMutation(() =>
    updateGPBasicInformationMutation(client),
  );
  const updateContractDetails = injectMutation(() =>
    updateGPContractDetailsMutation(client),
  );
  const updateAdministrativeDetails = injectMutation(() =>
    updateGPAdministrativeDetailsMutation(client),
  );
  const invite = injectMutation(() => inviteGPEmployeeMutation(client));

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
    hasSettledSchema() ? (schemaQuery.error() ?? null) : null,
  );

  const isLoading = computed(
    () =>
      !companyId() ||
      legalEntitiesQuery.isPending() ||
      onboardingSteps.isLoading() ||
      (Boolean(currentForm()) && !schema() && !loadError()),
  );

  async function saveStep(
    submittedStep: PayrollAdminStep,
    values: Record<string, unknown>,
  ): Promise<unknown> {
    const id = employmentId();
    switch (submittedStep) {
      case 'select_country': {
        if (id) {
          const response = await updateBasicInformation.mutateAsync({
            employmentId: id,
            basicInformation: values,
          });
          await refetchSteps();
          return response.data;
        }
        const legalEntity = resolvedLegalEntityId();
        if (!legalEntity) {
          throw new Error(
            'No GP-enabled legal entity available. Cannot create an employment.',
          );
        }
        const created = await createEmployment.mutateAsync({
          countryCode: countryCode(),
          legalEntityId: legalEntity,
          basicInformation: values,
        });
        employmentId.set(created.employmentId);
        return created.data;
      }
      case 'contract_details': {
        const response = await updateContractDetails.mutateAsync({
          employmentId: id as string,
          contractDetails: values,
        });
        await refetchSteps();
        return response.data;
      }
      case 'administrative_details': {
        const response = await updateAdministrativeDetails.mutateAsync({
          employmentId: id as string,
          administrativeDetails: values,
        });
        await refetchSteps();
        return response.data;
      }
      default:
        return undefined;
    }
  }

  async function onSubmit() {
    if (!schema() || isSubmitting()) {
      return;
    }
    const submittedStep = step();
    const submittedSchema = schema();
    const submittedForm = currentForm();
    const submittedValues = store.rawValues();
    clearSubmitError();
    isValidating.set(true);
    try {
      const { hasErrors, values } = await store.submit();
      if (hasErrors) {
        return;
      }
      const data = await saveStep(submittedStep, values);
      onSuccess?.(data);
      state.update((current) =>
        advanceStep(
          transitionToStep(current, steps, submittedStep),
          submittedValues,
        ),
      );
      return data;
    } catch (error) {
      failure.set({ error, form: submittedForm, schema: submittedSchema });
      if (submittedSchema === schema()) {
        store.showServerErrors(
          toGPSubmitError(error, submittedForm).fieldErrors,
        );
      }
      const stepError = toGPStepError(error, submittedForm);
      onError?.(stepError);
      throw stepError;
    } finally {
      isValidating.set(false);
    }
  }

  let latestStepsRefresh = Promise.resolve();

  async function refetchSteps() {
    const id = employmentId();
    if (!id) {
      return;
    }
    latestStepsRefresh = (async () => {
      await queryClient.cancelQueries({
        queryKey: gpOnboardingStepsOptions(client, id).queryKey,
        exact: true,
      });
      await onboardingSteps.refetch();
    })();
    let observedRefresh: Promise<void>;
    do {
      observedRefresh = latestStepsRefresh;
      await observedRefresh;
    } while (observedRefresh !== latestStepsRefresh);
  }

  async function sendInvite() {
    const id = employmentId();
    if (!id || isSubmitting() || isInvitationAccepted()) {
      return;
    }
    isSendingInvite.set(true);
    try {
      failure.set(null);
      try {
        const response = await invite.mutateAsync({ employmentId: id });
        isInvitationAccepted.set(true);
        onSuccess?.(response.data);
      } catch (error) {
        failure.set({ error });
        onError?.(toGPStepError(error));
        return;
      }
      await refetchSteps();
    } finally {
      isSendingInvite.set(false);
    }
  }

  function advanceStep(
    current: StepState<PayrollAdminStep>,
    values: Record<string, unknown>,
  ) {
    const next = goToNextStep(current, steps);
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
    const previous = goToPreviousStep(current, steps);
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
      const next = transitionToStep(current, steps, target);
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
    onSubmit,
    sendInvite,
    refetchSteps,
    refreshOnboardingStatus: refetchSteps,
    next,
    back,
    goToStep,
  };
}
