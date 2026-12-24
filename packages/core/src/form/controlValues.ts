import type { ArrayConfig, FieldMeta, FieldNode } from './fieldTree';
import { getNestedValue } from './form';

type Values = Record<string, unknown>;

function isMultiValuePicker({
  type,
  multiple,
}: Pick<FieldMeta, 'type' | 'multiple'>): boolean {
  return (
    type === 'multi-select' ||
    type === 'select-multiple' ||
    (type === 'countries' && multiple)
  );
}

const emptyPickerValues = new WeakSet<readonly unknown[]>();

export function initialPickerControlValue(
  meta: Pick<FieldMeta, 'type' | 'multiple'>,
  value: unknown,
): unknown[] | undefined {
  if (!isMultiValuePicker(meta)) {
    return undefined;
  }
  if (Array.isArray(value)) {
    return value;
  }
  if (value != null && value !== '') {
    return [value];
  }
  const empty: unknown[] = [];
  emptyPickerValues.add(empty);
  return empty;
}

function isValues(value: unknown): value is Values {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeRowPickerBlanks(
  nodes: readonly FieldNode[],
  values: Values,
  supplied: unknown = {},
  inRow = false,
): Values {
  let result = { ...values };
  for (const node of nodes) {
    if (node.kind === 'fieldset-flat') {
      result = normalizeRowPickerBlanks(node.children, result, supplied, inRow);
      continue;
    }
    const value = values[node.name];
    const suppliedValue = getNestedValue(supplied, node.name);
    if (node.kind === 'fieldset' && isValues(value)) {
      result[node.name] = normalizeRowPickerBlanks(
        node.children,
        value,
        suppliedValue,
        inRow,
      );
    } else if (node.kind === 'array' && node.array && Array.isArray(value)) {
      const { itemFields } = node.array;
      const suppliedRows = Array.isArray(suppliedValue) ? suppliedValue : [];
      result[node.name] = value.map((row: unknown, index) =>
        isValues(row)
          ? normalizeRowPickerBlanks(itemFields, row, suppliedRows[index], true)
          : row,
      );
    } else if (
      inRow &&
      node.kind === 'control' &&
      Array.isArray(value) &&
      value.length === 0 &&
      !Array.isArray(suppliedValue) &&
      isMultiValuePicker(node.meta(values))
    ) {
      result[node.name] = '';
    }
  }
  return result;
}

export function initialFormControlValues(
  nodes: readonly FieldNode[],
  values: Values,
  supplied: Values,
): Values {
  return normalizeRowPickerBlanks(nodes, values, supplied);
}

export function blankRowControlValues({
  itemFields,
  blankRow,
}: ArrayConfig): Values {
  return normalizeRowPickerBlanks(itemFields, blankRow(), {}, true);
}

export function toFormEngineValues(
  nodes: readonly FieldNode[],
  values: Values,
): Values {
  let result = { ...values };
  for (const node of nodes) {
    if (node.kind === 'fieldset-flat') {
      result = toFormEngineValues(node.children, result);
      continue;
    }
    const value = values[node.name];
    if (node.kind === 'fieldset' && isValues(value)) {
      result[node.name] = toFormEngineValues(node.children, value);
    } else if (node.kind === 'array' && node.array && Array.isArray(value)) {
      const { itemFields } = node.array;
      result[node.name] = value.map((row: unknown) =>
        isValues(row) ? toFormEngineValues(itemFields, row) : row,
      );
    } else if (
      node.kind === 'control' &&
      Array.isArray(value) &&
      value.length === 0 &&
      emptyPickerValues.has(value)
    ) {
      result[node.name] = '';
    }
  }
  return result;
}
