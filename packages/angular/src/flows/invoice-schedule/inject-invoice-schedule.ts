import { computed, inject, linkedSignal, Signal } from '@angular/core';
import {
  buildCreateInvoiceScheduleSchema,
  buildCreateInvoiceSchedulePayload,
  contractorCurrenciesOptions,
  createInvoiceScheduleMutation,
  type ContractorInvoicePreview,
  employmentOptions,
  isContractorOfRecord as isContractorOfRecordEmployment,
  previewContractorInvoiceMutation,
  selectContractorCurrencyCodes,
  selectContractorInvoicePreview,
  selectCreatedInvoiceSchedule,
  selectEmployment,
  type StepError,
  type SubmitError,
  toStepError,
  toSubmitError,
  unwrapOrThrow,
} from '@remoteoss/remote-flows-core';
import { FIELD_COMPONENTS } from '../../forms/field-contract';
import { createFormStore } from '../../forms/form-store';
import { REMOTE_CLIENT } from '../../provide-remote-flows';
import { injectRemoteQueries } from '../../remote-query';

export type CreatedInvoiceSchedules = NonNullable<
  Parameters<typeof selectCreatedInvoiceSchedule>[0]
>;

export type InvoiceScheduleError = StepError;

export type InvoiceSchedulePayload = Record<string, unknown>;

export type InvoiceSchedulePreview = ContractorInvoicePreview;

export type InvoiceSchedulePreviewResult =
  | { status: 'skipped' }
  | { status: 'invalid' }
  | { status: 'previewed'; preview: InvoiceSchedulePreview }
  | { status: 'failed'; error: InvoiceScheduleError };

export type InvoiceScheduleSubmitOptions = {
  beforeSubmit?: (payload: InvoiceSchedulePayload) => Promise<void> | void;
};

export type InvoiceScheduleSubmitResult =
  | { status: 'skipped' }
  | { status: 'invalid' }
  | { status: 'created'; response: CreatedInvoiceSchedules }
  | { status: 'failed'; error: InvoiceScheduleError };

type InvoiceScheduleOptions = {
  employmentId: Signal<string>;
  defaultValues?: Record<string, unknown>;
};

const CREATE_FAILED_MESSAGE = 'Failed to create invoice schedule';
const PREVIEW_FAILED_MESSAGE = 'Failed to preview invoice';

