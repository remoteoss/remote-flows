import {
  computed,
  DestroyRef,
  effect,
  EnvironmentInjector,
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
  createGPEmploymentMutationWithVersion,
  createGPAdminStepState,
  createGPInvitationTracker,
  GP_ADMIN_FORM_BY_STEP,
  type GPAdminForm,
  type GPAdminSchemaVersion,
  getGPAdminDraft,
  getGPAdminSchemaRequest,
  gpFormSchemaOptionsWithVersion,
  gpLegalEntitiesOptions,
  gpOnboardingStepsOptions,
  inviteGPEmployeeMutation,
  type NormalizedFieldError,
  omitUnsetSavedValues,
  reduceGPAdminStep,
  RequestError,
  resolveGPAdminJsonSchemaVersion,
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
  updateGPAdministrativeDetailsMutationWithVersion,
  updateGPBasicInformationMutationWithVersion,
  updateGPContractDetailsMutationWithVersion,
} from '@remoteoss/remote-flows-core';
import { FIELD_COMPONENTS } from '../../forms/field-contract';
import { createFormStore } from '../../forms/form-store';
import { REMOTE_CLIENT } from '../../provide-remote-flows';
import { injectRemoteQueries, settleQueryKey } from '../../remote-query';
import { createAsyncCommand } from '../async-command';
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

type SubmitFailure = {
  error: unknown;
  form?: GPAdminForm;
  isShownOnField?: (fieldError: NormalizedFieldError) => boolean;
};

type StatusRefresh = {
  latest?: symbol;
  settled: Promise<void>;
  settle: (result?: Promise<void>) => void;
};

