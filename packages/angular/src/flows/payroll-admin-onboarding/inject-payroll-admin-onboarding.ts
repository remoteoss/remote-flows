import {
  computed,
  DestroyRef,
  effect,
  inject,
  linkedSignal,
  signal,
  Signal,
  untracked,
} from '@angular/core';
import { notifyManager } from '@tanstack/angular-query-experimental';
import {
  buildGPSelectCountrySchema,
  countriesOptions,
  createGPEmploymentMutation,
  createGPAdminStepState,
  createGPInvitationTracker,
  GP_ADMIN_FORM_BY_STEP,
  type GPAdminForm,
  getGPAdminDraft,
  getGPAdminSchemaRequest,
  gpFormSchemaOptions,
  gpLegalEntitiesOptions,
  gpOnboardingStepsOptions,
  inviteGPEmployeeMutation,
  type NormalizedFieldError,
  omitUnsetSavedValues,
  reduceGPAdminStep,
  RequestError,
  selectDefaultGPLegalEntityId,
  selectEmployment,
  selectGPCountryOptions,
  selectGPFormSchema,
  selectGPLegalEntities,
  selectGPOnboardingSteps,
  selectIsGPOnboardingComplete,
  strictEmploymentOptions,
  toGPStepError,
  toGPSubmitError,
  updateGPAdministrativeDetailsMutation,
  updateGPBasicInformationMutation,
  updateGPContractDetailsMutation,
} from '@remoteoss/remote-flows-core';
import { FIELD_COMPONENTS } from '../../forms/field-contract';
import { createFormStore } from '../../forms/form-store';
import { REMOTE_CLIENT } from '../../provide-remote-flows';
import { injectRemoteQueries } from '../../remote-query';
import type { SubmitError } from '../errors';
import type {
  PayrollAdminCommandFailure,
  PayrollAdminCommandResult,
  PayrollAdminCommandSuccess,
  PayrollAdminInitialValues,
  PayrollAdminOnboardingBag,
  PayrollAdminOnboardingConfig,
  PayrollAdminOnboardingResult,
  PayrollAdminStep,
} from './types';

type WriteTarget = {
  employmentId: string | null;
  legalEntityId: string | undefined;
  command: CommandToken;
};

type CommandToken = {
  sessionKey: number;
  kind: 'write' | 'refresh';
};

type SessionCommands = {
  write?: CommandToken;
  refresh?: { command: CommandToken; settled: Promise<void> };
};

