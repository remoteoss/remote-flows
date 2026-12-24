import '@angular/compiler';
import {
  Component,
  provideZonelessChangeDetection,
  ɵsetClassMetadata as setClassMetadata,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { By } from '@angular/platform-browser';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import type { FieldMeta } from '@remoteoss/remote-flows-core';
import { signalInputForJit } from '../../test-utils/jit';
import {
  FieldComponent,
  FIELD_COMPONENTS,
  type FieldView,
} from './field-contract';
import { FieldOutlet } from './field-outlet';

@Component({
  selector: 'test-text-field',
  template: '{{ meta().name }}|{{ path() }}',
})
class TextField extends FieldComponent {}

@Component({
  selector: 'test-legacy-fieldset',
  imports: [FieldOutlet],
  template: `
    <fieldset class="legacy-fieldset">
      @for (child of children(); track child.key) {
        <rf-field [view]="child" />
      }
    </fieldset>
  `,
})
class LegacyFieldset extends FieldComponent {}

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
  for (const fieldComponent of [TextField, LegacyFieldset]) {
    setClassMetadata(fieldComponent, null, null, {
      path: signalInputForJit(true),
      meta: signalInputForJit(true),
      control: signalInputForJit(false),
      children: signalInputForJit(false),
      array: signalInputForJit(false),
    });
  }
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

  it('renders flat-fieldset children directly when the registry has no flat-fieldset component', () => {
    TestBed.overrideProvider(FIELD_COMPONENTS, {
      useValue: { text: TextField, fieldset: LegacyFieldset },
    });
    const group = new FormGroup({ city: new FormControl('Paris') });
    const legacyGroup: FieldView = {
      key: 'address',
      meta: { ...cityMeta, name: 'address', type: 'fieldset' },
      control: group,
      children: [
        { ...cityField, key: 'address.city', control: group.controls['city'] },
      ],
      array: null,
    };
    const flatFieldset: FieldView = {
      key: 'fieldset-flat:address',
      meta: { ...cityMeta, name: 'address', type: 'fieldset-flat' },
      control: null,
      children: [legacyGroup],
      array: null,
    };
    const fixture = TestBed.createComponent(FieldOutlet);
    fixture.componentRef.setInput('view', flatFieldset);

    expect(() => fixture.detectChanges()).not.toThrow();
    const legacy = fixture.debugElement.query(By.directive(LegacyFieldset))
      .componentInstance as LegacyFieldset;
    expect(legacy.control()).toBe(group);
    expect(fixture.nativeElement.textContent.trim()).toBe('city|address.city');
    expect(fixture.nativeElement.style.display).toBe('contents');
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
  ])(
    'shows a structured alert for an unregistered %s field',
    (type, message) => {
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
      ).nativeElement as HTMLParagraphElement;
      expect(alert.textContent?.trim()).toBe(message);
      expect(alert.dataset['diagnostic']).toBe('unsupported-field-component');
      expect(alert.dataset['fieldType']).toBe(type);
      expect(alert.dataset['fieldPath']).toBe(`contract.${type}`);
    },
  );
});
