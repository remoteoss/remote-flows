import { act, renderHook } from '@testing-library/react';
import { useStepState } from './useStepState';
import type { Step } from './useStepState';

type TestStep = 'step1' | 'step2' | 'step3';

const mockSteps: Record<TestStep, Step<TestStep>> = {
  step1: { index: 0, name: 'step1' },
  step2: { index: 1, name: 'step2' },
  step3: { index: 2, name: 'step3' },
};

describe('useStepState (core-backed)', () => {
  it('throws when no steps are provided', () => {
    expect(() => {
      renderHook(() => useStepState(() => ({})));
    }).toThrow('No steps provided');
  });

  it('initializes on the first visible step with empty fieldValues', () => {
    const onStepChange = vi.fn();
    const { result } = renderHook(() =>
      useStepState(
        () => ({
          step1: { index: 0, name: 'step1', visible: false },
          step2: { index: 1, name: 'step2' },
          step3: { index: 2, name: 'step3' },
        }),
        onStepChange,
      ),
    );

    expect(result.current.stepState).toEqual({
      currentStep: { index: 1, name: 'step2' },
      totalSteps: 3,
      values: null,
    });
    expect(result.current.fieldValues).toEqual({});
    expect(onStepChange).toHaveBeenCalledTimes(1);
    expect(onStepChange).toHaveBeenCalledWith({ index: 1, name: 'step2' });
  });

  it('isolates fieldValues per step across nextStep, previousStep, and goToStep', () => {
    const { result } = renderHook(() => useStepState(() => mockSteps));

    act(() => {
      result.current.setFieldValues({ first_name: 'Ada' });
    });
    expect(result.current.fieldValues).toEqual({ first_name: 'Ada' });

    act(() => {
      result.current.nextStep();
    });
    expect(result.current.stepState.currentStep.name).toBe('step2');
    expect(result.current.fieldValues).toEqual({});

    act(() => {
      result.current.setFieldValues({ salary: 100000 });
    });
    expect(result.current.fieldValues).toEqual({ salary: 100000 });

    act(() => {
      result.current.goToStep('step3');
    });
    expect(result.current.stepState.currentStep.name).toBe('step3');
    expect(result.current.fieldValues).toEqual({});

    act(() => {
      result.current.goToStep('step1');
    });
    expect(result.current.fieldValues).toEqual({ first_name: 'Ada' });

    act(() => {
      result.current.nextStep();
    });
    expect(result.current.fieldValues).toEqual({ salary: 100000 });
    expect(result.current.getFieldValues('step1')).toEqual({
      first_name: 'Ada',
    });
    expect(result.current.getFieldValues('step3')).toEqual({});
  });

  it('allows updating an explicit step without affecting the current step', () => {
    const { result } = renderHook(() => useStepState(() => mockSteps));

    act(() => {
      result.current.setFieldValues({ first_name: 'Ada' });
      result.current.setFieldValues({ salary: 120000 }, 'step2');
    });

    expect(result.current.fieldValues).toEqual({ first_name: 'Ada' });
    expect(result.current.stepState.values).toEqual({
      step1: { first_name: 'Ada' },
      step2: { salary: 120000 },
    });
  });

  it('composes setStepValues followed immediately by goToStep in the same render', () => {
    const onStepChange = vi.fn();
    const { result } = renderHook(() =>
      useStepState(() => mockSteps, onStepChange),
    );

    act(() => {
      result.current.setStepValues({
        step1: { first_name: 'Ada' },
        step2: { salary: 100000 },
        step3: { confirmed: true },
      });
      result.current.goToStep('step3');
    });

    expect(result.current.stepState.currentStep.name).toBe('step3');
    expect(result.current.fieldValues).toEqual({ confirmed: true });
    expect(result.current.stepState.values).toEqual({
      step1: { first_name: 'Ada' },
      step2: { salary: 100000 },
      step3: { confirmed: true },
    });
    expect(onStepChange).toHaveBeenLastCalledWith(mockSteps.step3);
  });

  it('resolves dynamic step visibility from the latest getSteps', () => {
    let showStep2 = false;
    const getSteps = () => ({
      step1: { index: 0, name: 'step1' as const },
      step2: { index: 1, name: 'step2' as const, visible: showStep2 },
      step3: { index: 2, name: 'step3' as const },
    });

    const { result } = renderHook(() => useStepState(getSteps));

    act(() => {
      result.current.nextStep();
    });
    expect(result.current.stepState.currentStep.name).toBe('step3');

    showStep2 = true;
    act(() => {
      result.current.previousStep();
    });
    expect(result.current.stepState.currentStep.name).toBe('step2');
  });

  it('does not call onStepChange when already at the first or last step', () => {
    const onStepChange = vi.fn();
    const { result } = renderHook(() =>
      useStepState(() => mockSteps, onStepChange),
    );

    expect(onStepChange).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.previousStep();
    });
    expect(onStepChange).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.goToStep('step3');
    });
    expect(onStepChange).toHaveBeenCalledTimes(2);

    act(() => {
      result.current.nextStep();
    });
    expect(onStepChange).toHaveBeenCalledTimes(2);
  });

  it('preserves a queued step transition when setFieldValues runs for the previous step before commit', () => {
    const { result } = renderHook(() => useStepState(() => mockSteps));

    act(() => {
      result.current.nextStep();
      result.current.setFieldValues({ first_name: 'Ada' }, 'step1');
    });

    expect(result.current.stepState.currentStep.name).toBe('step2');
    expect(result.current.stepState.values).toEqual({
      step1: { first_name: 'Ada' },
    });
  });
});