type PayrollAdminOnboardingOptions = {
  companyId: Signal<PayrollAdminOnboardingConfig['companyId']>;
  countryCode?: Signal<PayrollAdminOnboardingConfig['countryCode']>;
  legalEntityId: Signal<PayrollAdminOnboardingConfig['legalEntityId']>;
  employmentId?: Signal<PayrollAdminOnboardingConfig['employmentId']>;
  initialValues?: Signal<PayrollAdminOnboardingConfig['initialValues']>;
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
}: PayrollAdminOnboardingOptions): PayrollAdminOnboardingBag {
  const client = inject(REMOTE_CLIENT);
  const { query, mutation, queryClient, queryKey } = injectRemoteQueries();
  const destroyRef = inject(DestroyRef);
  const destroyed = signal(false);
  destroyRef.onDestroy(() => destroyed.set(true));

  const inputCountryCode = computed(
    () =>
      providedCountryCode?.() ||
      countryFromValues(initialValues?.()?.basic_information),
  );
  const createdEmployment = signal<{ id: string; sessionKey: number } | null>(
    null,
  );
  const employmentSession = linkedSignal<
    { companyId: string; employmentId: string | null },
    { key: number; resumedId: string | null }
  >({
    source: () => ({
      companyId: companyId(),
      employmentId: initialEmploymentId?.() || null,
    }),
    computation: (next, previous) => {
      if (!previous) {
        return { key: 0, resumedId: next.employmentId };
      }
      const companyChanged = next.companyId !== previous.source.companyId;
      const employmentChanged =
        next.employmentId !== previous.source.employmentId;
      if (!companyChanged && !employmentChanged) {
        return previous.value;
      }
      const created = untracked(createdEmployment);
      if (
        !companyChanged &&
        previous.value.resumedId === null &&
        created &&
        created.id === next.employmentId &&
        created.sessionKey === previous.value.key
      ) {
        return previous.value;
      }
      return {
        key: previous.value.key + 1,
        resumedId: employmentChanged ? next.employmentId : null,
      };
    },
  });
  const sessionKey = computed(() => employmentSession().key);
  const resumedEmploymentId = computed(() => employmentSession().resumedId);
  const employmentId = linkedSignal(() => {
    sessionKey();
    return resumedEmploymentId();
  });
  const pickedCountry = linkedSignal({
    source: () => ({
      sessionKey: sessionKey(),
      explicitCountry: providedCountryCode?.(),
      countryCode: inputCountryCode(),
    }),
    computation: (next, previous): string | undefined => {
      const clearedExplicitCountry =
        previous?.source.explicitCountry && !next.explicitCountry;
      if (
        (clearedExplicitCountry || !next.countryCode) &&
        previous?.source.sessionKey === next.sessionKey &&
        untracked(employmentId)
      ) {
        return previous.value;
      }
      return next.countryCode;
    },
  });
  const savingCountry = linkedSignal({
    source: sessionKey,
    computation: (): string | undefined => undefined,
  });
  const countryCode = computed(() => savingCountry() ?? pickedCountry());

  const stepContext = computed(() => ({
    countryCode: countryCode(),
    employmentId: employmentId(),
    initialEmploymentId: resumedEmploymentId(),
  }));
  const state = linkedSignal({
    source: () => ({
      sessionKey: sessionKey(),
      context: stepContext(),
      inputCountryCode: inputCountryCode(),
    }),
    computation: (next, previous): ReturnType<typeof createGPAdminStepState> =>
      previous && previous.source.sessionKey === next.sessionKey
        ? reduceGPAdminStep(
            previous.value,
            { type: 'sync', inputCountryCode: next.inputCountryCode },
            next.context,
          )
        : createGPAdminStepState(next.context),
  });
  const step = computed(() => state().navigation.currentStep.name);
  const commands = linkedSignal<number, SessionCommands>({
    source: sessionKey,
    computation: () => ({}),
  });
  const acceptedInvitations = signal<ReadonlySet<string>>(new Set());
  const invitations = createGPInvitationTracker((ids) =>
    acceptedInvitations.set(ids),
  );
  const isInvitationAccepted = computed(() => {
    const id = employmentId();
    return id !== null && acceptedInvitations().has(id);
  });

  const onboardingSteps = query(() => ({
    ...gpOnboardingStepsOptions(client, employmentId() ?? ''),
    enabled: Boolean(employmentId()),
    notifyOnChangeProps: 'all',
    throwOnError: false,
  }));

  const employmentQuery = query(() => {
    const id = resumedEmploymentId();
    return {
      ...strictEmploymentOptions(client, id ?? ''),
      enabled: Boolean(id),
      select: selectEmployment,
    };
  });

  const isFetchingUnsavedEmployment = computed(
    () =>
      employmentQuery.isPending() ||
      (employmentQuery.isFetching() && employmentQuery.data() === undefined),
  );

  const settledEmploymentId = signal<string | null>(null);
  effect(() => {
    const id = resumedEmploymentId();
    if (id && isFetchingUnsavedEmployment()) {
      settledEmploymentId.set(null);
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
      settledEmploymentId() === resumedEmploymentId() &&
      !isFetchingUnsavedEmployment(),
  );
  const isLoadingSavedValues = computed(
    () =>
      isSavedValuesStep() &&
      resumedEmploymentId() !== null &&
      !hasSettledEmployment(),
  );

  const savedEmploymentError = computed(() =>
    isSavedValuesStep() && hasSettledEmployment()
      ? employmentQuery.error()
      : null,
  );
  const isSavedEmploymentNotFound = computed(() => {
    const error = savedEmploymentError();
    return error instanceof RequestError && error.status === 404;
  });
  const savedValuesWarning = computed(() =>
    isSavedEmploymentNotFound()
      ? 'Saved employment details were not found. Review the form before continuing.'
      : null,
  );
  const savedValuesError = computed(() =>
    isSavedEmploymentNotFound() ? null : savedEmploymentError(),
  );

  const savedValuesForStep = computed<Record<string, unknown>>(() => {
    if (
      !isSavedValuesStep() ||
      !hasSettledEmployment() ||
      isSavedEmploymentNotFound()
    ) {
      return {};
    }
    const employment = employmentQuery.data();
    const section =
      step() === 'contract_details'
        ? employment?.contract_details
        : employment?.administrative_details;
    return section ? omitUnsetSavedValues(section) : {};
  });

  const apiSteps = computed(() => {
    const data = onboardingSteps.data();
    return onboardingSteps.isSuccess() && data
      ? selectGPOnboardingSteps(data)
      : [];
  });
  const isComplete = computed(() => selectIsGPOnboardingComplete(apiSteps()));

  const legalEntitiesQuery = query(() => {
    const requestedCompanyId = companyId();
    return {
      ...gpLegalEntitiesOptions(client, requestedCompanyId),
      enabled: Boolean(requestedCompanyId),
      select: (response: Parameters<typeof selectGPLegalEntities>[0]) => ({
        companyId: requestedCompanyId,
        entities: selectGPLegalEntities(response),
      }),
    };
  });

  const providedLegalEntityId = linkedSignal({
    source: () => ({ companyId: companyId(), legalEntityId: legalEntityId() }),
    computation: (next, previous): string | undefined => {
      if (!previous || next.legalEntityId !== previous.source.legalEntityId) {
        return next.legalEntityId;
      }
      return next.companyId === previous.source.companyId
        ? previous.value
        : undefined;
    },
  });
  const settledLegalEntitiesCompany = signal<string | null>(null);
  effect(() => {
    providedLegalEntityId();
    settledLegalEntitiesCompany.set(companyId());
  });
  const hasSettledLegalEntities = computed(
    () => settledLegalEntitiesCompany() === companyId(),
  );
  const legalEntities = computed(() => {
    const result = legalEntitiesQuery.data();
    return result?.companyId === companyId() ? result.entities : [];
  });

  const isErrorLegalEntities = computed(
    () => hasSettledLegalEntities() && legalEntitiesQuery.isError(),
  );

  const resolvedLegalEntityId = computed(() =>
    selectDefaultGPLegalEntityId(legalEntities(), providedLegalEntityId()),
  );

  const currentForm = computed(() => GP_ADMIN_FORM_BY_STEP[step()]);
  const schemaRequest = computed(() =>
    getGPAdminSchemaRequest(step(), stepContext()),
  );
  const isSelectCountryPhase = computed(
    () => schemaRequest()?.kind === 'countries',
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

  const schemaOptions = computed(() => {
    const request = schemaRequest();
    return request?.kind === 'form'
      ? gpFormSchemaOptions(
          client,
          request.countryCode,
          request.form,
          request.employmentId,
        )
      : null;
  });

  const requestedSchemaKey = computed(() => {
    const options = schemaOptions();
    return options ? JSON.stringify(options.queryKey) : null;
  });

  const schemaQuery = query(() => {
    const options = schemaOptions();
    return {
      ...(options ??
        gpFormSchemaOptions(client, '', 'global_payroll_basic_information')),
      enabled: options !== null,
      ...(step() === 'select_country' && employmentId()
        ? { staleTime: Infinity }
        : {}),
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
      : isLoadingSavedValues() ||
          (savedValuesError() && !employmentQuery.data())
        ? undefined
        : schema(),
  );
  const formKey = computed(
    () => `${sessionKey()}:${step()}:${countryCode()}:${employmentId() ?? ''}`,
  );

  const store = createFormStore({
    fieldComponents: inject(FIELD_COMPONENTS, { optional: true }) ?? undefined,
    schema: formSchema,
    key: formKey,
    defaultValues: savedValuesForStep,
    partnerValues: () => initialValuesForStep(initialValues?.(), step()),
    draftValues: () => getGPAdminDraft(state(), countryCode()),
    onValuesChange: syncFormCountry,
  });

  function syncFormCountry(values: Record<string, unknown>) {
    if (step() !== 'select_country') {
      return;
    }
    const lockedCountry = savingCountry();
    if (lockedCountry) {
      if (values.country_code !== lockedCountry) {
        const field = store
          .fields()
          .find((field) => field.key === 'country_code');
        if (field?.kind === 'leaf') {
          field.control.setValue(lockedCountry, { emitEvent: false });
        }
      }
      return;
    }
    const country = countryFromValues(values);
    if (country && country !== countryCode()) {
      state.update((current) =>
        reduceGPAdminStep(
          current,
          { type: 'pick-country', values },
          stepContext(),
        ),
      );
      pickedCountry.set(country);
    }
  }

  const failure = linkedSignal<
    {
      sessionKey: number;
      step: PayrollAdminStep;
      countryCode: string | undefined;
      employmentId: string | null;
    },
    {
      error: unknown;
      form?: GPAdminForm;
      isShownOnField?: (fieldError: NormalizedFieldError) => boolean;
    } | null
  >({
    source: () => ({
      sessionKey: sessionKey(),
      step: step(),
      countryCode: countryCode(),
      employmentId: employmentId(),
    }),
    computation: () => null,
  });

  const submitError = computed<SubmitError | null>(() => {
    const current = failure();
    return current
      ? toGPSubmitError(current.error, current.form, current.isShownOnField)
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

  const isSubmitting = computed(() => !destroyed() && !!commands().write);

  const loadError = computed(() =>
    isSelectCountryPhase()
      ? (countriesQuery.error() ?? null)
      : (savedValuesError() ??
        (hasSettledSchema() ? (schemaQuery.error() ?? null) : null)),
  );

  const isLoading = computed(
    () =>
      !companyId() ||
      !hasSettledLegalEntities() ||
      legalEntitiesQuery.isPending() ||
      onboardingSteps.isLoading() ||
      isLoadingSavedValues() ||
      (Boolean(currentForm()) && !formSchema() && !loadError()),
  );

  function isCurrentSession(command: CommandToken) {
    return !destroyed() && command.sessionKey === sessionKey();
  }

  function isCurrentCommand(command: CommandToken) {
    return (
      isCurrentSession(command) &&
      command ===
        (command.kind === 'write'
          ? commands().write
          : commands().refresh?.command)
    );
  }

  function startWrite(): CommandToken {
    const command = { sessionKey: sessionKey(), kind: 'write' } as const;
    commands.update((current) => ({ ...current, write: command }));
    return command;
  }

  function finishWrite(command: CommandToken) {
    if (isCurrentCommand(command)) {
      commands.update((current) => ({ ...current, write: undefined }));
    }
  }

  async function saveStep(
    submittedStep: PayrollAdminStep,
    values: Record<string, unknown>,
    target: WriteTarget,
    country: string | undefined,
  ): Promise<PayrollAdminOnboardingResult> {
    const { employmentId: id, legalEntityId } = target;
    switch (submittedStep) {
      case 'select_country': {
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
        if (!legalEntityId) {
          throw new Error(
            'No GP-enabled legal entity available. Cannot create an employment.',
          );
        }
        const created = await createEmployment.mutateAsync({
          countryCode: country,
          legalEntityId,
          basicInformation: values,
        });
        if (isCurrentCommand(target.command)) {
          createdEmployment.set({
            id: created.employmentId,
            sessionKey: target.command.sessionKey,
          });
          employmentId.set(created.employmentId);
        }
        return created.data;
      }
      case 'contract_details': {
        if (!id) {
          throw new Error(
            'An employment is required to save contract details.',
          );
        }
        const response = await updateContractDetails.mutateAsync({
          employmentId: id,
          contractDetails: values,
        });
        return response.data;
      }
      case 'administrative_details': {
        if (!id) {
          throw new Error(
            'An employment is required to save administrative details.',
          );
        }
        const response = await updateAdministrativeDetails.mutateAsync({
          employmentId: id,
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
    if (destroyed()) {
      return { ...context, status: 'skipped', reason: 'employment-changed' };
    }
    if (isSubmitting()) {
      return { ...context, status: 'skipped', reason: 'busy' };
    }
    if (submittedStep !== 'select_country' && !submittedEmploymentId) {
      return { ...context, status: 'skipped', reason: 'missing-employment' };
    }
    const activeFormSchema = formSchema();
    const submittedForm = currentForm();
    if (!activeFormSchema || !submittedForm || savedValuesError()) {
      return { ...context, status: 'skipped', reason: 'form-unavailable' };
    }
    const target: WriteTarget = {
      employmentId: submittedEmploymentId,
      legalEntityId: resolvedLegalEntityId(),
      command: startWrite(),
    };
    const submittedResumedEmploymentId = resumedEmploymentId();
    const submittedCountry = countryCode();
    const submittedInputCountry = inputCountryCode();
    const submittedSchema = schema();
    const submittedValues = store.rawValues();
    try {
      clearSubmitError();
      let response: PayrollAdminOnboardingResult;
      let showServerErrors: Awaited<
        ReturnType<typeof store.submit>
      >['showServerErrors'];
      try {
        if (submittedStep === 'select_country') {
          const rawCountry = countryFromValues(submittedValues);
          if (rawCountry && rawCountry !== submittedCountry) {
            syncFormCountry(submittedValues);
            return { ...context, status: 'skipped', reason: 'form-changed' };
          }
        }
        const submission = await store.submit({ trackServerErrors: true });
        const { hasErrors, values } = submission;
        if (!isCurrentCommand(target.command)) {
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
        showServerErrors = submission.showServerErrors;
        response = await saveStep(
          submittedStep,
          values,
          target,
          submittedCountry,
        );
        if (!isCurrentCommand(target.command)) {
          return {
            ...context,
            status: 'skipped',
            reason: 'employment-changed',
          };
        }
        if (
          target.employmentId &&
          submittedResumedEmploymentId &&
          (submittedStep === 'contract_details' ||
            submittedStep === 'administrative_details')
        ) {
          await refetchSavedEmployment(target.command, target.employmentId);
        }
        if (isCurrentCommand(target.command) && target.employmentId) {
          await refreshOnboardingStatus();
        }
      } catch (error) {
        if (!isCurrentCommand(target.command)) {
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
        const isShownOnField =
          errorSchema && errorSchema === schema()
            ? showServerErrors?.(
                toGPSubmitError(error, submittedForm).fieldErrors,
              )
            : undefined;
        failure.set({ error, form: submittedForm, isShownOnField });
        const result: PayrollAdminCommandFailure = {
          ...context,
          status: 'failed',
          error: toGPStepError(error, submittedForm),
        };
        onError?.(result);
        return result;
      }
      if (!isCurrentCommand(target.command)) {
        return { ...context, status: 'skipped', reason: 'employment-changed' };
      }
      const result: PayrollAdminCommandSuccess = {
        ...context,
        status: 'succeeded',
        response,
      };
      onSuccess?.(result);
      if (isCurrentCommand(target.command)) {
        state.update((current) =>
          reduceGPAdminStep(
            current,
            { type: 'submitted', step: submittedStep, values: submittedValues },
            stepContext(),
          ),
        );
      }
      return result;
    } finally {
      if (isCurrentCommand(target.command)) {
        const country = savingCountry();
        if (country) {
          pickedCountry.set(country);
          savingCountry.set(undefined);
        }
      }
      finishWrite(target.command);
    }
  }

  async function refetchSavedEmployment(command: CommandToken, id: string) {
    const filters = {
      queryKey: queryKey(strictEmploymentOptions(client, id).queryKey),
      exact: true,
    };
    await queryClient.cancelQueries(filters);
    if (isCurrentCommand(command)) {
      await queryClient.invalidateQueries(filters);
    }
  }

  async function refreshOnboardingStatus() {
    if (destroyed()) {
      return;
    }
    const id = employmentId();
    if (!id) {
      return;
    }
    const command = { sessionKey: sessionKey(), kind: 'refresh' } as const;
    const stepsOptions = gpOnboardingStepsOptions(client, id);
    const settled = (async () => {
      await queryClient.cancelQueries({
        queryKey: queryKey(stepsOptions.queryKey),
        exact: true,
      });
      if (isCurrentCommand(command)) {
        await onboardingSteps.refetch();
        await new Promise<void>((resolve) => notifyManager.schedule(resolve));
      }
    })();
    let refresh: SessionCommands['refresh'] = { command, settled };
    commands.update((current) => ({ ...current, refresh }));
    while (refresh && isCurrentSession(command)) {
      await refresh.settled;
      if (!isCurrentSession(command) || refresh === commands().refresh) {
        return;
      }
      refresh = commands().refresh;
    }
  }

  async function sendInvite(): Promise<PayrollAdminCommandResult> {
    const id = employmentId();
    const context = {
      action: 'sendInvite',
      step: step(),
      employmentId: id,
    } as const;
    if (destroyed()) {
      return { ...context, status: 'skipped', reason: 'employment-changed' };
    }
    if (!id) {
      return { ...context, status: 'skipped', reason: 'missing-employment' };
    }
    if (isSubmitting()) {
      return { ...context, status: 'skipped', reason: 'busy' };
    }
    const invitation = invitations.start(id);
    if (invitation.status !== 'started') {
      return { ...context, status: 'skipped', reason: invitation.status };
    }
    const command = startWrite();
    try {
      failure.set(null);
      let response: PayrollAdminOnboardingResult;
      try {
        const result = await invite.mutateAsync({ employmentId: id });
        response = result.data as PayrollAdminOnboardingResult;
      } catch (error) {
        invitation.finish(false);
        if (!isCurrentCommand(command)) {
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
      invitation.finish(true);
      if (
        isCurrentCommand(command) ||
        (!destroyed() && employmentId() === id)
      ) {
        await refreshOnboardingStatus();
      } else {
        await queryClient.invalidateQueries({
          queryKey: queryKey(gpOnboardingStepsOptions(client, id).queryKey),
          exact: true,
          refetchType: 'none',
        });
      }
      if (!isCurrentCommand(command)) {
        return { ...context, status: 'skipped', reason: 'employment-changed' };
      }
      const result: PayrollAdminCommandSuccess = {
        ...context,
        status: 'succeeded',
        response,
      };
      onSuccess?.(result);
      return result;
    } finally {
      finishWrite(command);
    }
  }

  function next() {
    state.update((current) =>
      reduceGPAdminStep(
        current,
        {
          type: 'next',
          values: isSubmitting() ? undefined : store.rawValues(),
        },
        stepContext(),
      ),
    );
  }

  function back() {
    if (isSubmitting()) {
      return;
    }
    const current = state();
    const previous = reduceGPAdminStep(
      current,
      { type: 'back', values: store.rawValues() },
      stepContext(),
    );
    if (previous === current) {
      return;
    }
    clearSubmitError();
    state.set(previous);
  }

  function goToStep(target: PayrollAdminStep) {
    state.update((current) =>
      reduceGPAdminStep(
        current,
        {
          type: 'jump',
          step: target,
          values: isSubmitting() ? undefined : store.rawValues(),
        },
        stepContext(),
      ),
    );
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
    savedValuesWarning,
    onboardingStatusError: computed(() => onboardingSteps.error()),
    isFetchingOnboardingStatus: computed(() => onboardingSteps.isFetching()),
    submitError,
    isSubmitting,
    apiSteps,
    isComplete,
    isInvitationAccepted,
    submit,
    sendInvite,
    refreshOnboardingStatus,
    next,
    back,
    goToStep,
  };
}
