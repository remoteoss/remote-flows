import {
  AbstractControl,
  FormArray,
  FormGroup,
  ValidationErrors,
} from '@angular/forms';
import {
  getIn,
  snapshotFormValue,
  type NormalizedFieldError,
  type Path,
  type SettledForm,
} from '@remoteoss/remote-flows-core';
import type { Subscription } from 'rxjs';
import { SERVER_ERROR } from './control-state';

type ControlTarget = {
  control: AbstractControl;
  path: Path;
  hasSamePosition: () => boolean;
  hasSameChildren: () => boolean;
};

function childControls(
  control: AbstractControl,
): readonly (readonly [string | number, AbstractControl])[] {
  if (control instanceof FormArray) {
    return control.controls.map(
      (child: AbstractControl, index) => [index, child] as const,
    );
  }
  return control instanceof FormGroup ? Object.entries(control.controls) : [];
}

function captureControls(
  control: AbstractControl,
  path: Path,
  targets: ControlTarget[],
  hasSamePosition: () => boolean = () => true,
): ControlTarget {
  const children = childControls(control).map(([key, child]) => ({
    key,
    target: captureControls(
      child,
      [...path, key],
      targets,
      () => control.get([key]) === child && hasSamePosition(),
    ),
  }));
  const target: ControlTarget = {
    control,
    path,
    hasSamePosition,
    hasSameChildren: () =>
      childControls(control).length === children.length &&
      children.every(
        ({ key, target }) =>
          control.get([key]) === target.control && target.hasSameChildren(),
      ),
  };
  targets.push(target);
  return target;
}

export function setControlError(
  control: AbstractControl,
  key: string,
  message: string | null,
) {
  const { [key]: current, ...others }: ValidationErrors = control.errors ?? {};
  if (current === (message ?? undefined)) {
    return;
  }
  const errors = message === null ? others : { ...others, [key]: message };
  control.setErrors(Object.keys(errors).length ? errors : null);
}

export function createServerErrors(
  group: FormGroup,
  renderedFieldControls: () => ReadonlySet<AbstractControl>,
  eligibleFieldControls: () => ReadonlySet<AbstractControl> = renderedFieldControls,
) {
  const shown = new Map<AbstractControl, Subscription>();

  function controlOf(
    { field }: NormalizedFieldError,
    eligible = eligibleFieldControls(),
  ) {
    const control = group.get(field);
    // A locked field's error goes in the form message: the user can't edit the field, and renderers hide errors on disabled controls.
    return control && control.enabled && eligible.has(control) ? control : null;
  }

  function clearControl(control: AbstractControl) {
    shown.get(control)?.unsubscribe();
    shown.delete(control);
    setControlError(control, SERVER_ERROR, null);
  }

  function clear() {
    [...shown.keys()].forEach(clearControl);
  }

  function apply(
    fieldErrors: readonly NormalizedFieldError[],
    matchesTarget: (field: string, control: AbstractControl) => boolean,
  ) {
    clear();
    const applied = new Map<string, AbstractControl>();
    const eligible = eligibleFieldControls();
    for (const fieldError of fieldErrors) {
      const control = controlOf(fieldError, eligible);
      if (!control || !matchesTarget(fieldError.field, control)) {
        continue;
      }
      applied.set(fieldError.field, control);
      const messages = shown.has(control)
        ? [control.errors?.[SERVER_ERROR], ...fieldError.messages]
        : fieldError.messages;
      setControlError(control, SERVER_ERROR, messages.join(', '));
      control.markAsTouched();
      if (!shown.has(control)) {
        shown.set(
          control,
          control.valueChanges.subscribe(() => clearControl(control)),
        );
      }
    }
    return (fieldError: NormalizedFieldError) => {
      const control = controlOf(fieldError);
      return (
        control !== null &&
        applied.get(fieldError.field) === control &&
        renderedFieldControls().has(control)
      );
    };
  }

  function captureTargets() {
    const targets: ControlTarget[] = [];
    captureControls(group, [], targets);
    return ({ fields, values }: SettledForm) => {
      const submitted = new Map<
        string,
        ControlTarget & { matchesValue: (value: unknown) => boolean }
      >();
      for (const target of targets) {
        const key = target.path.join('.');
        if (fields[key]?.visible) {
          submitted.set(key, {
            ...target,
            matchesValue: snapshotFormValue(getIn(values, target.path)),
          });
        }
      }
      return (
        fieldErrors: readonly NormalizedFieldError[],
        readCurrentValues: () => Record<string, unknown>,
      ) => {
        let currentValues: Record<string, unknown> | undefined;
        return apply(fieldErrors, (field, control) => {
          const target = submitted.get(field);
          return (
            target?.control === control &&
            target.hasSamePosition() &&
            target.hasSameChildren() &&
            target.matchesValue(
              getIn((currentValues ??= readCurrentValues()), target.path),
            )
          );
        });
      };
    };
  }

  return {
    captureTargets,
    clear,
    clearControl,
  };
}
