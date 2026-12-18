export type StepValues = Record<string, unknown>;

export type Step<T extends string> = {
  index: number;
  name: T;
  visible?: boolean;
};

export type StepState<
  T extends string,
  Fields extends StepValues = StepValues,
> = {
  currentStep: Step<T>;
  totalSteps: number;
  values: Partial<Record<T, Fields>> | null;
};

const EMPTY_VALUES: Readonly<StepValues> = Object.freeze({});

export function getInitialStep<T extends string>(
  steps: Record<T, Step<T>>,
): Step<T> {
  const stepValues = Object.values<Step<T>>(steps);
  const firstVisibleStep = stepValues.find((step) => step.visible !== false);
  return firstVisibleStep || steps[Object.keys(steps)[0] as T];
}

export function createStepState<
  T extends string,
  Fields extends StepValues = StepValues,
>(steps: Record<T, Step<T>>): StepState<T, Fields> {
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

export function getStepValues<
  T extends string,
  Fields extends StepValues = StepValues,
>(
  state: StepState<T, Fields>,
  step: T = state.currentStep.name,
  fallback?: Partial<Fields>,
): Partial<Fields> {
  return (state.values?.[step] ?? fallback ?? EMPTY_VALUES) as Partial<Fields>;
}

export function setStepFieldValues<
  T extends string,
  Fields extends StepValues = StepValues,
>(
  state: StepState<T, Fields>,
  values: Fields,
  step: T = state.currentStep.name,
): StepState<T, Fields> {
  if (Object.keys(values).length === 0 && state.values?.[step] === undefined) {
    return state;
  }

  return {
    ...state,
    values: {
      ...state.values,
      [step]: values,
    } as Partial<Record<T, Fields>>,
  };
}

export function setAllStepValues<
  T extends string,
  Fields extends StepValues = StepValues,
>(
  state: StepState<T, Fields>,
  values: Partial<Record<T, Fields>> | null,
): StepState<T, Fields> {
  return {
    ...state,
    values,
  };
}

export function goToNextStep<
  T extends string,
  Fields extends StepValues = StepValues,
>(
  state: StepState<T, Fields>,
  steps: Record<T, Step<T>>,
): StepState<T, Fields> {
  const { index } = state.currentStep;
  const nextStep = Object.values<Step<T>>(steps).find(
    (step) => step.index > index && step.visible !== false,
  );

  if (!nextStep) {
    return state;
  }

  return {
    ...state,
    currentStep: nextStep,
  };
}

export function goToPreviousStep<
  T extends string,
  Fields extends StepValues = StepValues,
>(
  state: StepState<T, Fields>,
  steps: Record<T, Step<T>>,
): StepState<T, Fields> {
  const { index } = state.currentStep;
  const previousStep = Object.values<Step<T>>(steps)
    .reverse()
    .find((step) => step.index < index && step.visible !== false);

  if (!previousStep) {
    return state;
  }

  return {
    ...state,
    currentStep: previousStep,
  };
}

export function goToStep<
  T extends string,
  Fields extends StepValues = StepValues,
>(
  state: StepState<T, Fields>,
  steps: Record<T, Step<T>>,
  name: T,
): StepState<T, Fields> {
  return {
    ...state,
    currentStep: steps[name],
  };
}
