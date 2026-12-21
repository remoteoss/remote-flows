import { computed, effect, Signal, signal, untracked } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
} from '@angular/forms';
import {
  createFormEngine,
  getIn,
  shouldForceLockedDefault,
  type FieldNode,
  type HeadlessFormOptions,
  type NormalizedFieldError,
  type Path,
} from '@remoteoss/remote-flows-core';
import { ENGINE_ERROR } from './control-state';
import { ArrayView, FieldView } from './field-contract';
import { createServerErrors, setControlError } from './server-errors';

type Values = Record<string, unknown>;
type Schema = Record<string, unknown>;

const MAX_VALIDATION_PASSES = 5;

type CreateFormStoreArgs = {
  schema: Signal<Schema | undefined>;
  key?: Signal<unknown>;
  /** A function must be pure: it reads the step's values, does not read this store and does not write signals. */
  defaultValues?: Values | (() => Values);
  draftValues?: () => Values;
  options?: HeadlessFormOptions;
};

const isPlainObject = (value: unknown): value is Values =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const hasOwn = (values: Values, key: string) =>
  Object.prototype.hasOwnProperty.call(values, key);

const asObject = (value: unknown): Values =>
  isPlainObject(value) ? value : {};

const asArray = (value: unknown): Values[] =>
  Array.isArray(value) ? (value as Values[]) : [];

function mergeDraftValues(
  nodes: FieldNode[],
  initial: Values,
  draft: Values,
): Values {
  const merged: Values = { ...initial };
  for (const node of nodes) {
    if (node.kind === 'statement' || !hasOwn(draft, node.name)) {
      continue;
    }
    const draftValue = draft[node.name];
    if (node.kind === 'fieldset') {
      if (isPlainObject(draftValue)) {
        merged[node.name] = mergeDraftValues(
          node.children,
          asObject(initial[node.name]),
          draftValue,
        );
      }
    } else if (node.kind === 'array' && node.array) {
      if (Array.isArray(draftValue)) {
        const { itemFields, blankRow } = node.array;
        merged[node.name] = draftValue.map((row: unknown) =>
          mergeDraftValues(itemFields, blankRow(), asObject(row)),
        );
      }
    } else if (draftValue !== undefined) {
      merged[node.name] = draftValue;
    }
  }
  return merged;
}

function buildGroup(nodes: FieldNode[], values: Values): FormGroup {
  const controls: Record<string, AbstractControl> = {};
  for (const node of nodes) {
    if (node.kind === 'statement') {
      continue;
    }
    if (node.kind === 'fieldset') {
      controls[node.name] = buildGroup(
        node.children,
        asObject(values[node.name]),
      );
    } else if (node.kind === 'array' && node.array) {
      const { itemFields } = node.array;
      controls[node.name] = new FormArray(
        asArray(values[node.name]).map((row) => buildGroup(itemFields, row)),
      );
    } else {
      controls[node.name] = new FormControl<unknown>(values[node.name] ?? '');
    }
  }
  return new FormGroup(controls);
}

function fieldControls(
  views: FieldView[],
  controls = new Set<AbstractControl>(),
) {
  for (const view of views) {
    if (
      view.control &&
      !(view.control instanceof FormGroup) &&
      view.meta.type !== 'forced-value'
    ) {
      controls.add(view.control);
    }
    fieldControls(view.children, controls);
    view.array?.rows.forEach((row) => fieldControls(row.fields, controls));
  }
  return controls;
}

function pathOf(control: AbstractControl): Path {
  const path: (string | number)[] = [];
  let current: AbstractControl = control;
  while (current.parent) {
    const parent: FormGroup | FormArray = current.parent;
    if (parent instanceof FormArray) {
      path.unshift(parent.controls.indexOf(current));
    } else {
      const name = Object.keys(parent.controls).find(
        (key) => parent.controls[key] === current,
      );
      path.unshift(name ?? '');
    }
    current = parent;
  }
  return path;
}

