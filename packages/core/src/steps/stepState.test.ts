import {
  createStepState,
  getInitialStep,
  getStepValues,
  goToNextStep,
  goToPreviousStep,
  goToStep,
  setAllStepValues,
  setStepFieldValues,
} from './stepState';
import type { Step, StepState } from './stepState';

type StepName = 'a' | 'b' | 'c';

const steps: Record<StepName, Step<StepName>> = {
  a: { index: 0, name: 'a' },
  b: { index: 1, name: 'b', visible: false },
  c: { index: 2, name: 'c' },
};

const stepsDeclaredInReverse: Record<StepName, Step<StepName>> = {
  c: { index: 2, name: 'c' },
  b: { index: 1, name: 'b' },
  a: { index: 0, name: 'a' },
};

function stateOn(
  name: StepName,
  values: StepState<StepName>['values'] = null,
): StepState<StepName> {
  return { currentStep: steps[name], totalSteps: 3, values };
}

describe('getInitialStep', () => {
  it('starts on the first visible step', () => {
    expect(getInitialStep(steps)).toBe(steps.a);
    expect(
      getInitialStep({ ...steps, a: { index: 0, name: 'a', visible: false } }),
    ).toBe(steps.c);
  });

  it('falls back to the first step when every step is hidden', () => {
    const hiddenSteps: Record<StepName, Step<StepName>> = {
      a: { index: 0, name: 'a', visible: false },
      b: { index: 1, name: 'b', visible: false },
      c: { index: 2, name: 'c', visible: false },
    };

    expect(getInitialStep(hiddenSteps)).toBe(hiddenSteps.a);
  });
});

describe('createStepState', () => {
  it('starts on the initial step, counts hidden steps and has no values', () => {
    expect(createStepState(steps)).toEqual({
      currentStep: steps.a,
      totalSteps: 3,
      values: null,
    });
  });

  it('throws when there are no steps', () => {
    expect(() => createStepState({})).toThrow('No steps provided');
  });
});

describe('getStepValues', () => {
  it('returns an empty object with a stable reference when a step has no values', () => {
    const state = stateOn('a');

    expect(getStepValues(state)).toEqual({});
    expect(getStepValues(state)).toBe(getStepValues(state, 'c'));
  });

  it('returns values for the current step by default or an explicit step', () => {
    const state = stateOn('a', { a: { x: 1 }, c: { z: 3 } });

    expect(getStepValues(state)).toEqual({ x: 1 });
    expect(getStepValues(state, 'c')).toEqual({ z: 3 });
    expect(getStepValues(state, 'b')).toEqual({});
  });

  it('uses fallback when a step has no stored values and prefers stored values once set', () => {
    const untouched = stateOn('a');
    const touched = stateOn('a', { a: { x: 2 } });
    const cleared = stateOn('a', { a: {} });
    const fallback = { x: 1 };

    expect(getStepValues(untouched, 'a', fallback)).toBe(fallback);
    expect(getStepValues(touched, 'a', fallback)).toEqual({ x: 2 });
    expect(getStepValues(cleared, 'a', fallback)).toEqual({});
  });
});

describe('setStepFieldValues', () => {
  it('sets values for the current step without affecting other steps', () => {
    const state = setStepFieldValues(stateOn('a', { c: { z: 3 } }), { x: 1 });

    expect(state.values).toEqual({ a: { x: 1 }, c: { z: 3 } });
  });

  it('sets values for an explicit step without moving currentStep', () => {
    const state = setStepFieldValues(stateOn('a'), { z: 3 }, 'c');

    expect(state.currentStep).toBe(steps.a);
    expect(state.values).toEqual({ c: { z: 3 } });
  });

  it('replaces the target step values rather than keeping removed keys', () => {
    const state = setStepFieldValues(stateOn('a', { a: { x: 1, y: 2 } }), {
      x: 3,
    });

    expect(state.values).toEqual({ a: { x: 3 } });
  });

  it('ignores empty values for an untouched step so callers can fall back to initial values', () => {
    const state = stateOn('a');

    expect(setStepFieldValues(state, {})).toBe(state);
  });

  it('still allows clearing a step that already has stored values', () => {
    const state = setStepFieldValues(stateOn('a', { a: { x: 1 } }), {});

    expect(state.values).toEqual({ a: {} });
  });
});

describe('setAllStepValues', () => {
  it('replaces the entire values map', () => {
    const state = setAllStepValues(stateOn('a', { a: { x: 1 } }), {
      c: { z: 3 },
    });

    expect(state.values).toEqual({ c: { z: 3 } });
  });
});

describe('goToNextStep', () => {
  it('skips hidden steps and preserves all stored step values', () => {
    const values = { a: { x: 1 }, c: { z: 3 } };
    const state = goToNextStep(stateOn('a', values), steps);

    expect(state.currentStep).toBe(steps.c);
    expect(state.values).toBe(values);
  });

  it('returns the same state on the last step', () => {
    const state = stateOn('c');

    expect(goToNextStep(state, steps)).toBe(state);
  });

  it('takes the first later visible step in declaration order', () => {
    const state = goToNextStep(
      { currentStep: stepsDeclaredInReverse.a, totalSteps: 3, values: null },
      stepsDeclaredInReverse,
    );

    expect(state.currentStep).toBe(stepsDeclaredInReverse.c);
  });
});

describe('goToPreviousStep', () => {
  it('skips hidden steps and preserves all stored step values', () => {
    const values = { a: { x: 1 }, c: { z: 3 } };
    const state = goToPreviousStep(stateOn('c', values), steps);

    expect(state.currentStep).toBe(steps.a);
    expect(state.values).toBe(values);
  });

  it('returns the same state on the first step', () => {
    const state = stateOn('a');

    expect(goToPreviousStep(state, steps)).toBe(state);
  });

  it('takes the last earlier visible step in declaration order', () => {
    const state = goToPreviousStep(
      { currentStep: stepsDeclaredInReverse.c, totalSteps: 3, values: null },
      stepsDeclaredInReverse,
    );

    expect(state.currentStep).toBe(stepsDeclaredInReverse.a);
  });
});

describe('goToStep', () => {
  it('moves to the named step, even a hidden one, and keeps the values', () => {
    const values = { a: { x: 1 } };
    const state = goToStep(stateOn('a', values), steps, 'b');

    expect(state.currentStep).toBe(steps.b);
    expect(state.values).toBe(values);
  });
});

it('changes neither the state nor the steps it is given', () => {
  const state = stateOn('a', { a: { x: 1 }, c: { z: 1 } });
  const stateOnLastStep = stateOn('c', state.values);
  const stateBefore = structuredClone(state);
  const stateOnLastStepBefore = structuredClone(stateOnLastStep);
  const stepsBefore = structuredClone(steps);

  setStepFieldValues(state, { x: 2 });
  setAllStepValues(state, { c: { z: 2 } });
  goToNextStep(state, steps);
  goToPreviousStep(stateOnLastStep, steps);
  goToStep(state, steps, 'c');

  expect(state).toEqual(stateBefore);
  expect(stateOnLastStep).toEqual(stateOnLastStepBefore);
  expect(Object.keys(steps)).toEqual(['a', 'b', 'c']);
  expect(steps).toEqual(stepsBefore);
});
