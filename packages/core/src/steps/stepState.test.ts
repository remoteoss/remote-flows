import {
  createStepState,
  getInitialStep,
  goToNextStep,
  goToPreviousStep,
  goToStep,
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

describe('goToNextStep', () => {
  it('skips hidden steps and stores the values under the step being left', () => {
    const state = goToNextStep(stateOn('a'), steps, { x: 1 });

    expect(state.currentStep).toBe(steps.c);
    expect(state.values).toEqual({ a: { x: 1 } });
  });

  it('returns the same state on the last step', () => {
    const state = stateOn('c');

    expect(goToNextStep(state, steps, { x: 1 })).toBe(state);
  });

  it('keeps the stored values when there are no current values', () => {
    const state = goToNextStep(stateOn('a', { a: { x: 1 } }), steps, {});

    expect(state.values).toEqual({ a: { x: 1 } });
  });

  it('merges the current values over the stored ones', () => {
    const state = goToNextStep(stateOn('a', { a: { x: 1, y: 1 } }), steps, {
      x: 2,
    });

    expect(state.values).toEqual({ a: { x: 2, y: 1 } });
  });

  it('keeps the values stored for the other steps', () => {
    const state = goToNextStep(stateOn('a', { c: { z: 1 } }), steps, { x: 1 });

    expect(state.values).toEqual({ a: { x: 1 }, c: { z: 1 } });
  });

  it('takes the first later visible step in declaration order', () => {
    const state = goToNextStep(
      { currentStep: stepsDeclaredInReverse.a, totalSteps: 3, values: null },
      stepsDeclaredInReverse,
      {},
    );

    expect(state.currentStep).toBe(stepsDeclaredInReverse.c);
  });

  it('writes the step name with no values when nothing was stored or entered', () => {
    const state = goToNextStep(stateOn('a'), steps, {});

    expect(state.values).toHaveProperty('a', undefined);
  });
});

describe('goToPreviousStep', () => {
  it('skips hidden steps and stores the values under the step being left', () => {
    const state = goToPreviousStep(stateOn('c'), steps, { z: 3 });

    expect(state.currentStep).toBe(steps.a);
    expect(state.values).toEqual({ c: { z: 3 } });
  });

  it('returns the same state on the first step', () => {
    const state = stateOn('a');

    expect(goToPreviousStep(state, steps, { x: 1 })).toBe(state);
  });

  it('keeps the values stored for the other steps', () => {
    const state = goToPreviousStep(stateOn('c', { a: { x: 1 } }), steps, {
      z: 3,
    });

    expect(state.values).toEqual({ a: { x: 1 }, c: { z: 3 } });
  });

  it('takes the last earlier visible step in declaration order', () => {
    const state = goToPreviousStep(
      { currentStep: stepsDeclaredInReverse.c, totalSteps: 3, values: null },
      stepsDeclaredInReverse,
      {},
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

  goToNextStep(state, steps, { x: 2 });
  goToPreviousStep(stateOnLastStep, steps, { z: 2 });
  goToStep(state, steps, 'c');

  expect(state).toEqual(stateBefore);
  expect(stateOnLastStep).toEqual(stateOnLastStepBefore);
  expect(Object.keys(steps)).toEqual(['a', 'b', 'c']);
  expect(steps).toEqual(stepsBefore);
});
