import {
  AbstractControl,
  FormArray,
  FormGroup,
  ValidationErrors,
} from '@angular/forms';
import {
  arePlainValuesEqual,
  clonePlainValues,
  getIn,
  type NormalizedFieldError,
  type SettledForm,
} from '@remoteoss/remote-flows-core';
import type { Subscription } from 'rxjs';
import { SERVER_ERROR } from './control-state';

type ControlTargets = Map<
  string,
  {
    control: AbstractControl;
    childCount: number;
    submitted?: { value: unknown };
  }
>;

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

function childPath(parent: string, key: string | number) {
  return parent ? `${parent}.${key}` : String(key);
}

function captureControls(
  control: AbstractControl,
  path: string,
  targets: ControlTargets,
) {
  const children = childControls(control);
  targets.set(path, { control, childCount: children.length });
  for (const [key, child] of children) {
    captureControls(child, childPath(path, key), targets);
  }
}

function sameSubtree(
  control: AbstractControl,
  path: string,
  targets: ControlTargets,
): boolean {
  const children = childControls(control);
  const target = targets.get(path);
  return (
    target?.control === control &&
    target.childCount === children.length &&
    children.every(([key, child]) =>
      sameSubtree(child, childPath(path, key), targets),
    )
  );
}

function captureSubmittedValues(
  targets: ControlTargets,
  { fields, values }: SettledForm,
) {
  for (const [field, target] of targets) {
    if (fields[field]?.visible) {
      target.submitted = {
        value: clonePlainValues(getIn(values, field.split('.'))),
      };
    }
  }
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

  function preserveDuringSync(sync: () => void) {
    const previous = [...shown.keys()].map(
      (control) => [control, control.errors?.[SERVER_ERROR]] as const,
    );
    sync();
    for (const [control, message] of previous) {
      if (control.disabled) {
        clearControl(control);
      } else if (
        shown.has(control) &&
        typeof message === 'string' &&
        !control.errors?.[SERVER_ERROR]
      ) {
        setControlError(control, SERVER_ERROR, message);
      }
    }
  }

  function apply(
    fieldErrors: readonly NormalizedFieldError[],
    targets: ControlTargets,
    readCurrentValues: () => Record<string, unknown>,
  ) {
    clear();
    const applied = new Map<string, AbstractControl>();
    const eligible = eligibleFieldControls();
    let currentValues: Record<string, unknown> | undefined;
    for (const fieldError of fieldErrors) {
      const control = controlOf(fieldError, eligible);
      const { field } = fieldError;
      const target = targets.get(field);
      if (
        !control ||
        target?.control !== control ||
        !target.submitted ||
        !sameSubtree(control, field, targets)
      ) {
        continue;
      }
      const path = field.split('.');
      const sameAncestors = path.slice(1).every((_, index) => {
        const parent = path.slice(0, index + 1).join('.');
        return group.get(parent) === targets.get(parent)?.control;
      });
      if (
        !sameAncestors ||
        !arePlainValuesEqual(
          target.submitted.value,
          getIn((currentValues ??= readCurrentValues()), path),
        )
      ) {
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
    const targets: ControlTargets = new Map();
    captureControls(group, '', targets);
    return targets;
  }

  return {
    apply,
    captureSubmittedValues,
    captureTargets,
    clear,
    clearControl,
    preserveDuringSync,
  };
}