export function injectInvoiceSchedule({
  employmentId,
  defaultValues,
}: InvoiceScheduleOptions) {
  const client = inject(REMOTE_CLIENT);
  const { query, mutation } = injectRemoteQueries();

  const employment = query(() => {
    const options = employmentOptions(client, employmentId());
    return {
      ...options,
      queryFn: () => unwrapOrThrow(options.queryFn()),
      enabled: Boolean(employmentId()),
      select: selectEmployment,
    };
  });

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

  const isContractorOfRecord = computed(() =>
    isContractorOfRecordEmployment(employment.data()),
  );

  const schema = computed(() => {
    const codes = currencies.data();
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
    schema: schema as Signal<Record<string, unknown> | undefined>,
    defaultValues: {
      currency: '',
      periodicity: '',
      start_date: '',
      number: '',
      note: '',
      ...defaultValues,
    },
  });

  const result = linkedSignal({
    source: employmentId,
    computation: (): InvoiceScheduleSubmitResult | null => null,
  });
  const submitFailure = linkedSignal({
    source: employmentId,
    computation: (): { error: unknown } | null => null,
  });
  const previewResult = linkedSignal({
    source: employmentId,
    computation: (): InvoiceSchedulePreviewResult | null => null,
  });
  const previewFailure = linkedSignal({
    source: employmentId,
    computation: (): { error: unknown } | null => null,
  });
  const activeSubmit = linkedSignal({
    source: employmentId,
    computation: (): symbol | null => null,
  });
  const activePreview = linkedSignal({
    source: employmentId,
    computation: (): symbol | null => null,
  });

  const isSubmitting = computed(() => activeSubmit() !== null);
  const isPreviewing = computed(() => activePreview() !== null);

  const createdScheduleId = computed(() => {
    const current = result();
    return current?.status === 'created'
      ? (selectCreatedInvoiceSchedule(current.response).id ?? null)
      : null;
  });

  const submitError = computed<SubmitError | null>(() => {
    const current = submitFailure();
    return current ? toSubmitError(current.error) : null;
  });

  const preview = computed(() => {
    const current = previewResult();
    return current?.status === 'previewed' ? current.preview : null;
  });

  const previewError = computed<SubmitError | null>(() => {
    const current = previewFailure();
    return current ? toSubmitError(current.error) : null;
  });

  const error = computed(
    () => employment.error() ?? currencies.error() ?? null,
  );

  const isLoading = computed(
    () =>
      !employmentId() ||
      employment.isPending() ||
      (currencies.isPending() && !schema()),
  );

  async function onSubmit({
    beforeSubmit,
  }: InvoiceScheduleSubmitOptions = {}): Promise<InvoiceScheduleSubmitResult> {
    if (error() || !schema() || isSubmitting()) {
      return { status: 'skipped' };
    }
    const id = employmentId();
    const request = Symbol();
    activeSubmit.set(request);
    result.set(null);
    submitFailure.set(null);
    let outcome: InvoiceScheduleSubmitResult;
    try {
      const { hasErrors, values } = await store.submit();
      if (activeSubmit() !== request) {
        return { status: 'skipped' };
      }
      if (hasErrors) {
        outcome = { status: 'invalid' };
      } else {
        const payload = buildCreateInvoiceSchedulePayload(id, values);
        await beforeSubmit?.(payload);
        if (activeSubmit() !== request) {
          return { status: 'skipped' };
        }
        const response = await createSchedule.mutateAsync({ payload });
        if (activeSubmit() !== request) {
          return { status: 'skipped' };
        }
        const { hasFailures } = selectCreatedInvoiceSchedule(response.data);
        if (hasFailures || !response.data) {
          throw new Error(CREATE_FAILED_MESSAGE);
        }
        outcome = { status: 'created', response: response.data };
      }
    } catch (thrown) {
      if (activeSubmit() !== request) {
        return { status: 'skipped' };
      }
      submitFailure.set({ error: thrown });
      outcome = { status: 'failed', error: toStepError(thrown) };
    } finally {
      if (activeSubmit() === request) {
        activeSubmit.set(null);
      }
    }
    result.set(outcome);
    return outcome;
  }

  async function previewInvoice(): Promise<InvoiceSchedulePreviewResult> {
    if (error() || !schema() || isPreviewing() || isSubmitting()) {
      return { status: 'skipped' };
    }
    const id = employmentId();
    const request = Symbol();
    activePreview.set(request);
    previewResult.set(null);
    previewFailure.set(null);
    let outcome: InvoiceSchedulePreviewResult;
    try {
      const { hasErrors, values } = await store.submit();
      if (activePreview() !== request) {
        return { status: 'skipped' };
      }
      if (hasErrors) {
        outcome = { status: 'invalid' };
      } else {
        const response = await previewSchedule.mutateAsync({
          employmentId: id,
          values,
        });
        if (activePreview() !== request) {
          return { status: 'skipped' };
        }
        const document = selectContractorInvoicePreview(response.data);
        if (!document) {
          throw new Error(PREVIEW_FAILED_MESSAGE);
        }
        outcome = { status: 'previewed', preview: document };
      }
    } catch (thrown) {
      if (activePreview() !== request) {
        return { status: 'skipped' };
      }
      previewFailure.set({ error: thrown });
      outcome = { status: 'failed', error: toStepError(thrown) };
    } finally {
      if (activePreview() === request) {
        activePreview.set(null);
      }
    }
    previewResult.set(outcome);
    return outcome;
  }

  return {
    fields: store.fields,
    isContractorOfRecord,
    isLoading,
    error,
    isSubmitting,
    result: result.asReadonly(),
    createdScheduleId,
    submitError,
    onSubmit,
    isPreviewing,
    previewResult: previewResult.asReadonly(),
    preview,
    previewError,
    previewInvoice,
  };
}