type PayrollAdminOnboardingOptions = {
  companyId: Signal<PayrollAdminOnboardingConfig['companyId']>;
  countryCode?: Signal<PayrollAdminOnboardingConfig['countryCode']>;
  legalEntityId: Signal<PayrollAdminOnboardingConfig['legalEntityId']>;
  employmentId?: Signal<PayrollAdminOnboardingConfig['employmentId']>;
  initialValues?: Signal<PayrollAdminOnboardingConfig['initialValues']>;
  options?: Signal<PayrollAdminOnboardingConfig['options']>;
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
  options,
  onSuccess,
  onError,
}: PayrollAdminOnboardingOptions): PayrollAdminOnboardingBag {
  const client = inject(REMOTE_CLIENT);
  const { query, mutation, queryClient, queryKey } = injectRemoteQueries();
  const destroyRef = inject(DestroyRef);
  const environmentInjector = inject(EnvironmentInjector);
  const destroyed = signal(false);
  destroyRef.onDestroy(() => destroyed.set(true));

  const inputCountryCode = computed(
    () =>
      providedCountryCode?.() ||
      countryFromValues(initialValues?.()?.basic_information),
  );

  function createSession(key: number, resumedId: string | null) {
    const employmentId = signal(resumedId);
    const pickedCountry = linkedSignal({
      source: () => ({
        explicitCountry: providedCountryCode?.(),
        countryCode: inputCountryCode(),
      }),
      computation: (next, previous): string | undefined => {
        const clearedExplicitCountry =
          previous?.source.explicitCountry && !next.explicitCountry;
        return previous &&
          (clearedExplicitCountry || !next.countryCode) &&
          untracked(employmentId)
          ? previous.value
          : next.countryCode;
      },
    });
    const savingCountry = signal<string | undefined>(undefined);
    const countryCode = computed(() => savingCountry() ?? pickedCountry());
    const stepContext = computed(() => ({
      countryCode: countryCode(),
      employmentId: employmentId(),
      initialEmploymentId: resumedId,
    }));
    const state = linkedSignal({
      source: () => ({
        context: stepContext(),
        inputCountryCode: inputCountryCode(),
      }),
      computation: (
        next,
        previous,
      ): ReturnType<typeof createGPAdminStepState> =>
        previous
          ? reduceGPAdminStep(
              previous.value,
              { type: 'sync', inputCountryCode: next.inputCountryCode },
              next.context,
            )
          : createGPAdminStepState(next.context),
    });
    const step = computed(() => state().navigation.currentStep.name);
    const failure = linkedSignal({
      source: () => [step(), countryCode(), employmentId()],
      computation: (): SubmitFailure | null => null,
    });
    const isCurrent = (): boolean => !destroyed() && session().key === key;
    const write = createAsyncCommand(isCurrent);
    const status: { refresh?: StatusRefresh } = {};

    return {
      key,
      resumedId,
      employmentId,
      pickedCountry,
      savingCountry,
      countryCode,
      stepContext,
      state,
      step,
      failure,
      write,
      isCurrent,
      status,
    };
  }

  const session = linkedSignal({
    source: () => ({
      companyId: companyId(),
      employmentId: initialEmploymentId?.() || null,
    }),
    computation: (next, previous): ReturnType<typeof createSession> => {
      if (!previous) {
        return createSession(0, next.employmentId);
      }
      const companyChanged = next.companyId !== previous.source.companyId;
      const employmentChanged =
        next.employmentId !== previous.source.employmentId;
      if (!companyChanged && !employmentChanged) {
        return previous.value;
      }
      if (
        !companyChanged &&
        previous.value.resumedId === null &&
        next.employmentId &&
        untracked(previous.value.employmentId) === next.employmentId
      ) {
        return previous.value;
      }
      return createSession(
        previous.value.key + 1,
        employmentChanged ? next.employmentId : null,
      );
    },
  });
  const resumedEmploymentId = computed(() => session().resumedId);
  const employmentId = computed(() => session().employmentId());
  const countryCode = computed(() => session().countryCode());
  const step = computed(() => session().step());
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

  const isSavedValuesStep = computed(
    () => step() === 'contract_details' || step() === 'administrative_details',
  );

  const hasSettledEmployment = settleQueryKey(
    resumedEmploymentId,
    isFetchingUnsavedEmployment,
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
  const hasSettledLegalEntities = settleQueryKey(
    computed(() => {
      providedLegalEntityId();
      return companyId();
    }),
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
    getGPAdminSchemaRequest(step(), session().stepContext()),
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
      ? gpFormSchemaOptionsWithVersion(
          client,
          request.countryCode,
          request.form,
          request.employmentId,
          resolveGPAdminJsonSchemaVersion(
            options?.(),
            request.countryCode,
            request.form,
          ),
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
        gpFormSchemaOptionsWithVersion(
          client,
          '',
          'global_payroll_basic_information',
        )),
      enabled: options !== null,
      select: undefined,
      ...(step() === 'select_country' && employmentId()
        ? { staleTime: Infinity }
        : {}),
    };
  });

  const hasSettledSchema = settleQueryKey(requestedSchemaKey);

  const schema = computed(() => {
    const options = schemaOptions();
    const response = schemaQuery.data();
    if (
      !options ||
      !hasSettledSchema() ||
      schemaQuery.isPlaceholderData() ||
      !response ||
      response !== queryClient.getQueryData(queryKey(options.queryKey))
    ) {
      return undefined;
    }
    return selectGPFormSchema(response);
  });

  const formSchema = computed(() =>
    isSelectCountryPhase()
      ? countryPickerSchema()
      : isLoadingSavedValues() ||
          (savedValuesError() && !employmentQuery.data())
        ? undefined
        : schema(),
  );
  const formKey = computed(
    () => `${session().key}:${step()}:${countryCode()}:${employmentId() ?? ''}`,
  );

  const store = createFormStore({
    fieldComponents: inject(FIELD_COMPONENTS, { optional: true }) ?? undefined,
    schema: formSchema,
    key: formKey,
    defaultValues: savedValuesForStep,
    partnerValues: () => initialValuesForStep(initialValues?.(), step()),
    draftValues: () => getGPAdminDraft(session().state(), countryCode()),
    onValuesChange: syncFormCountry,
  });

  function syncFormCountry(values: Record<string, unknown>) {
    const { savingCountry, state, stepContext, pickedCountry } = session();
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

  const submitError = computed<SubmitError | null>(() => {
    const current = session().failure();
    return current
      ? toGPSubmitError(current.error, current.form, current.isShownOnField)
      : null;
  });

  function clearSubmitError() {
    session().failure.set(null);
    store.clearServerErrors();
  }

  const createEmployment = mutation(() =>
    createGPEmploymentMutationWithVersion(client),
  );
  const updateBasicInformation = mutation(() =>
    updateGPBasicInformationMutationWithVersion(client),
  );
  const updateContractDetails = mutation(() =>
    updateGPContractDetailsMutationWithVersion(client),
  );
  const updateAdministrativeDetails = mutation(() =>
    updateGPAdministrativeDetailsMutationWithVersion(client),
  );
  const invite = mutation(() => inviteGPEmployeeMutation(client));

  const isSubmitting = computed(() => session().write.isPending());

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

  async function saveStep(
    submittedStep: PayrollAdminStep,
    values: Record<string, unknown>,
    id: string | null,
    legalEntityId: string | undefined,
    country: string | undefined,
    jsonSchemaVersion: GPAdminSchemaVersion,
    onCreated: (id: string) => void,
  ): Promise<PayrollAdminOnboardingResult> {
    switch (submittedStep) {
      case 'select_country': {
        if (!country) {
          throw new Error('Country code is required to create an employment.');
        }
        if (id) {
          const response = await updateBasicInformation.mutateAsync({
            employmentId: id,
            basicInformation: values,
            jsonSchemaVersion,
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
          jsonSchemaVersion,
        });
        onCreated(created.employmentId);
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
          jsonSchemaVersion,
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
          jsonSchemaVersion,
        });
        return response.data;
      }
      default:
        return undefined;
    }
  }

  async function submit(): Promise<PayrollAdminCommandResult> {
    const current = session();
    const { state, stepContext, failure, savingCountry, pickedCountry } =
      current;
    const submittedStep = step();
    const submittedEmploymentId = employmentId();
    const context = {
      action: 'submit',
      step: submittedStep,
      employmentId: submittedEmploymentId,
    } as const;
    const stale = {
      ...context,
      status: 'skipped',
      reason: 'employment-changed',
    } as const;
    if (!current.isCurrent()) {
      return stale;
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
    const submittedLegalEntityId = resolvedLegalEntityId();
    const { isActive, finish } = current.write.start();
    const submittedCountry = countryCode();
    const submittedVersion = resolveGPAdminJsonSchemaVersion(
      options?.(),
      submittedCountry,
      submittedForm,
    );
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
        if (!isActive()) {
          return stale;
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
          submittedEmploymentId,
          submittedLegalEntityId,
          submittedCountry,
          submittedVersion,
          (id) => {
            if (isActive()) {
              current.employmentId.set(id);
            }
          },
        );
        if (!isActive()) {
          return stale;
        }
        if (
          submittedEmploymentId &&
          current.resumedId &&
          (submittedStep === 'contract_details' ||
            submittedStep === 'administrative_details')
        ) {
          await refetchSavedEmployment(isActive, submittedEmploymentId);
        }
        if (isActive() && submittedEmploymentId) {
          await refreshOnboardingStatus();
        }
      } catch (error) {
        if (!isActive()) {
          return stale;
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
      if (!isActive()) {
        return stale;
      }
      const result: PayrollAdminCommandSuccess = {
        ...context,
        status: 'succeeded',
        response,
      };
      onSuccess?.(result);
      if (isActive()) {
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
      if (isActive()) {
        const country = savingCountry();
        if (country) {
          pickedCountry.set(country);
          savingCountry.set(undefined);
        }
      }
      finish();
    }
  }

  async function refetchSavedEmployment(isActive: () => boolean, id: string) {
    const filters = {
      queryKey: queryKey(strictEmploymentOptions(client, id).queryKey),
      exact: true,
    };
    await queryClient.cancelQueries(filters);
    if (isActive()) {
      await queryClient.invalidateQueries(filters);
    }
  }

  function createStatusRefresh(
    current: ReturnType<typeof createSession>,
  ): StatusRefresh {
    let resolve!: StatusRefresh['settle'];
    const settled = new Promise<void>((done) => {
      resolve = done;
    });
    const watcher = untracked(() =>
      effect(
        () => {
          if (!current.isCurrent()) {
            settle();
          }
        },
        { injector: environmentInjector, manualCleanup: true },
      ),
    );
    const unregister = destroyRef.onDestroy(() => settle());

    function settle(result?: Promise<void>) {
      current.status.refresh = undefined;
      watcher.destroy();
      if (!destroyRef.destroyed) {
        unregister();
      }
      resolve(result);
    }

    return { settled, settle };
  }

  async function refreshOnboardingStatus() {
    const current = session();
    const id = current.employmentId();
    if (!current.isCurrent() || !id) {
      return;
    }
    const { status } = current;
    const refresh = (status.refresh ??= createStatusRefresh(current));
    const token = Symbol();
    refresh.latest = token;
    const filters = {
      queryKey: queryKey(gpOnboardingStepsOptions(client, id).queryKey),
      exact: true,
    };

    const request = (async () => {
      await queryClient.cancelQueries(filters);
      if (current.isCurrent() && refresh.latest === token) {
        await onboardingSteps.refetch();
        await new Promise<void>((resolve) => notifyManager.schedule(resolve));
      }
    })();
    function settleLatest() {
      if (status.refresh === refresh && refresh.latest === token) {
        refresh.settle(current.isCurrent() ? request : undefined);
      }
    }
    void request.then(settleLatest, settleLatest);
    return refresh.settled;
  }

  async function sendInvite(): Promise<PayrollAdminCommandResult> {
    const current = session();
    const { failure } = current;
    const id = employmentId();
    const context = {
      action: 'sendInvite',
      step: step(),
      employmentId: id,
    } as const;
    const stale = {
      ...context,
      status: 'skipped',
      reason: 'employment-changed',
    } as const;
    if (!current.isCurrent()) {
      return stale;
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
    const { isActive, finish } = current.write.start();
    try {
      failure.set(null);
      let response: PayrollAdminOnboardingResult;
      try {
        const result = await invite.mutateAsync({ employmentId: id });
        response = result.data as PayrollAdminOnboardingResult;
      } catch (error) {
        invitation.finish(false);
        if (!isActive()) {
          return stale;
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
      if (isActive() || (!destroyed() && employmentId() === id)) {
        await refreshOnboardingStatus();
      } else {
        await queryClient.invalidateQueries({
          queryKey: queryKey(gpOnboardingStepsOptions(client, id).queryKey),
          exact: true,
          refetchType: 'none',
        });
      }
      if (!isActive()) {
        return stale;
      }
      const result: PayrollAdminCommandSuccess = {
        ...context,
        status: 'succeeded',
        response,
      };
      onSuccess?.(result);
      return result;
    } finally {
      finish();
    }
  }

  function next() {
    const { state, stepContext } = session();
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
    const { state, stepContext } = session();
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
    const { state, stepContext } = session();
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
    employmentId,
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
