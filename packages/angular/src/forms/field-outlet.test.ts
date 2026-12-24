import '@angular/compiler';
import {
  Component,
  provideZonelessChangeDetection,
  ɵsetClassMetadata as setClassMetadata,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
} from '@angular/forms';
import { By } from '@angular/platform-browser';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import { signalInputForJit } from '../../test-utils/jit';
import {
  ArrayFieldComponent,
  FieldComponent,
  FieldOutlet,
  FieldsetComponent,
  LeafFieldComponent,
  type FieldComponents,
  type FieldMeta,
  type FieldView,
} from '../index';
import { FIELD_COMPONENTS } from './field-contract';

@Component({
  selector: 'test-text-field',
  imports: [ReactiveFormsModule],
  template: `<input
    [id]="key()"
    [attr.name]="path()"
    [formControl]="formControl()"
  />`,
})
class TextField extends LeafFieldComponent {}

@Component({
  selector: 'test-group-field',
  imports: [FieldOutlet],
  template: `<fieldset>
    <legend>{{ meta().label }}</legend>
    @for (child of children(); track child.key) {
      <rf-field [view]="child" />
    }
  </fieldset>`,
})
class GroupField extends FieldsetComponent {}

@Component({
  selector: 'test-array-field',
  template: `<button [disabled]="!array().canAdd" (click)="array().add()">
    {{ array().addFieldText }}
  </button>`,
})
class ArrayField extends ArrayFieldComponent {}

@Component({
  selector: 'test-statement-field',
  template: `<p>{{ meta().statement?.title }}</p>`,
})
class StatementField extends FieldComponent {}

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

const fields = {
  text: TextField,
  fieldset: GroupField,
  'fieldset-flat': GroupField,
  'group-array': ArrayField,
  statement: StatementField,
  extensions: { 'custom-text': TextField },
} satisfies FieldComponents;

beforeAll(() => {
  TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  const common = {
    key: signalInputForJit(true),
    path: signalInputForJit(true),
    meta: signalInputForJit(true),
  };
  setClassMetadata(FieldOutlet, null, null, { view: signalInputForJit(true) });
  setClassMetadata(TextField, null, null, {
    ...common,
    control: signalInputForJit(true),
  });
  setClassMetadata(GroupField, null, null, {
    ...common,
    control: signalInputForJit(true),
    children: signalInputForJit(true),
  });
  setClassMetadata(ArrayField, null, null, {
    ...common,
    control: signalInputForJit(true),
    array: signalInputForJit(true),
  });
  setClassMetadata(StatementField, null, null, common);
});

beforeEach(() => {
  TestBed.configureTestingModule({
    imports: [FieldOutlet],
    providers: [
      provideZonelessChangeDetection(),
      { provide: FIELD_COMPONENTS, useValue: fields },
    ],
  });
});

afterEach(() => TestBed.resetTestingModule());
afterAll(() => TestBed.resetTestEnvironment());

function render(view: FieldView): HTMLElement {
  const fixture = TestBed.createComponent(FieldOutlet);
  fixture.componentRef.setInput('view', view);
  fixture.detectChanges();
  return fixture.nativeElement;
}

describe('FieldOutlet', () => {
  it('connects a partner extension to the leaf control without using its render key as a data path', () => {
    const control = new FormControl<unknown>('Paris');
    const host = render({
      kind: 'leaf',
      key: 'city-render-key',
      path: 'address.city',
      meta: { ...cityMeta, type: 'custom-text' },
      control,
    });
    const input = host.querySelector('input');
    expect(input?.id).toBe('city-render-key');
    expect(input?.name).toBe('address.city');
    expect(input?.value).toBe('Paris');
    if (!input) {
      throw new Error('Missing city input');
    }
    input.value = 'Lyon';
    input.dispatchEvent(new Event('input'));
    expect(control.value).toBe('Lyon');
  });

  it('renders flat-fieldset children directly when the registry has no flat-fieldset component', () => {
    TestBed.overrideProvider(FIELD_COMPONENTS, {
      useValue: { text: TextField, fieldset: GroupField },
    });
    const cityControl = new FormControl<unknown>('Paris');
    const group = new FormGroup({ city: cityControl });
    const nestedGroup: FieldView = {
      kind: 'fieldset',
      key: 'address',
      path: 'address',
      meta: {
        ...cityMeta,
        name: 'address',
        label: 'Address',
        type: 'fieldset',
      },
      control: group,
      children: [
        {
          kind: 'leaf',
          key: 'address.city',
          path: 'address.city',
          meta: cityMeta,
          control: cityControl,
        },
      ],
    };
    const flatFieldset: FieldView = {
      kind: 'flat-fieldset',
      key: 'fieldset-flat:address',
      path: null,
      meta: { ...cityMeta, name: 'address', type: 'fieldset-flat' },
      control: null,
      children: [nestedGroup],
    };
    const fixture = TestBed.createComponent(FieldOutlet);
    fixture.componentRef.setInput('view', flatFieldset);

    expect(() => fixture.detectChanges()).not.toThrow();
    const nested = fixture.debugElement.query(By.directive(GroupField))
      .componentInstance as GroupField;
    expect(nested.control()).toBe(group);
    const input = fixture.nativeElement.querySelector('input');
    expect(input?.name).toBe('address.city');
    expect(input?.value).toBe('Paris');
    expect(fixture.nativeElement.style.display).toBe('contents');
  });

  it('renders nested and flat fieldsets, an array action and a statement using their own component inputs', () => {
    const add = vi.fn();
    const host = render({
      kind: 'flat-fieldset',
      key: 'layout',
      path: null,
      control: null,
      meta: { ...cityMeta, type: 'fieldset-flat', label: 'Layout' },
      children: [
        {
          kind: 'fieldset',
          key: 'address',
          path: 'address',
          control: new FormGroup({}),
          children: [],
          meta: { ...cityMeta, type: 'fieldset', label: 'Address' },
        },
        {
          kind: 'array',
          key: 'items',
          path: 'items',
          control: new FormArray<FormGroup>([]),
          meta: { ...cityMeta, type: 'group-array' },
          array: { addFieldText: 'Add item', canAdd: true, add, rows: [] },
        },
        {
          kind: 'statement',
          key: 'notice',
          path: null,
          control: null,
          meta: {
            ...cityMeta,
            type: 'statement',
            statement: {
              title: 'Read this first',
              description: null,
              severity: 'info',
            },
          },
        },
      ],
    });
    expect(
      Array.from(
        host.querySelectorAll('legend'),
        (legend) => legend.textContent,
      ),
    ).toEqual(['Layout', 'Address']);
    expect(host.querySelector('p')?.textContent).toBe('Read this first');
    host.querySelector('button')?.click();
    expect(add).toHaveBeenCalledOnce();
  });

  it.each(['signature', 'toString'])(
    'shows a structured alert for an unregistered %s field',
    (type) => {
      const host = render({
        kind: 'leaf',
        key: `contract.${type}`,
        path: `contract.${type}`,
        meta: { ...cityMeta, name: type, type },
        control: new FormControl<unknown>(''),
      });
      const alert = host.querySelector<HTMLParagraphElement>(
        'p.rf-field-unsupported[role="alert"]',
      );
      expect(alert?.textContent?.trim()).toBe(
        `Field type "${type}" is not supported (field "contract.${type}").`,
      );
      expect(alert?.dataset['diagnostic']).toBe('unsupported-field-component');
      expect(alert?.dataset['fieldType']).toBe(type);
      expect(alert?.dataset['fieldPath']).toBe(`contract.${type}`);
    },
  );
});
