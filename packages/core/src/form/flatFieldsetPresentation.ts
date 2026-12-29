import { fieldsetHasVisibleContent, isFieldSkipped } from './fieldHelpers';
import type { JSFFieldset } from '../types';

type FlatFieldset<T> = Omit<JSFFieldset[string], 'propertiesByName'> & {
  name: string;
  label: string;
  type: 'fieldset-flat';
  inputType: 'fieldset-flat';
  fields: T[];
};

function groupableName(field: object) {
  if ('type' in field && field.type === 'fieldset-flat') {
    return undefined;
  }
  return 'name' in field && typeof field.name === 'string'
    ? field.name
    : undefined;
}

export function planFlatFieldsets<T extends object>(
  fields: T[],
  fieldsets?: JSFFieldset | null,
): (T | FlatFieldset<T>)[] {
  const entries = Object.entries(fieldsets ?? {});
  if (!entries.length) {
    return fields;
  }

  const byName = new Map<string, { field: T; index: number }>();
  fields.forEach((field, index) => {
    const name = groupableName(field);
    if (name !== undefined && !byName.has(name)) {
      byName.set(name, { field, index });
    }
  });

  const claimed = new Set<string>();
  const anchored = new Map<number, FlatFieldset<T>>();
  const unanchored: FlatFieldset<T>[] = [];

  for (const [name, fieldset] of entries) {
    if (!fieldset || typeof fieldset !== 'object') {
      continue;
    }
    const { propertiesByName, ...props } = fieldset;
    const members = (
      Array.isArray(propertiesByName) ? propertiesByName : []
    ).flatMap((member) => {
      const match = byName.get(member);
      if (!match || claimed.has(member)) {
        return [];
      }
      claimed.add(member);
      return [match];
    });

    const wrapper: FlatFieldset<T> = {
      ...props,
      name,
      label: fieldset.title,
      type: 'fieldset-flat',
      inputType: 'fieldset-flat',
      fields: members.map(({ field }) => field),
    };
    if (members.length) {
      anchored.set(members[0].index, wrapper);
    } else {
      unanchored.push(wrapper);
    }
  }

  return [
    ...fields.flatMap((field, index): (T | FlatFieldset<T>)[] => {
      const wrapper = anchored.get(index);
      if (wrapper) {
        return [wrapper];
      }
      const name = groupableName(field);
      return name !== undefined && claimed.has(name) ? [] : [field];
    }),
    ...unanchored,
  ];
}

export function flatFieldsetKey(path: string) {
  return `fieldset-flat:${path}`;
}

export function isFlatFieldsetVisible(
  resolvedFieldset: object,
  values: Record<string, unknown>,
  resolve?: Parameters<typeof fieldsetHasVisibleContent>[2],
) {
  return (
    !isFieldSkipped(resolvedFieldset) &&
    fieldsetHasVisibleContent(resolvedFieldset, values, resolve)
  );
}
