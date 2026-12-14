type Values = Record<string, unknown>;

export type Step<T extends string> = {
  index: number;
  name: T;
  visible?: boolean;
};

export type StepState<T extends string> = {
  currentStep: Step<T>;
  totalSteps: number;
  values: Partial<Record<T, Values>> | null;
};

export function getInitialStep<T extends string>(
  steps: Record<T, Step<T>>,
): Step<T> {
  const stepValues = Object.values<Step<T>>(steps);
  const firstVisibleStep = stepValues.find((step) => step.visible !== false);
  return firstVisibleStep || steps[Object.keys(steps)[0] as T];
}

export function createStepState<T extends string>(
  steps: Record<T, Step<T>>,
): StepState<T> {
  const totalSteps = Object.keys(steps).length;

  if (totalSteps === 0) {
    throw new Error('No steps provided');
  }

  return {
    currentStep: getInitialStep(steps),
    totalSteps,
    values: null,
  };
}

function leaveCurrentStep<T extends string>(
  state: StepState<T>,
  targetStep: Step<T>,
  currentValues: Values,
): StepState<T> {
  const currentStepName = state.currentStep.name;
  const storedValues = state.values?.[currentStepName];
  const hasCurrentValues = Object.keys(currentValues).length > 0;

  return {
    ...state,
    currentStep: targetStep,
    values: {
      ...state.values,
      [currentStepName]: hasCurrentValues
        ? { ...storedValues, ...currentValues }
        : storedValues,
    } as Partial<Record<T, Values>>,
  };
}

export function goToNextStep<T extends string>(
  state: StepState<T>,
  steps: Record<T, Step<T>>,
  currentValues: Values,
): StepState<T> {
  const { index } = state.currentStep;
  const nextStep = Object.values<Step<T>>(steps).find(
    (step) => step.index > index && step.visible !== false,
  );

  if (!nextStep) {
    return state;
  }

  return leaveCurrentStep(state, nextStep, currentValues);
}

export function goToPreviousStep<T extends string>(
  state: StepState<T>,
  steps: Record<T, Step<T>>,
  currentValues: Values,
): StepState<T> {
  const { index } = state.currentStep;
  const previousStep = Object.values<Step<T>>(steps)
    .reverse()
    .find((step) => step.index < index && step.visible !== false);

  if (!previousStep) {
    return state;
  }

  return leaveCurrentStep(state, previousStep, currentValues);
}

export function goToStep<T extends string>(
  state: StepState<T>,
  steps: Record<T, Step<T>>,
  name: T,
): StepState<T> {
  return {
    ...state,
    currentStep: steps[name],
  };
}
