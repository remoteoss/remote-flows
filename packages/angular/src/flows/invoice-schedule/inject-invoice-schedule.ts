import {
  computed,
  DestroyRef,
  inject,
  linkedSignal,
  type Signal,
  signal,
} from '@angular/core';
import {
  buildCreateInvoiceScheduleSchema,
  buildCreateInvoiceSchedulePayload,
  contractorCurrenciesOptions,
  createInvoiceScheduleMutation,
  isContractorOfRecord as isContractorOfRecordEmployment,
  previewContractorInvoiceMutation,
  selectContractorCurrencyCodes,
  selectContractorInvoicePreview,
  selectCreatedInvoiceSchedule,
  selectEmployment,
  strictEmploymentOptions,
  toStepError,
  toSubmitError,
  unwrapOrThrow,
} from '@remoteoss/remote-flows-core';
import { FIELD_COMPONENTS } from '../../forms/field-contract';
import { createFormStore } from '../../forms/form-store';
import { REMOTE_CLIENT } from '../../provide-remote-flows';
import { injectRemoteQueries, settleQueryKey } from '../../remote-query';
import { createAsyncCommand } from '../async-command';
import type {
  InvoiceScheduleBag,
  InvoiceScheduleConfig,
  InvoiceSchedulePreviewResult,
  InvoiceScheduleSubmitOptions,
  InvoiceScheduleSubmitResult,
} from './types';

type InvoiceScheduleOptions = {
  employmentId: Signal<InvoiceScheduleConfig['employmentId']>;
  defaultValues?: Record<string, unknown>;
};

const CREATE_FAILED_MESSAGE = 'Failed to create invoice schedule';
const PREVIEW_FAILED_MESSAGE = 'Failed to preview invoice';

type CommandResult<Success> =
  | Success
  | Exclude<InvoiceScheduleSubmitResult, { status: 'created' }>;

function createInvoiceCommand<Success>(
  isCurrentSession: () => boolean,
  submitForm: () => ReturnType<ReturnType<typeof createFormStore>['submit']>,
) {
  const command = createAsyncCommand(isCurrentSession);
  const outcome = signal<{
    result: CommandResult<Success>;
    failure?: { error: unknown };
  } | null>(null);

  return {
    isPending: command.isPending,
    result: computed(() => outcome()?.result ?? null),
    error: computed(() => {
      const failure = outcome()?.failure;
      return failure ? toSubmitError(failure.error) : null;
    }),
    async run(
      execute: (
        values: Record<string, unknown>,
        isActive: () => boolean,
      ) => Promise<CommandResult<Success>>,
    ): Promise<CommandResult<Success>> {
      if (!isCurrentSession()) {
        return { status: 'skipped' };
      }
      const { isActive, finish } = command.start();
      outcome.set(null);
      try {
        const { hasErrors, values } = await submitForm();
        if (!isActive()) {
          return { status: 'skipped' };
        }
        const result = hasErrors
          ? ({ status: 'invalid' } as const)
          : await execute(values, isActive);
        if (!isActive()) {
          return { status: 'skipped' };
        }
        outcome.set({ result });
        return result;
      } catch (error) {
        if (!isActive()) {
          return { status: 'skipped' };
        }
        const result = { status: 'failed', error: toStepError(error) } as const;
        outcome.set({ result, failure: { error } });
        return result;
      } finally {
        finish();
      }
    },
  };
}

