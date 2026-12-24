import equal from 'fast-deep-equal';
import { convertToCents } from '../money';
import type { FieldNode } from './fieldTree';
import type { FormEngine, SyncedForm } from './formEngine';

type Values = Record<string, unknown>;
type DisplaySources = { partner?: Values; draft?: Values };

const isRecord = (value: unknown): value is Values =>
  value !== null &&
  typeof value === 'object' &&
  (Object.getPrototypeOf(value) === Object.prototype ||
    Object.getPrototypeOf(value) === null);

const asRecord = (value: unknown): Values => (isRecord(value) ? value : {});

const ownValue = (values: Values, name: string) =>
  Object.prototype.hasOwnProperty.call(values, name) ? values[name] : undefined;

export function omitUnsetSavedValues(values: Values): Values {
  return Object.fromEntries(
    Object.entries(values)
      .filter(([, value]) => value != null && value !== '')
      .map(([name, value]) => [
        name,
        Array.isArray(value)
          ? value.map((item: unknown) =>
              isRecord(item) ? omitUnsetSavedValues(item) : item,
            )
          : isRecord(value)
            ? omitUnsetSavedValues(value)
            : value,
      ]),
  );
}

function findValueNode(
  nodes: FieldNode[],
  name: string,
): FieldNode | undefined {
  for (const field of nodes) {
    if (field.kind === 'fieldset-flat') {
      const nested = findValueNode(field.children, name);
      if (nested) {
        return nested;
      }
      continue;
    }
    if (field.name === name) {
      return field;
    }
  }
  return undefined;
}

function mergeDisplayValues(
  nodes: FieldNode[],
  initial: Values,
  saved: Values,
  partner: Values,
  draft: Values,
): Values {
  let merged: Values = { ...initial };
  for (const node of nodes) {
    if (node.kind === 'fieldset-flat') {
      merged = mergeDisplayValues(node.children, merged, saved, partner, draft);
      continue;
    }
    if (node.kind === 'statement') {
      continue;
    }
    const name = node.name;
    const savedValue = ownValue(saved, name);
    const partnerValue = ownValue(partner, name);
    const draftValue = ownValue(draft, name);
    if (node.kind === 'fieldset') {
      merged[name] = mergeDisplayValues(
        node.children,
        asRecord(ownValue(initial, name)),
        asRecord(savedValue),
        asRecord(partnerValue),
        asRecord(draftValue),
      );
    } else if (node.kind === 'array' && node.array) {
      const { itemFields, blankRow, defaultRow } = node.array;
      if (Array.isArray(draftValue)) {
        merged[name] = draftValue.map((row: unknown) =>
          mergeDisplayValues(itemFields, blankRow(), {}, {}, asRecord(row)),
        );
      } else if (
        !Array.isArray(savedValue) &&
        Array.isArray(partnerValue) &&
        partnerValue.length > 0
      ) {
        merged[name] = partnerValue.map((row: unknown) =>
          mergeDisplayValues(itemFields, defaultRow(), {}, asRecord(row), {}),
        );
      }
    } else if (draftValue !== undefined) {
      merged[name] = draftValue;
    } else if (savedValue === undefined && partnerValue !== undefined) {
      merged[name] = partnerValue;
    }
  }
  return merged;
}

export function getInitialDisplayValues(
  form: Pick<SyncedForm, 'nodes' | 'initialValues'>,
  savedApiValues: Values,
  { partner = {}, draft = {} }: DisplaySources,
): Values {
  return mergeDisplayValues(
    form.nodes,
    form.initialValues(savedApiValues),
    savedApiValues,
    partner,
    draft,
  );
}

function mergeSchemaValues(
  saved: Values,
  partner: Values,
  draft: Values,
  nodes: FieldNode[] = [],
  rootValues: Values = {},
): Values {
  const names = new Set([
    ...Object.keys(saved),
    ...Object.keys(partner),
    ...Object.keys(draft),
  ]);
  return Object.fromEntries(
    [...names].map((name) => {
      const savedValue = ownValue(saved, name);
      const partnerValue = ownValue(partner, name);
      const draftValue = ownValue(draft, name);
      const displayValue =
        draftValue !== undefined
          ? draftValue
          : savedValue === undefined
            ? partnerValue
            : undefined;
      const value = displayValue === undefined ? savedValue : displayValue;
      const node = findValueNode(nodes, name);

      if (node?.kind === 'fieldset' || (!node && isRecord(value))) {
        return [
          name,
          mergeSchemaValues(
            asRecord(savedValue),
            asRecord(partnerValue),
            asRecord(draftValue),
            node?.children,
            rootValues,
          ),
        ];
      }
      if (node?.array) {
        const itemFields = node.array.itemFields;
        const rows = Array.isArray(draftValue)
          ? draftValue
          : !Array.isArray(savedValue) &&
              Array.isArray(partnerValue) &&
              partnerValue.length > 0
            ? partnerValue
            : undefined;
        return [
          name,
          rows?.map((row: unknown) =>
            mergeSchemaValues({}, {}, asRecord(row), itemFields, rootValues),
          ) ?? savedValue,
        ];
      }
      if (
        (typeof displayValue === 'number' ||
          typeof displayValue === 'string') &&
        node?.meta(rootValues).type === 'money'
      ) {
        return [name, convertToCents(displayValue)];
      }
      return [name, value];
    }),
  );
}

const MAX_SYNC_PASSES = 5;

export function syncInitialDisplayValues(
  engine: FormEngine,
  schema: Values | undefined,
  savedApiValues: Values,
  { partner = {}, draft = {} }: DisplaySources,
) {
  const hasPrefills =
    Object.keys(partner).length > 0 || Object.keys(draft).length > 0;
  let seed = hasPrefills
    ? mergeSchemaValues(savedApiValues, partner, draft)
    : savedApiValues;
  let form = engine.sync(schema, seed);
  if (form && hasPrefills) {
    for (let pass = 0; pass < MAX_SYNC_PASSES; pass++) {
      const nextSeed = mergeSchemaValues(
        savedApiValues,
        partner,
        draft,
        form.nodes,
        seed,
      );
      if (equal(seed, nextSeed)) {
        break;
      }
      seed = nextSeed;
      form = engine.sync(schema, seed);
      if (!form) {
        break;
      }
    }
  }
  if (!form) {
    return null;
  }
  return {
    ...form,
    values: getInitialDisplayValues(form, savedApiValues, { partner, draft }),
  };
}
