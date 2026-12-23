import '@angular/compiler';
import {
  Component,
  provideZonelessChangeDetection,
  ɵsetClassMetadata as setClassMetadata,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { By } from '@angular/platform-browser';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import type { FieldMeta } from '@remoteoss/remote-flows-core';
import { signalInputForJit } from '../../test-utils/jit';
import { FieldComponent, FIELD_COMPONENTS, FieldView } from './field-contract';
import { FieldOutlet } from './field-outlet';

@Component({
  selector: 'test-text-field',
  template: '{{ meta().name }}|{{ path() }}',
})
class TextField extends FieldComponent {}

const cityMeta: FieldMeta = {
  name: 'city',
  label: 'City',
  hideLabel: false,
  description: null,
  type: 'text',
  required: false,
  multiple: false,
  disabled: false,
  minDate: null,
  options: [],
  additionalProps: {},
  statement: null,
  forcedValue: null,
};

const childField: FieldView = {
  key: 'address.city.district',
  meta: cityMeta,
  control: null,
  children: [],
  array: null,
};

const cityField: FieldView = {
  key: 'address.city',
  meta: cityMeta,
  control: new FormControl('Paris'),
  children: [childField],
  array: {
    addFieldText: 'Add city',
    canAdd: true,
    add: () => undefined,
    rows: [],
  },
};

beforeAll(() => {
  TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  setClassMetadata(FieldOutlet, null, null, {
    view: signalInputForJit(true),
  });
  // Mirrors FieldComponent's signal inputs for Angular JIT; keep in sync with field-contract.ts.
  setClassMetadata(TextField, null, null, {
    path: signalInputForJit(true),
    meta: signalInputForJit(true),
    control: signalInputForJit(false),
    children: signalInputForJit(false),
    array: signalInputForJit(false),
  });
});

beforeEach(() => {
  TestBed.configureTestingModule({
    imports: [FieldOutlet],
    providers: [
      provideZonelessChangeDetection(),
      { provide: FIELD_COMPONENTS, useValue: { text: TextField } },
    ],
  });
});

afterEach(() => TestBed.resetTestingModule());

afterAll(() => TestBed.resetTestEnvironment());

describe('FieldOutlet', () => {
  it('passes the field name and path to its component', () => {
    const fixture = TestBed.createComponent(FieldOutlet);
    fixture.componentRef.setInput('view', cityField);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent.trim()).toBe('city|address.city');
    const field = fixture.debugElement.query(By.directive(TextField))
      .componentInstance as TextField;
    expect(field.children()).toEqual([childField]);
    expect(field.control()).toBe(cityField.control);
    expect(field.array()).toBe(cityField.array);
  });

  it.each([
    [
      'signature',
      'Field type "signature" is not supported (field "contract.signature").',
    ],
    [
      'toString',
      'Field type "toString" is not supported (field "contract.toString").',
    ],
  ])('shows an alert for an unregistered %s field', (type, message) => {
    TestBed.overrideProvider(FIELD_COMPONENTS, { useValue: {} });
    const fixture = TestBed.createComponent(FieldOutlet);
    const view: FieldView = {
      key: `contract.${type}`,
      meta: { ...cityMeta, name: type, type },
      control: null,
      children: [],
      array: null,
    };
    fixture.componentRef.setInput('view', view);

    expect(() => fixture.detectChanges()).not.toThrow();
    const alert = fixture.debugElement.query(
      By.css('p.rf-field-unsupported[role="alert"]'),
    );
    expect(alert.nativeElement.textContent.trim()).toBe(message);
  });
});
