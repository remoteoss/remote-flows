import {
  checkFieldHasForcedValue,
  fieldsetHasVisibleContent,
  getBlankRowValues,
  getFieldRenderType,
  isFieldSkipped,
  isForcedHiddenValue,
  resolveFieldDynamicProperties,
  resolveGroupArrayFields,
} from './fieldHelpers';
import type { GroupArrayFields } from './fieldHelpers';
import { getInitialGroupArrayRows } from './form';

export type FieldOption = {
  value: string;
  label: string;
  disabled?: boolean;
  pattern?: string;
  meta?: {
    countryCode?: string;
    [key: string]: unknown;
  };
};

export type FieldStatement = {
  title: string | null;
  description: string | null;
  severity: string;
};

export type FieldMeta = {
  name: string;
  label: string;
  hideLabel: boolean;
  description: string | null;
  type: string;
  required: boolean;
  multiple: boolean;
  disabled: boolean;
  minDate: string | null;
  options: FieldOption[];
  additionalProps: Record<string, unknown>;
  statement: FieldStatement | null;
  forcedValue: unknown | null;
};

export type ArrayConfig = {
  minItems: number;
  maxItems: number | undefined;
  addFieldText: string;
  itemFields: FieldNode[];
  blankRow: () => Record<string, unknown>;
  defaultRow: () => Record<string, unknown>;
};

export type FieldNode = {
  name: string;
  kind: 'control' | 'statement' | 'fieldset' | 'array';
  /** True when not skipped; consumers must also filter out controls with meta.type === 'hidden'. */
  isVisible: (values: Record<string, unknown>) => boolean;
  isSkipped: (values: Record<string, unknown>) => boolean;
  meta: (values: Record<string, unknown>) => FieldMeta;
  lockedDefault: (values: Record<string, unknown>) => unknown;
  children: FieldNode[];
  array: ArrayConfig | null;
};

type JsfField = {
  name: string;
  nameKey?: string;
  type: string;
  inputType: string;
  label?: string;
  description?: string;
  required?: boolean;
  multiple?: boolean;
  jsonType?: string | string[];
  disabled?: boolean;
  readOnly?: boolean;
  minDate?: string;
  default?: unknown;
  const?: unknown;
  isVisible?: boolean;
  deprecated?: boolean;
  options?: FieldOption[];
  fields?: GroupArrayFields<JsfField>;
  additionalProps?: Record<string, unknown>;
  statement?: { title?: string; description?: string; severity?: string };
  hideLabel?: boolean;
  addFieldText?: string;
  minItems?: number;
  maxItems?: number;
};

type ResolveField = (
  field: JsfField,
  values: Record<string, unknown>,
) => JsfField;

type HasForcedValue = (field: JsfField) => boolean;

const isLocked = (field: JsfField) =>
  field.disabled === true || field.readOnly === true;

const withoutDynamicProperties: ResolveField = (field) => field;

const neverForced: HasForcedValue = () => false;

function toMeta(
  field: JsfField,
  isStatement: boolean,
  inheritedProps: () => Record<string, unknown>,
  hasForcedValue: HasForcedValue,
): FieldMeta {
  const isForced = hasForcedValue(field);
  return {
    name: field.name,
    label: field.label ?? field.name,
    hideLabel: field.hideLabel === true,
    description: field.description ?? null,
    type: isStatement
      ? 'statement'
      : isForced
        ? 'forced-value'
        : getFieldRenderType(field),
    required: field.required === true,
    multiple:
      field.multiple === true ||
      (Array.isArray(field.jsonType)
        ? field.jsonType.includes('array')
        : field.jsonType === 'array'),
    disabled: isLocked(field),
    minDate: field.minDate ?? null,
    options: field.options ?? [],
    additionalProps: { ...inheritedProps(), ...field.additionalProps },
    statement: field.statement
      ? {
          title: field.statement.title ?? null,
          description: field.statement.description ?? null,
          severity: field.statement.severity ?? 'info',
        }
      : null,
    forcedValue: isForced ? field.const : null,
  };
}

export function toFieldNodes(
  getFields: () => JsfField[],
  inheritedProps: () => Record<string, unknown> = () => ({}),
  resolve: ResolveField = resolveFieldDynamicProperties,
  hasForcedValue: HasForcedValue = checkFieldHasForcedValue,
): FieldNode[] {
  return getFields().flatMap((initial): FieldNode[] => {
    if (initial.deprecated === true) {
      return [];
    }
    const isStatement = initial.type === 'hidden' && Boolean(initial.statement);

    const live = () =>
      getFields().find((field) => field.name === initial.name) ?? initial;
    const isFieldset = initial.type === 'fieldset' && Boolean(initial.fields);

    const node: FieldNode = {
      name: initial.name,
      kind: isStatement ? 'statement' : 'control',
      isVisible: (values) => {
        const resolved = resolve(live(), values);
        if (isFieldSkipped(resolved)) {
          return false;
        }
        return isFieldset
          ? fieldsetHasVisibleContent(resolved, values, resolve)
          : true;
      },
      isSkipped: (values) => Boolean(isFieldSkipped(resolve(live(), values))),
      meta: (values) =>
        toMeta(
          resolve(live(), values),
          isStatement,
          inheritedProps,
          hasForcedValue,
        ),
      lockedDefault: (values) => {
        const resolved = resolve(live(), values);
        if (
          hasForcedValue(resolved) ||
          (!isStatement && isForcedHiddenValue(resolved))
        ) {
          return resolved.const;
        }
        if (!isStatement && resolved.type === 'hidden') {
          return undefined;
        }
        return isLocked(resolved) ? resolved.default : undefined;
      },
      children: [],
      array: null,
    };

    if (isFieldset) {
      node.kind = 'fieldset';
      node.children = toFieldNodes(
        () => {
          const fieldsetFields = live().fields;
          return Array.isArray(fieldsetFields) ? fieldsetFields : [];
        },
        undefined,
        resolve,
        hasForcedValue,
      );
    }

    if (initial.type === 'group-array' && initial.fields) {
      node.kind = 'array';
      node.array = {
        minItems: initial.minItems ?? 0,
        maxItems: initial.maxItems,
        addFieldText: initial.addFieldText ?? 'Add item',
        itemFields: toFieldNodes(
          () => resolveGroupArrayFields(live().fields),
          () => live().additionalProps ?? {},
          withoutDynamicProperties,
          neverForced,
        ),
        blankRow: () => getBlankRowValues(live().fields),
        defaultRow: () => getInitialGroupArrayRows(live(), [{}])[0],
      };
    }

    return [node];
  });
}
