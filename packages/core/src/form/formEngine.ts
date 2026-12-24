import equal from 'fast-deep-equal';
import { shouldForceLockedDefault } from './fieldHelpers';
import { toFieldNodes } from './fieldTree';
import type { FieldMeta, FieldNode } from './fieldTree';
import { getInitialValues, parseJSFToValidate } from './form';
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
  errors: FormErrors;
  forcedPaths: Path[];
  isCurrent: boolean;
  parse: (values: Values) => Promise<Values>;
};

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

const parseWith = (fields: JsfFields) => (values: Values) =>
  parseJSFToValidate(values, fields, {
    convertFiles: passthroughFiles,
  });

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
  parentVisible = true,
  prefix: Path = [],
  states: Record<string, SettledFieldState> = {},
): Record<string, SettledFieldState> {
  for (const node of nodes) {
    const path = [...prefix, node.name];
    const meta = node.meta(values);
    const visible =
      parentVisible && node.isVisible(values) && meta.type !== 'hidden';
    const stateKey =
      node.kind === 'fieldset-flat'
        ? `fieldset-flat:${pathKey(path)}`
        : pathKey(path);
    states[stateKey] = {
      visible,
      locked: meta.disabled,
      meta,
    };
    if (node.kind === 'fieldset-flat') {
      collectFieldStates(node.children, values, visible, prefix, states);
    } else if (node.kind === 'fieldset') {
      collectFieldStates(node.children, values, visible, path, states);
    } else if (node.kind === 'array' && node.array) {
      const rows = getIn(values, path);
      if (Array.isArray(rows)) {
        for (let index = 0; index < rows.length; index++) {
          collectFieldStates(
            node.array.itemFields,
            values,
            visible,
            [...path, index],
            states,
          );
        }
      }
    }
  }
  return states;
}

export function createFormEngine(options?: FormEngineOptions): FormEngine {
  const controller = createHeadlessFormController();
  const { isDevMode = true, ...headlessOptions } = options ?? {};
  const syncOptions: HeadlessFormOptions | undefined =
    Object.keys(headlessOptions).length > 0 ? headlessOptions : undefined;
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
      const outcome = await controller.validate(values);
      if (!outcome) {
        return null;
      }
      const result = outcome.result as { formErrors?: FormErrors };
      return {
        errors: result.formErrors ?? {},
        isCurrent: outcome.isCurrent,
        parse: outcome.parse,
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
      let currentValues = initialValues;
      let isCurrent = true;
      const forcedByKey = new Map<string, Path>();

      const buildSettled = (
        errors: FormErrors,
        parse: (values: Values) => Promise<Values>,
      ): SettledForm => ({
        values: currentValues,
        fields: collectFieldStates(nodes, currentValues),
        errors,
        forcedPaths: [...forcedByKey.values()].filter(
          (path) =>
            !equal(getIn(initialValues, path), getIn(currentValues, path)),
        ),
        isCurrent,
        parse,
      });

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
          currentValues,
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
          const outcome = await controller.validate(currentValues);
          const isStillCurrent =
            Boolean(outcome?.isCurrent) &&
            run === settleRun &&
            activeForm === controller.getForm();
          if (outcome && isStillCurrent) {
            errors =
              (outcome.result as { formErrors?: FormErrors }).formErrors ?? {};
            parse = outcome.parse;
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
