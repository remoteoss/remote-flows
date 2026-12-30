import {
  createStepState,
  goToStep,
  type Step,
  type StepState,
} from '../../steps/stepState';
import type { GPEmployeeStepContext } from './onboardingStatus';
import { GP_EMPLOYEE_STEPS, type GPEmployeeStepName } from './steps';
import { getGPEmployeeTaxAccessReason } from './taxAvailability';

export function buildGPEmployeeSteps(
  context: GPEmployeeStepContext,
): Record<GPEmployeeStepName, Step<GPEmployeeStepName>> {
  const { onboardingStatus } = context;
  const selfOnboarding =
    onboardingStatus.kind === 'ready'
      ? onboardingStatus.steps.find((step) => step.type === 'self_onboarding')
      : undefined;
  const hasBankSubstep =
    selfOnboarding?.sub_steps?.some(
      (step) => step.type === 'employee_provides_bank_details',
    ) ?? false;

  let index = 0;
  const step = (name: GPEmployeeStepName, visible = true) => ({
    name,
    index: visible ? index++ : -1,
    visible,
  });
  return {
    personal_details: step('personal_details'),
    home_address: step('home_address'),
    bank_account: step('bank_account', hasBankSubstep),
    federal_taxes: step(
      'federal_taxes',
      getGPEmployeeTaxAccessReason('federal_taxes', context) === null,
    ),
    state_taxes: step(
      'state_taxes',
      getGPEmployeeTaxAccessReason('state_taxes', context) === null,
    ),
  };
}

function countVisibleSteps(steps: ReturnType<typeof buildGPEmployeeSteps>) {
  return Object.values(steps).filter((step) => step.visible !== false).length;
}

export function createGPEmployeeStepState(context: GPEmployeeStepContext) {
  const steps = buildGPEmployeeSteps(context);
  return { ...createStepState(steps), totalSteps: countVisibleSteps(steps) };
}

export function reconcileGPEmployeeStepState(
  navigation: StepState<GPEmployeeStepName>,
  context: GPEmployeeStepContext,
): StepState<GPEmployeeStepName> {
  if (context.onboardingStatus.kind !== 'ready') {
    return navigation;
  }
  const steps = buildGPEmployeeSteps(context);
  const current = navigation.currentStep.name;
  const active = GP_EMPLOYEE_STEPS.slice(
    0,
    GP_EMPLOYEE_STEPS.indexOf(current) + 1,
  )
    .reverse()
    .find((name) => steps[name].visible !== false);

  return goToStep(
    {
      ...navigation,
      totalSteps: countVisibleSteps(steps),
    },
    steps,
    active ?? 'personal_details',
  );
}

export function planGPEmployeePostSubmit(
  submittedStep: GPEmployeeStepName,
  freshContext: GPEmployeeStepContext,
) {
  const { onboardingStatus } = freshContext;
  if (onboardingStatus.kind === 'pending') {
    return { kind: 'status_pending' } as const;
  }
  if (onboardingStatus.kind === 'error') {
    return {
      kind: 'status_error',
      error: onboardingStatus.error,
      retryable: true,
    } as const;
  }

  const steps = buildGPEmployeeSteps(freshContext);
  const next = GP_EMPLOYEE_STEPS.slice(
    GP_EMPLOYEE_STEPS.indexOf(submittedStep) + 1,
  ).find((name) => steps[name].visible !== false);

  return next
    ? ({ kind: 'step', step: steps[next] } as const)
    : ({ kind: 'complete' } as const);
}
