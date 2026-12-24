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
import type { JSFFieldset } from '../types';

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
  kind: 'control' | 'statement' | 'fieldset' | 'fieldset-flat' | 'array';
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
  hidden?: boolean;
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

function groupFlatFieldsets(
  fields: JsfField[],
  fieldsets: JSFFieldset,
): JsfField[] {
  const flatFieldsetsKeys = Object.keys(fieldsets);
  if (!flatFieldsetsKeys.length) {
    return fields;
  }

  const fieldsByName = new Map<string, JsfField>();
  for (const field of fields) {
    if (field.type !== 'fieldset-flat' && !fieldsByName.has(field.name)) {
      fieldsByName.set(field.name, field);
    }
  }

  const claimedNames = new Set<string>();
  const wrappers: JsfField[] = [];

  for (const key of flatFieldsetsKeys) {
    const fieldset = fieldsets[key];
    if (!fieldset || typeof fieldset !== 'object') {
      continue;
    }
    const { propertiesByName, ...rest } = fieldset;
    const childFields: JsfField[] = [];
    if (Array.isArray(propertiesByName)) {
      for (const name of propertiesByName) {
        if (claimedNames.has(name)) {
          continue;
        }
        const field = fieldsByName.get(name);
        if (!field) {
          continue;
        }
        claimedNames.add(name);
        childFields.push(field);
      }
    }

    wrappers.push({
      ...rest,
      name: key,
      type: 'fieldset-flat',
      inputType: 'fieldset-flat',
      fields: childFields,
      label: fieldset.title,
    });
  }

  if (!wrappers.length) {
    return fields;
  }

  const sorted = wrappers.reduce((accumulator, wrapper) => {
    const next = [...accumulator];
    const firstChild = resolveGroupArrayFields(wrapper.fields)[0];
    const position = firstChild
      ? accumulator.findIndex(
          (item) =>
            item.type !== 'fieldset-flat' && item.name === firstChild.name,
        )
      : accumulator.length;
    next.splice(position === -1 ? accumulator.length : position, 0, wrapper);
    return next;
  }, fields);

  return sorted.filter(
    (field) => field.type === 'fieldset-flat' || !claimedNames.has(field.name),
  );
}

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

function buildFieldNodes(
  getInitialFields: () => JsfField[],
  getLiveFields: () => JsfField[],
  inheritedProps: () => Record<string, unknown>,
  resolve: ResolveField,
  hasForcedValue: HasForcedValue,
): FieldNode[] {
  return getInitialFields().flatMap((initial): FieldNode[] => {
    if (initial.deprecated === true) {
      return [];
    }

    if (initial.type === 'fieldset-flat' && initial.fields) {
      const initialChildren = resolveGroupArrayFields(initial.fields);

      const findLiveFieldset = (liveFields: JsfField[]) =>
        liveFields.find(
          (field) =>
            field.type === 'fieldset-flat' && field.name === initial.name,
        );

      const resolveChildrenFrom = (liveFields: JsfField[]): JsfField[] => {
        const current = findLiveFieldset(liveFields);
        if (current?.fields) {
          return resolveGroupArrayFields(current.fields);
        }
        const byName = new Map<string, JsfField>();
        for (const field of liveFields) {
          if (field.type !== 'fieldset-flat' && !byName.has(field.name)) {
            byName.set(field.name, field);
          }
        }
        return initialChildren.map((child) => byName.get(child.name) ?? child);
      };

      const getLiveChildren = () => resolveChildrenFrom(getLiveFields());
      const flatLive = () => findLiveFieldset(getLiveFields()) ?? initial;
      const children = buildFieldNodes(
        () => initialChildren,
        getLiveChildren,
        () => ({}),
        resolve,
        hasForcedValue,
      );
      return [
        {
          name: initial.name,
          kind: 'fieldset-flat',
          isVisible: (values) => {
            const liveFields = getLiveFields();
            const resolved = resolve(
              {
                ...(findLiveFieldset(liveFields) ?? initial),
                fields: resolveChildrenFrom(liveFields),
              },
              values,
            );
            if (isFieldSkipped(resolved)) {
              return false;
            }
            return fieldsetHasVisibleContent(resolved, values, resolve);
          },
          isSkipped: (values) =>
            Boolean(isFieldSkipped(resolve(flatLive(), values))),
          meta: (values) =>
            toMeta(
              resolve(flatLive(), values),
              false,
              inheritedProps,
              neverForced,
            ),
          lockedDefault: () => undefined,
          children,
          array: null,
        },
      ];
    }

    const isStatement = initial.type === 'hidden' && Boolean(initial.statement);

    const live = () =>
      getLiveFields().find(
        (field) =>
          field.type !== 'fieldset-flat' && field.name === initial.name,
      ) ?? initial;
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
      const getChildFields = () => {
        const fieldsetFields = live().fields;
        return Array.isArray(fieldsetFields) ? fieldsetFields : [];
      };
      node.children = buildFieldNodes(
        getChildFields,
        getChildFields,
        () => ({}),
        resolve,
        hasForcedValue,
      );
    }

    if (initial.type === 'group-array' && initial.fields) {
      node.kind = 'array';
      const getItemFields = () => resolveGroupArrayFields(live().fields);
      node.array = {
        minItems: initial.minItems ?? 0,
        maxItems: initial.maxItems,
        addFieldText: initial.addFieldText ?? 'Add item',
        itemFields: buildFieldNodes(
          getItemFields,
          getItemFields,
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

export function toFieldNodes(
  getFields: () => JsfField[],
  fieldsets?: JSFFieldset,
): FieldNode[] {
  const getInitialFields =
    fieldsets && Object.keys(fieldsets).length > 0
      ? () => groupFlatFieldsets(getFields(), fieldsets)
      : getFields;

  return buildFieldNodes(
    getInitialFields,
    getFields,
    () => ({}),
    resolveFieldDynamicProperties,
    checkFieldHasForcedValue,
  );
}
