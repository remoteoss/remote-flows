import type { Signal } from '@angular/core';
import type { FieldView } from '../../forms/field-contract';
import type { NormalizedFieldError, SubmitError } from '../errors';

export interface InvoiceScheduleConfig {
  employmentId: string;
}

export type InvoiceSchedulePeriodicity =
  | 'bi_weekly'
  | 'monthly'
  | 'semi_monthly'
  | 'weekly';

export interface InvoiceScheduleItem {
  amount: number;
  description: string;
}

interface InvoiceScheduleRecord {
  currency: string | null;
  custom_days?: [number, number] | null;
  employment_id: string;
  items: InvoiceScheduleItem[];
  note?: string;
  nr_occurrences?: number;
  number?: string;
  periodicity: InvoiceSchedulePeriodicity;
  start_date: string;
}

export interface InvoiceScheduleCreated extends InvoiceScheduleRecord {
  id: string;
}

export interface InvoiceScheduleFailure extends InvoiceScheduleRecord {
  errors: {
    currency?: string[];
    custom_days?: string[];
    employment_id?: string[];
    items?: { amount?: string[]; description?: string[] }[];
    note?: string[];
    nr_occurrences?: string[];
    number?: string[];
    periodicity?: string[];
    start_date?: string[];
  };
}

export interface CreatedInvoiceSchedules {
  data: {
    failures: InvoiceScheduleFailure[];
    successes: InvoiceScheduleCreated[];
  };
}

export interface InvoiceScheduleError {
  error: Error;
  rawError: Record<string, unknown>;
  fieldErrors: NormalizedFieldError[];
}

export type InvoiceSchedulePayload = InvoiceScheduleRecord &
  Record<string, unknown>;

export interface InvoiceSchedulePreview {
  name: string;
  content: string;
}

export type InvoiceSchedulePreviewResult =
  | { status: 'skipped' }
  | { status: 'invalid' }
  | { status: 'previewed'; preview: InvoiceSchedulePreview }
  | { status: 'failed'; error: InvoiceScheduleError };

export interface InvoiceScheduleSubmitOptions {
  beforeSubmit?: (payload: InvoiceSchedulePayload) => Promise<void> | void;
}

export type InvoiceScheduleSubmitResult =
  | { status: 'skipped' }
  | { status: 'invalid' }
  | { status: 'created'; response: CreatedInvoiceSchedules }
  | { status: 'failed'; error: InvoiceScheduleError };

export interface InvoiceScheduleBag {
  readonly fields: Signal<readonly FieldView[]>;
  readonly isContractorOfRecord: Signal<boolean>;
  readonly isLoading: Signal<boolean>;
  readonly error: Signal<Error | null>;
  readonly isSubmitting: Signal<boolean>;
  readonly result: Signal<InvoiceScheduleSubmitResult | null>;
  readonly createdScheduleId: Signal<string | null>;
  readonly submitError: Signal<SubmitError | null>;
  readonly onSubmit: (
    options?: InvoiceScheduleSubmitOptions,
  ) => Promise<InvoiceScheduleSubmitResult>;
  readonly isPreviewing: Signal<boolean>;
  readonly previewResult: Signal<InvoiceSchedulePreviewResult | null>;
  readonly preview: Signal<InvoiceSchedulePreview | null>;
  readonly previewError: Signal<SubmitError | null>;
  readonly previewInvoice: () => Promise<InvoiceSchedulePreviewResult>;
}
