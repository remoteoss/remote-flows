import { computed, inject, linkedSignal, signal, Signal } from '@angular/core';
import {
  injectMutation,
  injectQuery,
} from '@tanstack/angular-query-experimental';
import {
  createGPEmploymentMutation,
  type GPAdminForm,
  gpFormSchemaOptions,
  type GPStepError,
  gpLegalEntitiesOptions,
  inviteGPEmployeeMutation,
  selectGPFormSchema,
  selectGPLegalEntities,
  type SubmitError,
  toGPStepError,
  toGPSubmitError,
  updateGPAdministrativeDetailsMutation,
  updateGPBasicInformationMutation,
  updateGPContractDetailsMutation,
} from '@remoteoss/remote-flows-core';
import { REMOTE_CLIENT } from '../../provide-remote-flows';
import { createFormStore } from '../../forms/form-store';

export type PayrollAdminStep =
  | 'basic_information'
  | 'contract_details'
  | 'administrative_details'
  | 'invite'
  | 'done';

const FORM_BY_STEP: Partial<Record<PayrollAdminStep, GPAdminForm>> = {
  basic_information: 'global_payroll_basic_information',
  contract_details: 'global_payroll_contract_details',
  administrative_details: 'global_payroll_administrative_details',
};

const NEXT_STEP: Partial<Record<PayrollAdminStep, PayrollAdminStep>> = {
  basic_information: 'contract_details',
  contract_details: 'administrative_details',
  administrative_details: 'invite',
};

type FormSchema = ReturnType<typeof selectGPFormSchema>;

type PayrollAdminOnboardingOptions = {
  companyId: Signal<string>;
  countryCode: Signal<string>;
  legalEntityId: Signal<string | undefined>;
  onSuccess?: (data: unknown) => void;
  onError?: (error: GPStepError) => void;
};

export function injectPayrollAdminOnboarding({
  companyId,
  countryCode,
  legalEntityId,
  onSuccess,
  onError,
}: PayrollAdminOnboardingOptions) {
  const client = inject(REMOTE_CLIENT);

  const step = signal<PayrollAdminStep>('basic_information');
  const employmentId = signal<string | null>(null);
  const isValidating = signal(false);

  const legalEntities = injectQuery(() => ({
    ...gpLegalEntitiesOptions(client, companyId()),
    enabled: Boolean(companyId()) && !legalEntityId(),
    select: selectGPLegalEntities,
  }));

  const resolvedLegalEntityId = computed(
    () =>
      legalEntityId() ??
      legalEntities
        .data()
        ?.find((legalEntity) => legalEntity.country_code === countryCode())?.id,
  );

  const currentForm = computed(() => FORM_BY_STEP[step()]);

  const schemaQuery = injectQuery(() => {
    const form = currentForm() ?? 'global_payroll_basic_information';
    const needsEmployment = form !== 'global_payroll_basic_information';
    const id = employmentId() ?? undefined;
    return {
      ...gpFormSchemaOptions(client, countryCode(), form, id),
      enabled:
        Boolean(currentForm()) &&
        Boolean(countryCode()) &&
        (!needsEmployment || Boolean(id)),
      select: selectGPFormSchema,
    };
  });

  const schema = computed(() =>
    currentForm() ? schemaQuery.data() : undefined,
  );

  const store = createFormStore({ schema });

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
      createEmployment.isPending() ||
      updateBasicInformation.isPending() ||
      updateContractDetails.isPending() ||
      updateAdministrativeDetails.isPending() ||
      invite.isPending(),
  );

  const loadError = computed(() => {
    if (!legalEntityId() && legalEntities.isSuccess()) {
      if (!resolvedLegalEntityId()) {
        return new Error(
          `The company has no legal entity in ${countryCode()} with global payroll enabled.`,
        );
      }
    }
    return legalEntities.error() ?? schemaQuery.error() ?? null;
  });

  const isLoading = computed(
    () =>
      !companyId() ||
      (!legalEntityId() && legalEntities.isPending()) ||
      (Boolean(currentForm()) && !schema() && !schemaQuery.error()),
  );

  async function saveStep(
    submittedStep: PayrollAdminStep,
    values: Record<string, unknown>,
  ): Promise<unknown> {
    const id = employmentId();
    switch (submittedStep) {
      case 'basic_information': {
        if (id) {
          const response = await updateBasicInformation.mutateAsync({
            employmentId: id,
            basicInformation: values,
          });
          return response.data;
        }
        const legalEntity = resolvedLegalEntityId();
        if (!legalEntity) {
          throw new Error('No legal entity with global payroll enabled.');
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

  async function onSubmit() {
    if (!schema() || isSubmitting()) {
      return;
    }
    const submittedStep = step();
    const submittedSchema = schema();
    const submittedForm = currentForm();
    clearSubmitError();
    isValidating.set(true);
    try {
      const { hasErrors, values } = await store.submit();
      if (hasErrors) {
        return;
      }
      const data = await saveStep(submittedStep, values);
      onSuccess?.(data);
      goToNextStep(submittedStep);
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

  async function sendInvite() {
    const id = employmentId();
    if (!id || isSubmitting()) {
      return;
    }
    failure.set(null);
    try {
      const response = await invite.mutateAsync({ employmentId: id });
      onSuccess?.(response.data);
      if (step() === 'invite') {
        step.set('done');
      }
    } catch (error) {
      failure.set({ error });
      onError?.(toGPStepError(error));
    }
  }

  function goToNextStep(from: PayrollAdminStep) {
    const nextStep = NEXT_STEP[from];
    if (nextStep) {
      step.set(nextStep);
    }
  }

  function next() {
    goToNextStep(step());
  }

  function goToStep(target: Exclude<PayrollAdminStep, 'done'>) {
    step.set(target);
  }

  return {
    step: step.asReadonly(),
    employmentId: employmentId.asReadonly(),
    legalEntityId: resolvedLegalEntityId,
    fields: store.fields,
    isLoading,
    loadError,
    submitError,
    isSubmitting,
    onSubmit,
    sendInvite,
    next,
    goToStep,
  };
}
