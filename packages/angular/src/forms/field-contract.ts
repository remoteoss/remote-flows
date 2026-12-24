import {
  computed,
  Directive,
  InjectionToken,
  input,
  Type,
} from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
} from '@angular/forms';
import { controlState } from './control-state';

export interface FieldOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly pattern?: string;
  readonly meta?: Readonly<{ countryCode?: string; [key: string]: unknown }>;
}

export interface FieldStatement {
  readonly title: string | null;
  readonly description: string | null;
  readonly severity: string;
}

export interface FieldAdditionalProps {
  readonly currency?: string;
  readonly [key: string]: unknown;
}

export interface FieldMeta {
  readonly name: string;
  readonly label: string;
  readonly hideLabel: boolean;
  readonly description: string | null;
  readonly type: string;
  readonly required: boolean;
  readonly multiple: boolean;
  readonly disabled: boolean;
  readonly minDate: string | null;
  readonly options: readonly FieldOption[];
  readonly additionalProps: FieldAdditionalProps;
  readonly statement: FieldStatement | null;
  readonly forcedValue: unknown;
}

const rowIdBrand: unique symbol = Symbol();
export interface RowId {
  readonly [rowIdBrand]: true;
}

export function createRowId(): RowId {
  const id: RowId = { [rowIdBrand]: true };
  return Object.freeze(id);
}

export interface RowView {
  readonly id: RowId;
  readonly canRemove: boolean;
  readonly remove: () => void;
  readonly fields: readonly FieldView[];
}

export interface ArrayView {
  readonly addFieldText: string;
  readonly canAdd: boolean;
  readonly add: () => void;
  readonly rows: readonly RowView[];
}

interface FieldViewBase {
  readonly key: string;
  readonly meta: FieldMeta;
}

export interface LeafFieldView extends FieldViewBase {
  readonly kind: 'leaf';
  readonly path: string;
  readonly control: FormControl<unknown>;
}

export interface FieldsetView extends FieldViewBase {
  readonly kind: 'fieldset';
  readonly path: string;
  readonly control: FormGroup;
  readonly children: readonly FieldView[];
}

export interface FlatFieldsetView extends FieldViewBase {
  readonly kind: 'flat-fieldset';
  readonly path: null;
  readonly control: null;
  readonly children: readonly FieldView[];
}

export interface ArrayFieldView extends FieldViewBase {
  readonly kind: 'array';
  readonly path: string;
  readonly control: FormArray<FormGroup>;
  readonly array: ArrayView;
}

export interface StatementFieldView extends FieldViewBase {
  readonly kind: 'statement';
  readonly path: null;
  readonly control: null;
}

export type FieldView =
  | LeafFieldView
  | FieldsetView
  | FlatFieldsetView
  | ArrayFieldView
  | StatementFieldView;

export type LeafFieldType =
  | 'text'
  | 'email'
  | 'number'
  | 'money'
  | 'date'
  | 'date-range'
  | 'time'
  | 'tel'
  | 'textarea'
  | 'select'
  | 'multi-select'
  | 'select-multiple'
  | 'countries'
  | 'currencies'
  | 'radio'
  | 'radio-card'
  | 'checkbox'
  | 'ack-check'
  | 'file'
  | 'signature'
  | 'extra'
  | 'work-schedule'
  | 'work-week-schedule'
  | 'benefits'
  | 'forced-value';

export type FieldComponents = Readonly<
  Partial<Record<LeafFieldType, Type<LeafFieldComponent>>>
> & {
  readonly statement?: Type<FieldComponent & { readonly control?: never }>;
  readonly fieldset?: Type<FieldsetComponent>;
  readonly 'fieldset-flat'?: Type<FieldsetComponent>;
  readonly 'group-array'?: Type<ArrayFieldComponent>;
  readonly extensions?: Readonly<Record<string, Type<LeafFieldComponent>>>;
};

export const FIELD_COMPONENTS = new InjectionToken<FieldComponents>(
  'FIELD_COMPONENTS',
);

@Directive()
export abstract class FieldComponent {
  readonly key = input.required<string>();
  readonly path = input.required<string | null>();
  readonly meta = input.required<FieldMeta>();
}

@Directive()
abstract class ControlFieldComponent<
  T extends AbstractControl | null,
> extends FieldComponent {
  abstract readonly control: () => T;

  protected readonly state = controlState(computed(() => this.control()));
  protected readonly visibleError = computed(() => {
    const { error, touched } = this.state();
    return touched ? error : null;
  });
}

@Directive()
export abstract class LeafFieldComponent extends ControlFieldComponent<
  FormControl<unknown>
> {
  readonly control = input.required<FormControl<unknown>>();
  protected readonly formControl = this.control;
}

@Directive()
export abstract class FieldsetComponent extends ControlFieldComponent<FormGroup | null> {
  readonly control = input.required<FormGroup | null>();
  readonly children = input.required<readonly FieldView[]>();
}

@Directive()
export abstract class ArrayFieldComponent extends ControlFieldComponent<
  FormArray<FormGroup>
> {
  readonly control = input.required<FormArray<FormGroup>>();
  readonly array = input.required<ArrayView>();
}
