import equal from 'fast-deep-equal';
import { shouldForceLockedDefault } from './fieldHelpers';
import { toFieldNodes } from './fieldTree';
import type { FieldMeta, FieldNode } from './fieldTree';
import { convertLockedFileDefaults, normalizeFileSelections } from './files';
import { flatFieldsetKey } from './flatFieldsetPresentation';
import { getInitialValues, parseJSFToValidate } from './form';
import type { FileConverter } from './form';
import {
  buildHeadlessForm,
  parseValuesForValidation,
  withFieldsetObjects,
} from './headlessForm';
import type { HeadlessFormOptions } from './headlessForm';
import { createHeadlessFormController } from './headlessFormController';
import { getIn, setIn } from './path';
import type { Path } from './path';
import type { JSONSchemaFormResultWithFieldsets } from '../types';

type Values = Record<string, unknown>;
type Schema = Record<string, unknown>;
type JsfFields = Parameters<typeof getInitialValues>[0];
type FormErrors = Record<string, unknown>;

export type FormEngineOptions = HeadlessFormOptions & {
  convertFiles?: FileConverter;
  isDevMode?: boolean;
};

export type SyncedForm = {
  nodes: FieldNode[];
  initialValues: (defaults: Values) => Values;
  parse: (values: Values) => Promise<Values>;
};

export type FormValidation = {
  errors: FormErrors;
  isCurrent: boolean;
  parse: (values: Values) => Promise<Values>;
};

export type SettledFieldState = {
  visible: boolean;
  locked: boolean;
  meta: FieldMeta;
};

export type SettledForm = {
  values: Values;
  fields: Record<string, SettledFieldState>;
  flatFieldsets?: Record<string, SettledFieldState>;
  errors: FormErrors;
  forcedPaths: Path[];
  isCurrent: boolean;
  parse: (values: Values) => Promise<Values>;
};

type FieldStates = Required<Pick<SettledForm, 'fields' | 'flatFieldsets'>>;

export type FormEngine = {
  sync: (
    schema: Schema | undefined,
    initialValues?: Values,
  ) => SyncedForm | null;
  validate: (values: Values) => Promise<FormValidation | null>;
  settle: (values: Values) => Promise<SettledForm | null>;
};

type ForcedValue = {
  path: Path;
  value: unknown;
};

const pathKey = (path: Path) => path.join('.');

const passthroughFiles = async (files: unknown) => files;

const nodesFrom = (form: JSONSchemaFormResultWithFieldsets) =>
  toFieldNodes(
    () =>
      form.fields as unknown as ReturnType<Parameters<typeof toFieldNodes>[0]>,
    form.meta?.['x-jsf-fieldsets'],
  );

function countControls(
  nodes: FieldNode[],
  values: Values,
  prefix: Path = [],
): number {
  let count = 0;
  for (const node of nodes) {
    if (node.kind === 'fieldset-flat') {
      count += countControls(node.children, values, prefix);
      continue;
    }
    const path = [...prefix, node.name];
    if (node.kind === 'fieldset') {
      count += countControls(node.children, values, path);
    } else if (node.kind === 'array' && node.array) {
      const rows = getIn(values, path);
      if (Array.isArray(rows)) {
        for (let index = 0; index < rows.length; index++) {
          count += countControls(node.array.itemFields, values, [
            ...path,
            index,
          ]);
        }
      }
    } else if (node.kind === 'control') {
      count += 1;
    }
  }
  return count;
}

function collectForcedValues(
  nodes: FieldNode[],
  values: Values,
  prefix: Path = [],
  forced: ForcedValue[] = [],
): ForcedValue[] {
  for (const node of nodes) {
    if (node.isSkipped(values)) {
      continue;
    }
    if (node.kind === 'fieldset-flat') {
      collectForcedValues(node.children, values, prefix, forced);
      continue;
    }
    const path = [...prefix, node.name];
    if (node.kind === 'fieldset') {
      collectForcedValues(node.children, values, path, forced);
    } else if (node.kind === 'array' && node.array) {
      const rows = getIn(values, path);
      if (Array.isArray(rows)) {
        for (let index = 0; index < rows.length; index++) {
          collectForcedValues(
            node.array.itemFields,
            values,
            [...path, index],
            forced,
          );
        }
      }
    } else if (node.kind === 'control') {
      const lockedDefault = node.lockedDefault(values);
      if (shouldForceLockedDefault(getIn(values, path), lockedDefault)) {
        forced.push({ path, value: lockedDefault });
      }
    }
  }
  return forced;
}