export function injectInvoiceSchedule({
  employmentId,
  defaultValues,
}: InvoiceScheduleOptions): InvoiceScheduleBag {
  const client = inject(REMOTE_CLIENT);
  const { query, mutation } = injectRemoteQueries();
  const destroyRef = inject(DestroyRef);
  const destroyed = signal(false);
  destroyRef.onDestroy(() => destroyed.set(true));

  const session = linkedSignal({
    source: employmentId,
    computation: (id) => {
      const isCurrent = (): boolean => !destroyed() && session() === current;
      const submitForm = () => store.submit();
      const current = {
        id,
        submit: createInvoiceCommand<
          Extract<InvoiceScheduleSubmitResult, { status: 'created' }>
        >(isCurrent, submitForm),
        preview: createInvoiceCommand<
          Extract<InvoiceSchedulePreviewResult, { status: 'previewed' }>
        >(isCurrent, submitForm),
      };
      return current;
    },
  });

  const employment = query(() => ({
    ...strictEmploymentOptions(client, employmentId()),
    enabled: Boolean(employmentId()),
    select: selectEmployment,
  }));

  const currencies = query(() => {
    const options = contractorCurrenciesOptions(client, employmentId());
    return {
      ...options,
      queryFn: () => unwrapOrThrow(options.queryFn()),
      retry: false as const,
      enabled: Boolean(employmentId()),
      select: selectContractorCurrencyCodes,
    };
  });

  const createSchedule = mutation(() => {
    const options = createInvoiceScheduleMutation(client);
    return {
      ...options,
      mutationFn: (variables: Parameters<typeof options.mutationFn>[0]) =>
        unwrapOrThrow(options.mutationFn(variables)),
    };
  });

  const previewSchedule = mutation(() => {
    const options = previewContractorInvoiceMutation(client);
    return {
      ...options,
      mutationFn: (variables: Parameters<typeof options.mutationFn>[0]) =>
        unwrapOrThrow(options.mutationFn(variables)),
    };
  });

  const hasSettledEmployment = settleQueryKey(employmentId);
  const isContractorOfRecord = computed(
    () =>
      hasSettledEmployment() &&
      isContractorOfRecordEmployment(employment.data()),
  );

  const schema = computed(() => {
    const codes = hasSettledEmployment() ? currencies.data() : undefined;
    if (!codes) {
      return undefined;
    }
    return buildCreateInvoiceScheduleSchema({
      currencies: codes,
      isContractorOfRecord: isContractorOfRecord(),
      includeFieldsets: false,
    });
  });

  const store = createFormStore({
    fieldComponents: inject(FIELD_COMPONENTS, { optional: true }) ?? undefined,
    schema,
    key: employmentId,
    defaultValues: {
      currency: '',
      periodicity: '',
      start_date: '',
      number: '',
      note: '',
      ...defaultValues,
    },
  });

  const result = computed(() => session().submit.result());
  const previewResult = computed(() => session().preview.result());
  const isSubmitting = computed(() => session().submit.isPending());
  const isPreviewing = computed(() => session().preview.isPending());

  const createdScheduleId = computed(() => {
    const current = result();
    return current?.status === 'created'
      ? (selectCreatedInvoiceSchedule(current.response).id ?? null)
      : null;
  });

  const preview = computed(() => {
    const current = previewResult();
    return current?.status === 'previewed' ? current.preview : null;
  });

  const error = computed(() =>
    hasSettledEmployment()
      ? (employment.error() ?? currencies.error() ?? null)
      : null,
  );

  const isLoading = computed(
    () =>
      !employmentId() ||
      !hasSettledEmployment() ||
      employment.isPending() ||
      (currencies.isPending() && !schema()),
  );

  async function onSubmit({
    beforeSubmit,
  }: InvoiceScheduleSubmitOptions = {}): Promise<InvoiceScheduleSubmitResult> {
    if (error() || !schema() || isSubmitting()) {
      return { status: 'skipped' };
    }
    const { id, submit } = session();
    return submit.run(async (values, isActive) => {
      const payload = buildCreateInvoiceSchedulePayload(id, values);
      await beforeSubmit?.(payload);
      if (!isActive()) {
        return { status: 'skipped' };
      }
      const response = await createSchedule.mutateAsync({ payload });
      const { hasFailures } = selectCreatedInvoiceSchedule(response.data);
      if (hasFailures || !response.data) {
        throw new Error(CREATE_FAILED_MESSAGE);
      }
      return { status: 'created', response: response.data };
    });
  }

  async function previewInvoice(): Promise<InvoiceSchedulePreviewResult> {
    if (error() || !schema() || isPreviewing() || isSubmitting()) {
      return { status: 'skipped' };
    }
    const { id, preview } = session();
    return preview.run(async (values) => {
      const response = await previewSchedule.mutateAsync({
        employmentId: id,
        values,
      });
      const document = selectContractorInvoicePreview(response.data);
      if (!document) {
        throw new Error(PREVIEW_FAILED_MESSAGE);
      }
      return { status: 'previewed', preview: document };
    });
  }

  return {
    fields: store.fields,
    isContractorOfRecord,
    isLoading,
    error,
    isSubmitting,
    result,
    createdScheduleId,
    submitError: computed(() => session().submit.error()),
    onSubmit,
    isPreviewing,
    previewResult,
    preview,
    previewError: computed(() => session().preview.error()),
    previewInvoice,
  };
}
