import '@angular/compiler';
import {
  Component,
  Input,
  provideZonelessChangeDetection,
  signal,
  ɵsetClassMetadata as setClassMetadata,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import { TelInputDirective } from './tel-input';

@Component({
  imports: [ReactiveFormsModule, TelInputDirective],
  template: `
    <input
      type="tel"
      [formControl]="control()"
      [rfTelInput]="options()"
      #tel="rfTelInput"
    />
    <button type="button" [disabled]="tel.disabled()" (blur)="tel.touch()">
      Country code
    </button>
  `,
})
class PhoneField {
  readonly control = signal(new FormControl(''));
  readonly options = signal([
    { label: 'Australia', meta: { countryCode: '61' } },
    { label: 'United States', meta: { countryCode: '1' } },
    {
      label: 'Canada',
      meta: { countryCode: '1' },
      pattern: '^(\\+1)(204)[0-9]{7}$',
    },
  ]);
}

beforeAll(() => {
  TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  setClassMetadata(TelInputDirective, null, null, {
    options: [{ type: Input, args: [{ alias: 'rfTelInput', isSignal: true }] }],
  });
});

beforeEach(() => {
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection()],
  });
});

afterEach(() => TestBed.resetTestingModule());
afterAll(() => TestBed.resetTestEnvironment());

function renderPhoneField(value = '', updateOn: 'change' | 'blur' = 'change') {
  const fixture = TestBed.createComponent(PhoneField);
  const control = new FormControl(value, { updateOn });
  fixture.componentInstance.control.set(control);
  fixture.detectChanges();
  const field = fixture.debugElement.query(By.directive(TelInputDirective));
  const tel = field.injector.get(TelInputDirective);
  const input = field.nativeElement as HTMLInputElement;
  const onChange = vi.fn();
  control.valueChanges.subscribe(onChange);
  function type(value: string) {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }
  return { control, fixture, input, onChange, tel, type };
}

describe('TelInputDirective', () => {
  it('commits a picker-only change when the picker blurs', () => {
    const { control, fixture, onChange, tel } = renderPhoneField('', 'blur');
    tel.selectCountry(tel.countries()[0]);
    expect(control.value).toBe('');
    expect(control.touched).toBe(false);

    const picker = fixture.debugElement.query(By.css('button'));
    picker.triggerEventHandler('blur');
    expect(control.value).toBe('+61');
    expect(control.touched).toBe(true);
    expect(onChange.mock.calls).toEqual([['+61']]);
  });

  it('normalizes spaced edits even when the control value stays the same', () => {
    const { control, input, onChange, tel, type } = renderPhoneField();
    type('+61 412 345 678');
    expect(control.value).toBe('+61412345678');
    expect(tel.selectedCountry()?.name).toBe('Australia');
    expect(input.value).toBe('412345678');

    type('412 345678');
    expect(input.value).toBe('412345678');
    expect(onChange.mock.calls).toEqual([['+61412345678'], ['+61412345678']]);
    expect(control.touched).toBe(false);
    input.dispatchEvent(new Event('blur'));
    expect(control.touched).toBe(true);
  });

  it('keeps a manual choice through edits until the control is cleared', () => {
    const { control, input, onChange, tel, type } = renderPhoneField();
    tel.selectCountry(tel.countries()[0]);
    type('412 345 678');
    type('');
    expect(onChange.mock.calls).toEqual([['+61'], ['+61412345678'], ['+61']]);
    expect(input.value).toBe('');
    expect(tel.selectedCountry()?.name).toBe('Australia');

    tel.selectCountry(tel.countries()[1]);
    type('2041234567');
    expect(control.value).toBe('+12041234567');
    expect(tel.selectedCountry()?.name).toBe('United States');

    control.setValue('+', { emitEvent: false });
    type('12041234567');
    expect(tel.selectedCountry()?.name).toBe('Canada');
  });

  it('renders loaded values and reacts to silent writes without emitting', () => {
    const { control, fixture, input, onChange, tel } =
      renderPhoneField('0061 412 345 678');
    expect(input.value).toBe(' 412 345 678');
    expect(control.value).toBe('0061 412 345 678');
    expect(control.pristine).toBe(true);

    fixture.componentInstance.options.update((options) => options.slice(1));
    fixture.detectChanges();
    expect(input.value).toBe('61 412 345 678');

    control.setValue('+12041234567', { emitEvent: false });
    expect(tel.selectedCountry()?.name).toBe('Canada');
    expect(input.value).toBe('2041234567');

    control.disable({ emitEvent: false });
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector(
      'button',
    );
    expect(input).toBeDisabled();
    expect(button).toBeDisabled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('detects the country again when the same input receives a new control', () => {
    const { control, fixture, input, tel } = renderPhoneField();
    tel.selectCountry(tel.countries()[1]);
    control.setValue('+12041234567', { emitEvent: false });
    expect(tel.selectedCountry()?.name).toBe('United States');

    const replacement = new FormControl('+61412345678');
    const onChange = vi.fn();
    replacement.valueChanges.subscribe(onChange);
    fixture.componentInstance.control.set(replacement);
    fixture.detectChanges();

    expect([tel.selectedCountry()?.name, input.value]).toEqual([
      'Australia',
      '412345678',
    ]);
    expect(replacement.value).toBe('+61412345678');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps all national digits when a model write changes the dial code', () => {
    const { control, input, onChange, tel, type } = renderPhoneField();
    tel.selectCountry(tel.countries()[0]);
    onChange.mockClear();

    control.setValue('+12041234567', { emitEvent: false });
    expect(tel.selectedCountry()?.name).toBe('Canada');
    expect(input.value).toBe('2041234567');
    expect(onChange).not.toHaveBeenCalled();

    type(`${input.value} `);
    expect(control.value).toBe('+12041234567');
  });
});
