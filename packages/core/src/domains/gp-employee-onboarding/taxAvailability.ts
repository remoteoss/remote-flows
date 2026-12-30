import {
  isGPEmployeeEnrolled,
  type GPEmployeeStepContext,
} from './onboardingStatus';
import {
  classifyGPEmployeeTaxSchemaError,
  isGPEmployeeTaxSubmitPendingEnrollment,
  type GPEmployeeTaxStep,
} from './taxErrors';

export type GPEmployeeTaxSubmitFailures = Readonly<
  Partial<Record<GPEmployeeTaxStep, 'pending_enrollment'>>
>;

export function rememberGPEmployeeTaxSubmitFailure(
  failures: GPEmployeeTaxSubmitFailures,
  step: GPEmployeeTaxStep,
  error: unknown,
): GPEmployeeTaxSubmitFailures {
  return isGPEmployeeTaxSubmitPendingEnrollment(step, error)
    ? { ...failures, [step]: 'pending_enrollment' }
    : failures;
}

export function clearGPEmployeeTaxSubmitFailure(
  failures: GPEmployeeTaxSubmitFailures,
  step: GPEmployeeTaxStep,
): GPEmployeeTaxSubmitFailures {
  if (!failures[step]) {
    return failures;
  }
  const remaining = { ...failures };
  delete remaining[step];
  return remaining;
}

export function getGPEmployeeTaxAccessReason(
  step: GPEmployeeTaxStep,
  { countryCode, jurisdiction, onboardingStatus }: GPEmployeeStepContext,
) {
  if (countryCode !== 'USA') {
    return 'unsupported_country';
  }
  if (onboardingStatus.kind === 'error') {
    return 'status_error';
  }
  if (!isGPEmployeeEnrolled(onboardingStatus)) {
    return 'pending_enrollment';
  }
  if (step === 'state_taxes' && !jurisdiction?.trim()) {
    return 'no_jurisdiction';
  }
  return null;
}

export function resolveGPEmployeeTaxAvailability(
  step: GPEmployeeTaxStep,
  context: GPEmployeeStepContext,
  {
    submitFailures,
    schemaFailure,
  }: {
    submitFailures?: GPEmployeeTaxSubmitFailures;
    schemaFailure?: { error: unknown };
  } = {},
) {
  const accessReason = getGPEmployeeTaxAccessReason(step, context);
  if (accessReason === 'status_error') {
    return {
      isAvailable: false,
      unavailableReason: accessReason,
      canSkip: false,
      retryable: true,
    } as const;
  }
  if (accessReason) {
    return {
      isAvailable: false,
      unavailableReason: accessReason,
      canSkip: false,
      retryable: false,
    } as const;
  }

  const schemaReason = schemaFailure
    ? classifyGPEmployeeTaxSchemaError(schemaFailure.error)
    : null;
  if (schemaReason === 'load_error') {
    return {
      isAvailable: false,
      unavailableReason: schemaReason,
      canSkip: false,
      retryable: true,
    } as const;
  }

  const unavailableReason = submitFailures?.[step] ?? schemaReason;
  return {
    isAvailable: unavailableReason === null,
    unavailableReason,
    canSkip: unavailableReason !== null,
    retryable: false,
  } as const;
}
