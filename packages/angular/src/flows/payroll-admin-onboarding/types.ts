import type { Signal } from '@angular/core';
import type {
  GPAdminJsonSchemaVersion,
  GPAdminJsonSchemaVersionByCountry,
} from '@remoteoss/remote-flows-core';
import type { FieldView } from '../../forms/field-contract';
import type { NormalizedFieldError, SubmitError } from '../errors';

export type PayrollAdminStep =
  | 'select_country'
  | 'contract_details'
  | 'administrative_details'
  | 'invite';

export interface PayrollAdminInitialValues {
  basic_information?: Record<string, unknown>;
  contract_details?: Record<string, unknown>;
  administrative_details?: Record<string, unknown>;
}

export interface PayrollAdminOnboardingConfig {
  companyId: string;
  countryCode?: string;
  legalEntityId?: string;
  employmentId?: string;
  initialValues?: PayrollAdminInitialValues;
  options?: {
    jsonSchemaVersion?: GPAdminJsonSchemaVersion;
    jsonSchemaVersionByCountry?: GPAdminJsonSchemaVersionByCountry;
  };
}

export interface GPStepError {
  error: Error;
  rawError: Record<string, unknown>;
  fieldErrors: NormalizedFieldError[];
}

export type PayrollAdminOnboardingResult = Record<string, unknown> | undefined;

export interface PayrollAdminCommandContext {
  readonly action: 'submit' | 'sendInvite';
  readonly step: PayrollAdminStep;
  readonly employmentId: string | null;
}

export interface PayrollAdminCommandSuccess extends PayrollAdminCommandContext {
  readonly status: 'succeeded';
  readonly response: PayrollAdminOnboardingResult;
}

export interface PayrollAdminCommandFailure extends PayrollAdminCommandContext {
  readonly status: 'failed';
  readonly error: GPStepError;
}

export type PayrollAdminCommandSkipReason =
  | 'already-invited'
  | 'busy'
  | 'employment-changed'
  | 'form-changed'
  | 'form-unavailable'
  | 'missing-employment';

export type PayrollAdminCommandResult =
  | PayrollAdminCommandSuccess
  | PayrollAdminCommandFailure
  | (PayrollAdminCommandContext & { readonly status: 'invalid' })
  | (PayrollAdminCommandContext & {
      readonly status: 'skipped';
      readonly reason: PayrollAdminCommandSkipReason;
    });

export interface PayrollAdminLegalEntity {
  readonly id: string;
  readonly name: string;
  readonly country_code?: string | null;
  readonly global_payroll_enabled: boolean;
  readonly is_default?: boolean;
}

export type PayrollAdminStatus =
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'failed';

interface PayrollAdminStatusItem {
  readonly id: string;
  readonly type: string;
  readonly label: string;
  readonly status: PayrollAdminStatus;
  readonly started_at?: string | null;
  readonly completed_at?: string | null;
}

export interface PayrollAdminStatusSubStep extends PayrollAdminStatusItem {
  readonly optional: boolean;
  readonly tag?: string | null;
}

export interface PayrollAdminStatusStep extends PayrollAdminStatusItem {
  readonly description?: string | null;
  readonly sub_steps: readonly PayrollAdminStatusSubStep[];
}

export interface PayrollAdminOnboardingBag {
  readonly step: Signal<PayrollAdminStep>;
  readonly countryCode: Signal<string | undefined>;
  readonly employmentId: Signal<string | null>;
  readonly legalEntityId: Signal<string | undefined>;
  readonly legalEntities: Signal<readonly PayrollAdminLegalEntity[]>;
  readonly isErrorLegalEntities: Signal<boolean>;
  readonly fields: Signal<readonly FieldView[]>;
  readonly isLoading: Signal<boolean>;
  readonly loadError: Signal<Error | null>;
  readonly savedValuesWarning: Signal<string | null>;
  readonly onboardingStatusError: Signal<Error | null>;
  readonly isFetchingOnboardingStatus: Signal<boolean>;
  readonly submitError: Signal<SubmitError | null>;
  readonly isSubmitting: Signal<boolean>;
  readonly apiSteps: Signal<readonly PayrollAdminStatusStep[]>;
  readonly isComplete: Signal<boolean>;
  readonly isInvitationAccepted: Signal<boolean>;
  readonly submit: () => Promise<PayrollAdminCommandResult>;
  readonly sendInvite: () => Promise<PayrollAdminCommandResult>;
  readonly refreshOnboardingStatus: () => Promise<void>;
  readonly next: () => void;
  readonly back: () => void;
  readonly goToStep: (step: PayrollAdminStep) => void;
}