function forEachControl(
  nodes: FieldNode[],
  group: FormGroup,
  visit: (node: FieldNode, control: AbstractControl) => void,
) {
  for (const node of nodes) {
    const control = group.controls[node.name];
    if (!control) {
      continue;
    }
    if (node.kind === 'fieldset' && control instanceof FormGroup) {
      forEachControl(node.children, control, visit);
    } else if (node.kind === 'array' && node.array) {
      const { itemFields } = node.array;
      for (const row of (control as FormArray).controls) {
        forEachControl(itemFields, row as FormGroup, visit);
      }
    } else if (node.kind === 'control') {
      visit(node, control);
    }
  }
}

function forceLockedDefaults(
  nodes: FieldNode[],
  group: FormGroup,
  values: Values,
  clearServerError: (control: AbstractControl) => void,
): boolean {
  let forcedValues = false;
  forEachControl(nodes, group, (node, control) => {
    const lockedDefault = node.lockedDefault(values);
    if (shouldForceLockedDefault(control.value, lockedDefault)) {
      clearServerError(control);
      control.setValue(lockedDefault, { emitEvent: false });
      forcedValues = true;
    }
  });
  return forcedValues;
}

function syncDisabled(
  nodes: FieldNode[],
  group: FormGroup,
  values: Values,
  clearServerError: (control: AbstractControl) => void,
) {
  forEachControl(nodes, group, (node, control) => {
    const locked = node.meta(values).disabled;
    if (locked !== control.enabled) {
      return;
    }
    clearServerError(control);
    if (locked) {
      control.disable({ emitEvent: false });
    } else {
      control.enable({ emitEvent: false });
    }
  });
}

function applyErrors(control: AbstractControl, errors: Values) {
  const message = getIn(errors, pathOf(control));
  if (control.parent) {
    setControlError(
      control,
      ENGINE_ERROR,
      typeof message === 'string' ? message : null,
    );
  }
  if (control instanceof FormGroup) {
    Object.values(control.controls).forEach((child) =>
      applyErrors(child, errors),
    );
  } else if (control instanceof FormArray) {
    control.controls.forEach((child) => applyErrors(child, errors));
  }
}

