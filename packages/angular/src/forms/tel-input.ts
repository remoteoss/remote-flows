import {
  computed,
  Directive,
  effect,
  ElementRef,
  forwardRef,
  inject,
  input,
  Renderer2,
  type Signal,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import {
  buildPhoneCountries,
  getCountryDataByCountryCode,
  getCountryFromPhoneNumber,
  hasIncompatibleDialCode,
  phoneNumberFromInput,
  phoneNumberFromSelection,
  splitInternationalPhoneNumber,
  type PhoneCountry as CorePhoneCountry,
} from '@remoteoss/remote-flows-core';
import type { FieldOption } from './field-contract';

export interface PhoneCountry {
  readonly name: string;
  readonly dialCode: string;
  readonly pattern: string;
  readonly areaCodes?: readonly string[];
}

@Directive({
  selector: 'input[rfTelInput]',
  exportAs: 'rfTelInput',
  standalone: true,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => TelInputDirective),
      multi: true,
    },
  ],
  host: {
    '(input)': 'editNumber()',
    '(blur)': 'touch()',
  },
})
export class TelInputDirective implements ControlValueAccessor {
  readonly options = input<readonly FieldOption[]>([], { alias: 'rfTelInput' });
  private readonly phoneCountries = computed(() =>
    buildPhoneCountries(this.options()),
  );
  readonly countries: Signal<readonly PhoneCountry[]> = this.phoneCountries;
  private readonly countryData = computed(() =>
    getCountryDataByCountryCode(this.phoneCountries()),
  );
  private readonly value = signal('');
  private readonly manualCountry = signal<CorePhoneCountry | undefined>(
    undefined,
  );
  private readonly currentCountry = computed(
    () =>
      this.manualCountry() ??
      getCountryFromPhoneNumber(this.countryData(), this.value()),
  );
  readonly selectedCountry: Signal<PhoneCountry | undefined> =
    this.currentCountry;
  private readonly numberParts = computed(() =>
    splitInternationalPhoneNumber(this.value(), this.currentCountry()),
  );

  private readonly isDisabled = signal(false);
  readonly disabled = this.isDisabled.asReadonly();
  private readonly element =
    inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly renderer = inject(Renderer2);
  private onChange: (value: string) => void = () => undefined;
  protected onTouched: () => void = () => undefined;

  constructor() {
    effect(() => this.renderNumber());
  }

  writeValue(value: string | null | undefined) {
    const country = this.manualCountry();
    if (value && country && hasIncompatibleDialCode(value, country)) {
      this.manualCountry.set(undefined);
    }
    this.setValue(value ?? '');
  }

  registerOnChange(onChange: (value: string) => void) {
    this.onChange = onChange;
    this.manualCountry.set(undefined);
    this.renderNumber();
  }

  registerOnTouched(onTouched: () => void) {
    this.onTouched = onTouched;
  }

  touch() {
    this.onTouched();
  }

  setDisabledState(disabled: boolean) {
    this.isDisabled.set(disabled);
    this.renderer.setProperty(this.element, 'disabled', disabled);
  }

  selectCountry(country: PhoneCountry | undefined) {
    if (country && !this.disabled()) {
      const selected = { ...country, areaCodes: country.areaCodes?.slice() };
      const value = phoneNumberFromSelection(
        this.numberParts().phoneNumber,
        selected,
      );
      this.manualCountry.set(selected);
      this.updateValue(value);
    }
  }

  protected editNumber() {
    if (!this.disabled()) {
      const { prefix } = this.numberParts();
      const { value } = this.element;
      this.updateValue(
        phoneNumberFromInput(value, prefix, this.currentCountry()),
      );
    }
  }

  private updateValue(value: string) {
    this.setValue(value);
    this.onChange(value);
  }

  private setValue(value: string) {
    if (!value || value === '+') {
      this.manualCountry.set(undefined);
    }
    this.value.set(value);
    this.renderNumber();
  }

  private renderNumber() {
    const number = this.numberParts().phoneNumber;
    if (this.element.value !== number) {
      this.renderer.setProperty(this.element, 'value', number);
    }
  }
}
