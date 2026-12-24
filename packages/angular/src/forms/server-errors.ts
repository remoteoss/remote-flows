import { AbstractControl, FormGroup, ValidationErrors } from '@angular/forms';
import type { NormalizedFieldError } from '@remoteoss/remote-flows-core';
import type { Subscription } from 'rxjs';
import { SERVER_ERROR } from './control-state';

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

  function controlOf({ field }: NormalizedFieldError) {
    const control = group.get(field);
    // A locked field's error goes in the form message: the user can't edit the field, and renderers hide errors on disabled controls.
    return control && control.enabled && eligibleFieldControls().has(control)
      ? control
      : null;
  }

  function clearControl(control: AbstractControl) {
    shown.get(control)?.unsubscribe();
    shown.delete(control);
    setControlError(control, SERVER_ERROR, null);
  }

  function clear() {
    [...shown.keys()].forEach(clearControl);
  }

  function apply(fieldErrors: readonly NormalizedFieldError[]) {
    clear();
    for (const fieldError of fieldErrors) {
      const control = controlOf(fieldError);
      if (!control) {
        continue;
      }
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
  }

  return {
    isShownOnField: (fieldError: NormalizedFieldError) => {
      const control = controlOf(fieldError);
      return control !== null && renderedFieldControls().has(control);
    },
    apply,
    clear,
    clearControl,
  };
}