function collectFieldStates(
  nodes: FieldNode[],
  values: Values,
  states: FieldStates,
  parentVisible = true,
  prefix: Path = [],
) {
  for (const node of nodes) {
    const path = [...prefix, node.name];
    const meta = node.meta(values);
    const visible =
      parentVisible && node.isVisible(values) && meta.type !== 'hidden';
    const isFlatFieldset = node.kind === 'fieldset-flat';
    const byPath = isFlatFieldset ? states.flatFieldsets : states.fields;
    byPath[pathKey(path)] = {
      visible,
      locked: meta.disabled,
      meta,
    };
    if (isFlatFieldset) {
      collectFieldStates(node.children, values, states, visible, prefix);
    } else if (node.kind === 'fieldset') {
      collectFieldStates(node.children, values, states, visible, path);
    } else if (node.kind === 'array' && node.array) {
      const rows = getIn(values, path);
      if (Array.isArray(rows)) {
        for (let index = 0; index < rows.length; index++) {
          collectFieldStates(node.array.itemFields, values, states, visible, [
            ...path,
            index,
          ]);
        }
      }
    }
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Symbol.iterator in value) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function cloneValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(cloneValue);
  }
  if (isPlainObject(value)) {
    const copy: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      copy[key] = cloneValue(entry);
    }
    return copy;
  }
  return value;
}

function cloneValues(values: Values): Values {
  return cloneValue(values) as Values;
}

