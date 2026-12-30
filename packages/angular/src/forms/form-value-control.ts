import { FormControl } from '@angular/forms';
import type { pickerControlValue } from '@remoteoss/remote-flows-core';

type SetValueOptions = Parameters<FormControl<unknown>['setValue']>[1];
type ResetArgs = Parameters<FormControl<unknown>['reset']>;
type PickerValue = ReturnType<typeof pickerControlValue>;

export class FormValueControl extends FormControl<unknown> {
  private readonly initiallyUnset: boolean;
  private defaultReset?: {
    options: NonNullable<SetValueOptions>;
    explicitWrites: number;
  };
  private explicitWrites = 0;
  private unsetReference?: WeakRef<FormControl>;

  constructor(
    initialValue: unknown,
    picker: PickerValue,
    private readonly unsetPickers: Set<WeakRef<FormControl>>,
  ) {
    super(picker?.selected ?? initialValue ?? '', {
      nonNullable: Boolean(picker),
    });
    this.initiallyUnset = picker?.unset ?? false;
    this.trackUnset(this.initiallyUnset);
  }

  private trackUnset(unset: boolean) {
    if (unset) {
      this.unsetReference ??= new WeakRef(this);
      this.unsetPickers.add(this.unsetReference);
    } else if (this.unsetReference) {
      this.unsetPickers.delete(this.unsetReference);
    }
  }

  override setValue(value: unknown, options?: SetValueOptions) {
    const reset = this.defaultReset;
    if (reset && options === reset.options) {
      this.defaultReset = undefined;
      this.trackUnset(
        reset.explicitWrites === this.explicitWrites &&
          value === this.defaultValue,
      );
    } else {
      this.explicitWrites++;
      this.trackUnset(false);
    }
    super.setValue(value, options);
  }

  override reset(value?: ResetArgs[0], options?: ResetArgs[1]) {
    if (value !== undefined || !this.initiallyUnset) {
      super.reset(value, options);
      return;
    }
    const previousReset = this.defaultReset;
    const resetOptions = { ...options };
    this.defaultReset = {
      options: resetOptions,
      explicitWrites: this.explicitWrites,
    };
    try {
      super.reset(value, resetOptions);
    } finally {
      this.defaultReset = previousReset;
    }
  }

  setForcedValue(value: unknown, picker: PickerValue) {
    this.trackUnset(picker?.unset ?? false);
    super.setValue(picker?.selected ?? value, { onlySelf: true });
  }
}