export function createFormStore({
  schema,
  key,
  defaultValues = {},
  draftValues,
  options,
}: CreateFormStoreArgs) {
  const engine = createFormEngine(options);

  // Bumped after each validation (which follows every value change) and after a row is added or removed.
  // fields() reads the raw form values, which are not a signal, so this is what makes it recompute.
  const revision = signal(0);
  let lastKey: unknown;
  let hasKey = false;

  const form = computed(() => {
    const current = schema();
    const currentKey = key?.();
    const keyChanged = hasKey && !Object.is(currentKey, lastKey);
    lastKey = currentKey;
    hasKey = true;
    if (keyChanged) {
      engine.sync(undefined);
    }
    const startingValues = current
      ? untracked(() =>
          typeof defaultValues === 'function' ? defaultValues() : defaultValues,
        )
      : {};
    const synced = engine.sync(current, startingValues);
    if (!synced) {
      return null;
    }
    const initial = synced.initialValues(startingValues);
    const values = draftValues
      ? mergeDraftValues(
          synced.nodes,
          initial,
          untracked(() => draftValues()),
        )
      : initial;
    const group = buildGroup(synced.nodes, values);
    return {
      nodes: synced.nodes,
      group,
      parse: synced.parse,
      serverErrors: createServerErrors(group, () => fieldControls(fields())),
    };
  });

  function toViews(
    nodes: FieldNode[],
    group: FormGroup,
    base: string,
    values: Values,
  ): FieldView[] {
    return nodes.flatMap((node): FieldView[] => {
      const meta = node.meta(values);
      // Hidden fields keep their control and value but never reach a partner's components, as in React.
      if (!node.isVisible(values) || meta.type === 'hidden') {
        return [];
      }
      const key = base ? `${base}.${node.name}` : node.name;
      const control = group.controls[node.name] ?? null;

      if (node.kind === 'fieldset' && control instanceof FormGroup) {
        return [
          {
            key,
            meta,
            control,
            children: toViews(node.children, control, key, values),
            array: null,
          },
        ];
      }

      if (node.kind === 'array' && node.array && control instanceof FormArray) {
        const config = node.array;
        const rows = control.controls as FormGroup[];
        const array: ArrayView = {
          addFieldText: config.addFieldText,
          canAdd:
            config.maxItems === undefined || rows.length < config.maxItems,
          add: () => {
            control.push(buildGroup(config.itemFields, config.blankRow()));
            revision.update((count) => count + 1);
          },
          rows: rows.map((row, index) => ({
            id: row,
            canRemove: rows.length > config.minItems,
            remove: () => {
              control.removeAt(control.controls.indexOf(row));
              revision.update((count) => count + 1);
            },
            fields: toViews(config.itemFields, row, `${key}.${index}`, values),
          })),
        };
        return [{ key, meta, control, children: [], array }];
      }

      return [{ key, meta, control, children: [], array: null }];
    });
  }

  const fields: Signal<FieldView[]> = computed(() => {
    revision();
    const current = form();
    return current
      ? toViews(current.nodes, current.group, '', current.group.getRawValue())
      : [];
  });

  async function validateValues(
    current: NonNullable<ReturnType<typeof form>>,
    submittedValues: Values,
  ) {
    let rawValues = submittedValues;
    for (let pass = 1; ; pass++) {
      const validation = await engine.validate(rawValues);
      if (!validation?.isCurrent || current !== form()) {
        return { validation, rawValues };
      }
      const forcedValues =
        pass <= MAX_VALIDATION_PASSES &&
        forceLockedDefaults(
          current.nodes,
          current.group,
          rawValues,
          current.serverErrors.clearControl,
        );
      if (!forcedValues) {
        syncDisabled(
          current.nodes,
          current.group,
          rawValues,
          current.serverErrors.clearControl,
        );
        applyErrors(current.group, validation.errors);
        revision.update((count) => count + 1);
        return { validation, rawValues };
      }
      rawValues = current.group.getRawValue();
    }
  }

  async function validate() {
    const current = form();
    if (!current) {
      return {};
    }
    const { validation } = await validateValues(
      current,
      current.group.getRawValue(),
    );
    return validation?.isCurrent ? validation.errors : null;
  }

  effect((onCleanup) => {
    const current = form();
    if (!current) {
      return;
    }
    const subscription = current.group.valueChanges.subscribe(() => {
      void validate();
    });
    onCleanup(() => {
      subscription.unsubscribe();
      current.serverErrors.clear();
    });
    untracked(() => void validate());
  });

  async function submit(): Promise<{ hasErrors: boolean; values: Values }> {
    const current = form();
    if (!current) {
      return { hasErrors: false, values: {} };
    }
    current.group.markAllAsTouched();
    const { validation, rawValues } = await validateValues(
      current,
      current.group.getRawValue(),
    );
    const hasErrors = Object.keys(validation?.errors ?? {}).length > 0;
    const parse = validation?.parse ?? current.parse;
    return {
      hasErrors,
      values: hasErrors ? {} : await parse(rawValues),
    };
  }

  async function parse() {
    const current = form();
    return current ? current.parse(current.group.getRawValue()) : {};
  }

  function rawValues(): Values {
    return form()?.group.getRawValue() ?? {};
  }

  function isShownOnField(fieldError: NormalizedFieldError) {
    return form()?.serverErrors.isShownOnField(fieldError) ?? false;
  }

  function showServerErrors(fieldErrors: readonly NormalizedFieldError[]) {
    form()?.serverErrors.apply(fieldErrors);
  }

  function clearServerErrors() {
    form()?.serverErrors.clear();
  }

  return {
    fields,
    validate,
    submit,
    parse,
    rawValues,
    isShownOnField,
    showServerErrors,
    clearServerErrors,
  };
}