export function createFormEngine(options?: FormEngineOptions): FormEngine {
  const { convertFiles, isDevMode = true, ...headlessOptions } = options ?? {};
  const controller = createHeadlessFormController({ convertFiles });
  const syncOptions: HeadlessFormOptions | undefined =
    Object.keys(headlessOptions).length > 0 ? headlessOptions : undefined;
  const fieldsForValues = (activeSchema: Schema, values: Values): JsfFields => {
    const candidateForm = buildHeadlessForm(
      activeSchema,
      'buildOnce',
      values,
      syncOptions,
    );
    candidateForm.handleValidation(
      withFieldsetObjects(values, candidateForm.fields),
    );
    return candidateForm.fields as unknown as JsfFields;
  };
  const validationValues = (activeSchema: Schema, values: Values) =>
    convertFiles
      ? normalizeFileSelections(values, fieldsForValues(activeSchema, values))
      : values;
  const parseWith = (fields: JsfFields) => async (values: Values) => {
    const parsed = await parseJSFToValidate(values, fields, {
      convertFiles: convertFiles ?? passthroughFiles,
    });
    return convertFiles
      ? convertLockedFileDefaults(parsed, fields, convertFiles)
      : parsed;
  };
  const parseForSnapshot =
    (activeSchema: Schema, snapshotValues: Values) =>
    async (values: Values) => {
      const seedForm = buildHeadlessForm(
        activeSchema,
        'buildOnce',
        snapshotValues,
        syncOptions,
      );
      const parsedSnapshot = await parseValuesForValidation(
        seedForm,
        'buildOnce',
        validationValues(activeSchema, snapshotValues),
        passthroughFiles,
      );
      const snapshotForm = equal(parsedSnapshot, snapshotValues)
        ? seedForm
        : buildHeadlessForm(
            activeSchema,
            'buildOnce',
            parsedSnapshot,
            syncOptions,
          );
      snapshotForm.handleValidation(
        withFieldsetObjects(parsedSnapshot, snapshotForm.fields),
      );
      return parseWith(snapshotForm.fields as unknown as JsfFields)(values);
    };
  let currentSchema: Schema | undefined;
  let currentForm: ReturnType<typeof controller.getForm> = null;
  let settleRun = 0;

  return {
    sync: (schema, initialValues) => {
      const form = controller.sync({
        schema,
        initialValues,
        options: syncOptions,
      });
      currentSchema = schema;
      if (form !== currentForm) {
        settleRun += 1;
        currentForm = form;
      }
      if (!form) {
        return null;
      }
      const fields = form.fields as unknown as JsfFields;
      const nodes = nodesFrom(form);
      return {
        nodes,
        initialValues: (defaults) => getInitialValues(fields, defaults),
        parse: parseWith(fields),
      };
    },
    validate: async (values) => {
      settleRun += 1;
      const form = controller.getForm();
      const activeSchema = currentSchema;
      if (!form || !activeSchema) {
        return null;
      }
      const snapshotValues = cloneValues(values);
      const outcome = await controller.validate(
        validationValues(activeSchema, snapshotValues),
      );
      if (!outcome) {
        return null;
      }
      const result = outcome.result as { formErrors?: FormErrors };
      return {
        errors: result.formErrors ?? {},
        isCurrent: outcome.isCurrent,
        parse: convertFiles
          ? parseForSnapshot(activeSchema, snapshotValues)
          : outcome.parse,
      };
    },
    settle: async (initialValues) => {
      const activeForm = controller.getForm();
      const activeSchema = currentSchema;
      if (!activeForm || !activeSchema) {
        return null;
      }
      const run = ++settleRun;
      let nodes: FieldNode[] = [];
      let maxPasses = 1;
      const initialSnapshot = cloneValues(initialValues);
      let currentValues = initialSnapshot;
      let isCurrent = true;
      const forcedByKey = new Map<string, Path>();

      const buildSettled = (
        errors: FormErrors,
        parse: (values: Values) => Promise<Values>,
      ): SettledForm => {
        const states: FieldStates = {
          fields: Object.create(null),
          flatFieldsets: Object.create(null),
        };
        collectFieldStates(nodes, currentValues, states);
        const { fields, flatFieldsets } = states;
        const legacyWrapperStates = Object.fromEntries(
          Object.entries(flatFieldsets).map(([path, state]) => [
            flatFieldsetKey(path),
            state,
          ]),
        );
        return {
          values: currentValues,
          fields: { ...legacyWrapperStates, ...fields },
          flatFieldsets,
          errors,
          forcedPaths: [...forcedByKey.values()].filter(
            (path) =>
              !equal(getIn(initialSnapshot, path), getIn(currentValues, path)),
          ),
          isCurrent,
          parse,
        };
      };

      const runIsolatedPass = async () => {
        const seedForm = buildHeadlessForm(
          activeSchema,
          'buildOnce',
          currentValues,
          syncOptions,
        );
        const parsedValues = await parseValuesForValidation(
          seedForm,
          'buildOnce',
          validationValues(activeSchema, currentValues),
          passthroughFiles,
        );
        const isolatedForm = equal(parsedValues, currentValues)
          ? seedForm
          : buildHeadlessForm(
              activeSchema,
              'buildOnce',
              parsedValues,
              syncOptions,
            );
        const result = isolatedForm.handleValidation(
          withFieldsetObjects(parsedValues, isolatedForm.fields),
        );
        const fields = isolatedForm.fields as unknown as JsfFields;
        nodes = nodesFrom(isolatedForm);
        return {
          errors: (result as { formErrors?: FormErrors }).formErrors ?? {},
          parse: parseWith(fields),
        };
      };

      for (let pass = 1; pass <= maxPasses; pass++) {
        let errors: FormErrors;
        let parse: (values: Values) => Promise<Values>;

        if (
          isCurrent &&
          run === settleRun &&
          activeForm === controller.getForm()
        ) {
          const snapshotValues = cloneValues(currentValues);
          const outcome = await controller.validate(
            validationValues(activeSchema, snapshotValues),
          );
          const isStillCurrent =
            Boolean(outcome?.isCurrent) &&
            run === settleRun &&
            activeForm === controller.getForm();
          if (outcome && isStillCurrent) {
            errors =
              (outcome.result as { formErrors?: FormErrors }).formErrors ?? {};
            parse = convertFiles
              ? parseForSnapshot(activeSchema, snapshotValues)
              : outcome.parse;
            nodes = nodesFrom(activeForm);
          } else {
            isCurrent = false;
            ({ errors, parse } = await runIsolatedPass());
          }
        } else {
          isCurrent = false;
          ({ errors, parse } = await runIsolatedPass());
        }

        const passBudget = countControls(nodes, currentValues) + 1;
        maxPasses = pass === 1 ? passBudget : Math.max(maxPasses, passBudget);

        const forced = collectForcedValues(nodes, currentValues);
        if (forced.length === 0) {
          return buildSettled(errors, parse);
        }

        if (pass >= maxPasses) {
          if (isDevMode && isCurrent) {
            console.warn(
              `Form did not settle after ${maxPasses} validation passes. Check for cyclic locked defaults.`,
            );
          }
          return buildSettled(errors, parse);
        }

        let nextValues = currentValues;
        for (const entry of forced) {
          nextValues = setIn(nextValues, entry.path, entry.value);
          forcedByKey.set(pathKey(entry.path), entry.path);
        }
        currentValues = nextValues;
      }

      return null;
    },
  };
}
