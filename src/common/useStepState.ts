import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { FieldValues } from 'react-hook-form';
import {
  createStepState,
  getStepValues,
  goToNextStep,
  goToPreviousStep,
  goToStep as goToCoreStep,
  setAllStepValues,
  setStepFieldValues,
} from '@remoteoss/remote-flows-core';
import type { Step, StepState } from '@remoteoss/remote-flows-core';

export type { Step, StepState };

export function useStepState<
  T extends string,
  Fields extends Record<string, unknown> = FieldValues,
>(getSteps: () => Record<T, Step<T>>, onStepChange?: (step: Step<T>) => void) {
  const getStepsRef = useRef(getSteps);
  const onStepChangeRef = useRef(onStepChange);

  const [stepState, setStepState] = useState<StepState<T, Fields>>(() =>
    createStepState<T, Fields>(getSteps()),
  );

  // Mirrors the latest state so consecutive updates in the same tick compose cleanly.
  const stepStateRef = useRef(stepState);

  useLayoutEffect(() => {
    getStepsRef.current = getSteps;
    onStepChangeRef.current = onStepChange;
  });

  useEffect(() => {
    onStepChangeRef.current?.(stepStateRef.current.currentStep);
  }, []);

  const commit = useCallback(
    (updater: (previous: StepState<T, Fields>) => StepState<T, Fields>) => {
      const next = updater(stepStateRef.current);
      if (next === stepStateRef.current) {
        return { changed: false, state: next };
      }
      stepStateRef.current = next;
      setStepState((previous) => updater(previous));
      return { changed: true, state: next };
    },
    [],
  );

  const nextStep = useCallback(() => {
    const steps = getStepsRef.current();
    const result = commit((previous) => goToNextStep(previous, steps));
    if (result.changed) {
      onStepChangeRef.current?.(result.state.currentStep);
    }
  }, [commit]);

  const previousStep = useCallback(() => {
    const steps = getStepsRef.current();
    const result = commit((previous) => goToPreviousStep(previous, steps));
    if (result.changed) {
      onStepChangeRef.current?.(result.state.currentStep);
    }
  }, [commit]);

  const goToStep = useCallback(
    (step: T) => {
      const steps = getStepsRef.current();
      const result = commit((previous) => goToCoreStep(previous, steps, step));
      onStepChangeRef.current?.(result.state.currentStep);
    },
    [commit],
  );

  const setFieldValues = useCallback(
    (values: Fields, step?: T) => {
      commit((previous) => setStepFieldValues(previous, values, step));
    },
    [commit],
  );

  const setStepValues = useCallback(
    (values: Partial<Record<T, Fields>> | null) => {
      commit((previous) => setAllStepValues(previous, values));
    },
    [commit],
  );

  const getFieldValues = useCallback(
    (step?: T) => getStepValues(stepStateRef.current, step),
    [],
  );

  const fieldValues = getStepValues(stepState);

  return {
    stepState,
    fieldValues,
    getFieldValues,
    setFieldValues,
    setStepValues,
    nextStep,
    previousStep,
    goToStep,
  };
}
