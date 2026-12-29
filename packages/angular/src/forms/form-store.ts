import {
  computed,
  DestroyRef,
  effect,
  ErrorHandler,
  inject,
  isDevMode,
  Signal,
  signal,
  untracked,
  type WritableSignal,
} from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
} from '@angular/forms';
import {
  blankRowControlValues,
  createFileConverter,
  createFormEngine,
  flatFieldsetKey,
  getIn,
  initialFormControlValues,
  initialPickerControlValue,
  snapshotFormValue,
  syncInitialDisplayValues,
  toFormEngineValues,
  type FieldNode,
  type FieldMeta as CoreFieldMeta,
  type HeadlessFormOptions,
  type NormalizedFieldError,
  type Path,
  type SettledFieldState,
  type SettledForm,
} from '@remoteoss/remote-flows-core';
import {
  ENGINE_ERROR,
  publishControlSnapshot,
  SERVER_ERROR,
} from './control-state';
import {
  ArrayView,
  createRowId,
  FieldComponents,
  FieldMeta,
  FieldView,
  RowId,
} from './field-contract';
import { resolveFieldComponent } from './field-outlet';
import { createServerErrors, setControlError } from './server-errors';

type Values = Record<string, unknown>;
type Schema = Record<string, unknown>;
type IsShownOnField = (fieldError: NormalizedFieldError) => boolean;
type ShowServerErrors = (
  fieldErrors: readonly NormalizedFieldError[],
) => IsShownOnField | undefined;
const EMPTY_FIELDS: readonly FieldView[] = [];

const convertFiles = createFileConverter(
  (value): value is File =>
    typeof File !== 'undefined' && value instanceof File,
  (file) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') {
          reject(new Error('Could not read selected file.'));
          return;
        }
        resolve(reader.result);
      };
      reader.onerror = () =>
        reject(reader.error ?? new Error('Could not read selected file.'));
      reader.onabort = () =>
        reject(new Error('Reading selected file was cancelled.'));
      reader.readAsDataURL(file);
    }),
);

type CreateFormStoreArgs = {
  schema: Signal<Schema | undefined>;
  key?: Signal<unknown>;
  fieldComponents?: FieldComponents;
  /** A function must be pure: it reads the step's values, does not read this store and does not write signals. */
  defaultValues?: Values | (() => Values);
  partnerValues?: () => Values;
  draftValues?: () => Values;
  onValuesChange?: (values: Values) => void;
  options?: HeadlessFormOptions;
};

const isPlainObject = (value: unknown): value is Values =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const asObject = (value: unknown): Values =>
  isPlainObject(value) ? value : {};

const asArray = (value: unknown): Values[] =>
  Array.isArray(value) ? value.map(asObject) : [];

const ownValue = (values: Values, name: string) =>
  Object.prototype.hasOwnProperty.call(values, name) ? values[name] : undefined;

function suppliedValues(
  nodes: readonly FieldNode[],
  saved: Values,
  partner: Values,
  draft: Values,
): Values {
  const result: Values = {};
  for (const node of nodes) {
    if (node.kind === 'statement') {
      continue;
    }
    if (node.kind === 'fieldset-flat') {
      Object.assign(
        result,
        suppliedValues(node.children, saved, partner, draft),
      );
      continue;
    }
    const name = node.name;
    const savedValue = ownValue(saved, name);
    const partnerValue = ownValue(partner, name);
    const draftValue = ownValue(draft, name);
    if (node.kind === 'fieldset') {
      result[name] = suppliedValues(
        node.children,
        asObject(savedValue),
        asObject(partnerValue),
        asObject(draftValue),
      );
    } else if (node.kind === 'array' && node.array) {
      if (Array.isArray(draftValue)) {
        result[name] = draftValue;
      } else if (
        !Array.isArray(savedValue) &&
        Array.isArray(partnerValue) &&
        partnerValue.length > 0
      ) {
        result[name] = partnerValue;
      } else if (Array.isArray(savedValue)) {
        result[name] = savedValue;
      }
    } else if (draftValue !== undefined) {
      result[name] = draftValue;
    } else if (savedValue !== undefined) {
      result[name] = savedValue;
    } else if (partnerValue !== undefined) {
      result[name] = partnerValue;
    }
  }
  return result;
}

function addControls(
  nodes: FieldNode[],
  values: Values,
  controls: Record<string, AbstractControl>,
) {
  for (const node of nodes) {
    if (node.kind === 'statement') {
      continue;
    }
    if (node.kind === 'fieldset-flat') {
      addControls(node.children, values, controls);
    } else if (node.kind === 'fieldset') {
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
      const value = values[node.name];
      const selected = initialPickerControlValue(node.meta(values), value);
      controls[node.name] = selected
        ? new FormControl<unknown>(selected, { nonNullable: true })
        : new FormControl<unknown>(value ?? '');
    }
  }
}

function buildGroup(nodes: FieldNode[], values: Values): FormGroup {
  const controls: Record<string, AbstractControl> = {};
  addControls(nodes, values, controls);
  return new FormGroup(controls);
}

function collectFieldControls(
  views: readonly FieldView[],
  controls: Set<AbstractControl>,
  shouldVisit: (view: FieldView) => boolean,
  shouldAdd: (view: FieldView) => boolean,
) {
  for (const view of views) {
    if (!shouldVisit(view)) {
      continue;
    }
    if (
      shouldAdd(view) &&
      view.control &&
      !(view.control instanceof FormGroup) &&
      view.meta.type !== 'forced-value'
    ) {
      controls.add(view.control);
    }
    if (view.kind === 'fieldset' || view.kind === 'flat-fieldset') {
      collectFieldControls(view.children, controls, shouldVisit, shouldAdd);
    } else if (view.kind === 'array') {
      view.array.rows.forEach((row) =>
        collectFieldControls(row.fields, controls, shouldVisit, shouldAdd),
      );
    }
  }
  return controls;
}

function fieldControls(views: readonly FieldView[]) {
  return collectFieldControls(
    views,
    new Set(),
    () => true,
    () => true,
  );
}

function renderedFieldControls(
  views: readonly FieldView[],
  components?: FieldComponents,
) {
  const hasComponent = (view: FieldView) =>
    components ? Boolean(resolveFieldComponent(components, view)) : true;
  return collectFieldControls(
    views,
    new Set(),
    (view) => hasComponent(view) || view.kind === 'flat-fieldset',
    hasComponent,
  );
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

function controlAt(group: FormGroup, path: Path): AbstractControl | null {
  let current: AbstractControl | undefined = group;
  for (const segment of path) {
    if (typeof segment === 'number') {
      current = current instanceof FormArray ? current.at(segment) : undefined;
    } else {
      current =
        current instanceof FormGroup ? current.controls[segment] : undefined;
    }
    if (!current) {
      return null;
    }
  }
  return current;
}

function preservingAncestorServerErrors(
  control: AbstractControl,
  clearServerError: (control: AbstractControl) => void,
  action: () => void,
) {
  const saved: Array<[AbstractControl, string]> = [];
  let parent = control.parent;
  while (parent) {
    const serverError = parent.errors?.[SERVER_ERROR];
    if (typeof serverError === 'string') {
      saved.push([parent, serverError]);
    }
    parent = parent.parent;
  }
  action();
  for (const [ancestor, message] of saved) {
    if (ancestor.enabled) {
      setControlError(ancestor, SERVER_ERROR, message);
    } else {
      clearServerError(ancestor);
    }
  }
}

function updateAncestorsSilently(
  control: AbstractControl,
  clearServerError: (control: AbstractControl) => void,
) {
  preservingAncestorServerErrors(control, clearServerError, () => {
    let parent = control.parent;
    while (parent) {
      parent.updateValueAndValidity({ onlySelf: true, emitEvent: false });
      parent = parent.parent;
    }
  });
}

function applyForcedValues(
  group: FormGroup,
  settled: SettledForm,
  clearServerError: (control: AbstractControl) => void,
) {
  for (const path of settled.forcedPaths) {
    const control = controlAt(group, path);
    if (!control) {
      continue;
    }
    const value = getIn(settled.values, path);
    const meta = settled.fields[path.join('.')]?.meta;
    const selected = meta && initialPickerControlValue(meta, value);
    clearServerError(control);
    control.setValue(selected ?? value, { onlySelf: true });
    updateAncestorsSilently(control, clearServerError);
  }
}

function syncControlDisabled(
  control: AbstractControl,
  locked: boolean,
  clearServerError: (control: AbstractControl) => void,
) {
  if (locked !== control.enabled) {
    return;
  }
  clearServerError(control);
  preservingAncestorServerErrors(control, clearServerError, () => {
    if (locked) {
      control.disable({ emitEvent: false });
    } else {
      control.enable({ emitEvent: false });
    }
  });
}

function collectDirtyArrays(control: AbstractControl, arrays: FormArray[]) {
  if (control instanceof FormArray) {
    if (control.dirty) {
      arrays.push(control);
    }
    for (const row of control.controls) {
      collectDirtyArrays(row, arrays);
    }
  } else if (control instanceof FormGroup) {
    for (const child of Object.values(control.controls)) {
      collectDirtyArrays(child, arrays);
    }
  }
}

function syncDisabled(
  nodes: FieldNode[],
  group: FormGroup,
  settledFields: Record<string, SettledFieldState>,
  clearServerError: (control: AbstractControl) => void,
  base = '',
  arrayLocked?: boolean,
) {
  if (arrayLocked !== undefined && Object.keys(group.controls).length === 0) {
    syncControlDisabled(group, arrayLocked, clearServerError);
  }
  for (const node of nodes) {
    if (node.kind === 'fieldset-flat') {
      syncDisabled(
        node.children,
        group,
        settledFields,
        clearServerError,
        base,
        arrayLocked,
      );
      continue;
    }
    const key = base ? `${base}.${node.name}` : node.name;
    const control = group.controls[node.name];
    if (!control) {
      continue;
    }
    const locked = arrayLocked || (settledFields[key]?.locked ?? false);
    if (node.kind === 'fieldset' && control instanceof FormGroup) {
      syncDisabled(
        node.children,
        control,
        settledFields,
        clearServerError,
        key,
        arrayLocked,
      );
    } else if (
      node.kind === 'array' &&
      node.array &&
      control instanceof FormArray
    ) {
      const { itemFields } = node.array;
      if (control.length === 0) {
        syncControlDisabled(control, locked, clearServerError);
      }
      for (const [index, row] of control.controls.entries()) {
        if (row instanceof FormGroup) {
          syncDisabled(
            itemFields,
            row,
            settledFields,
            clearServerError,
            `${key}.${index}`,
            locked,
          );
        }
      }
    } else if (node.kind === 'control') {
      syncControlDisabled(control, locked, clearServerError);
    }
  }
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

function toFieldMeta(meta: CoreFieldMeta): FieldMeta {
  const { currency, ...extensions } = meta.additionalProps;
  return {
    ...meta,
    additionalProps:
      typeof currency === 'string' ? { ...extensions, currency } : extensions,
  };
}

function isGroupArray(
  control: AbstractControl | null,
): control is FormArray<FormGroup> {
  return (
    control instanceof FormArray &&
    control.controls.every((row: unknown) => row instanceof FormGroup)
  );
}

type FormSession = {
  schema: Schema;
  matchesSchema: (candidate: unknown) => boolean;
  key: unknown;
  engine: ReturnType<typeof createFormEngine>;
  nodes: FieldNode[];
  group: FormGroup;
  parse: (values: Values) => Promise<Values>;
  settledFields: Pick<SettledForm, 'fields' | 'flatFieldsets'> | null;
  revision: WritableSignal<number>;
  fields: Signal<readonly FieldView[]>;
  serverErrors: ReturnType<typeof createServerErrors>;
  generation: number;
  dispose: () => void;
};

export function createFormStore({
  schema,
  key,
  fieldComponents,
  defaultValues = {},
  partnerValues,
  draftValues,
  onValuesChange,
  options,
}: CreateFormStoreArgs) {
  const destroyRef = inject(DestroyRef);
  const destroyed = signal(false);
  const errorHandler = inject(ErrorHandler);
  const rowIds = new WeakMap<FormGroup, RowId>();
  let session: FormSession | null = null;

  function rowId(row: FormGroup): RowId {
    const id = rowIds.get(row) ?? createRowId();
    rowIds.set(row, id);
    return id;
  }

  function isActive(current: FormSession) {
    return (
      !destroyRef.destroyed &&
      session === current &&
      untracked(() => {
        const latestSchema = schema();
        return (
          Object.is(current.key, key?.()) &&
          (current.schema === latestSchema ||
            current.matchesSchema(latestSchema))
        );
      })
    );
  }

  function createSession(
    current: Schema,
    currentKey: unknown,
  ): FormSession | null {
    const engine = createFormEngine({
      ...options,
      convertFiles,
      isDevMode: isDevMode(),
    });
    const startingValues =
      typeof defaultValues === 'function' ? defaultValues() : defaultValues;
    const partner = partnerValues?.() ?? {};
    const draft = draftValues?.() ?? {};
    const synced = syncInitialDisplayValues(engine, current, startingValues, {
      partner,
      draft,
    });
    if (!synced) {
      return null;
    }
    const group = buildGroup(
      synced.nodes,
      initialFormControlValues(
        synced.nodes,
        synced.values,
        suppliedValues(synced.nodes, startingValues, partner, draft),
      ),
    );
    const revision = signal(0);
    const views = computed(() => {
      revision();
      return toViews(built.nodes, group, '', group.getRawValue(), built);
    });
    const serverErrors = createServerErrors(
      group,
      () => renderedFieldControls(views(), fieldComponents),
      () => fieldControls(views()),
    );
    const built: FormSession = {
      schema: current,
      matchesSchema: snapshotFormValue(current),
      key: currentKey,
      engine,
      nodes: synced.nodes,
      group,
      parse: synced.parse,
      settledFields: null,
      revision,
      fields: views,
      serverErrors,
      generation: 0,
      dispose: () => {
        subscription.unsubscribe();
        serverErrors.clear();
      },
    };
    const subscription = group.valueChanges.subscribe(() => {
      untracked(() => {
        if (!isActive(built)) {
          return;
        }
        onValuesChange?.(group.getRawValue());
        if (isActive(built)) {
          validateInBackground(built);
        }
      });
    });
    return built;
  }

  function getSession() {
    if (destroyRef.destroyed) {
      return null;
    }
    const current = schema();
    const currentKey = key?.();
    return untracked(() => {
      const previous = session;
      const sameKey = previous !== null && Object.is(previous.key, currentKey);
      if (sameKey && previous.schema === current) {
        return previous;
      }
      if (sameKey && current && previous.matchesSchema(current)) {
        previous.schema = current;
        return previous;
      }
      session = current ? createSession(current, currentKey) : null;
      previous?.dispose();
      return session;
    });
  }

  destroyRef.onDestroy(() => {
    destroyed.set(true);
    const previous = session;
    session = null;
    previous?.dispose();
  });

  function toViews(
    nodes: FieldNode[],
    group: FormGroup,
    base: string,
    values: Values,
    current: FormSession,
    isParentArrayLocked?: () => boolean,
  ): FieldView[] {
    const arrayLocked = isParentArrayLocked?.() ?? false;
    return nodes.flatMap((node): FieldView[] => {
      const key = base ? `${base}.${node.name}` : node.name;
      const viewKey =
        node.kind === 'fieldset-flat' ? flatFieldsetKey(key) : key;
      const settled =
        node.kind === 'fieldset-flat'
          ? current.settledFields?.flatFieldsets?.[key]
          : current.settledFields?.fields[key];
      const ownMeta = toFieldMeta(settled?.meta ?? node.meta(values));
      const meta = arrayLocked ? { ...ownMeta, disabled: true } : ownMeta;
      const visible = settled ? settled.visible : node.isVisible(values);
      // Hidden fields keep their control and value but never reach a partner's components, as in React.
      if (!visible || meta.type === 'hidden') {
        return [];
      }

      if (node.kind === 'fieldset-flat') {
        return [
          {
            kind: 'flat-fieldset',
            key: viewKey,
            path: null,
            meta,
            control: null,
            children: toViews(
              node.children,
              group,
              base,
              values,
              current,
              isParentArrayLocked,
            ),
          },
        ];
      }

      const control = group.controls[node.name] ?? null;

      if (node.kind === 'fieldset' && control instanceof FormGroup) {
        return [
          {
            kind: 'fieldset',
            key,
            path: key,
            meta,
            control,
            children: toViews(
              node.children,
              control,
              key,
              values,
              current,
              isParentArrayLocked,
            ),
          },
        ];
      }

      if (node.kind === 'array' && node.array && isGroupArray(control)) {
        const config = node.array;
        const rows = control.controls;
        const isLocked = () =>
          (isParentArrayLocked?.() ?? false) ||
          (current.settledFields?.fields[pathOf(control).join('.')]?.locked ??
            node.meta(current.group.getRawValue()).disabled);
        const canAdd = (locked: boolean) =>
          !locked &&
          (config.maxItems === undefined || control.length < config.maxItems);
        const canRemove = (locked: boolean) =>
          !locked && control.length > config.minItems;
        const array: ArrayView = {
          addFieldText: config.addFieldText,
          canAdd: canAdd(meta.disabled),
          add: () => {
            if (!isActive(current) || !canAdd(isLocked())) {
              return;
            }
            current.settledFields = null;
            const row = buildGroup(
              config.itemFields,
              blankRowControlValues(config),
            );
            control.push(row);
            control.markAsDirty();
            current.revision.update((count) => count + 1);
          },
          rows: rows.map((row, index) => ({
            id: rowId(row),
            canRemove: canRemove(meta.disabled),
            remove: () => {
              const index = control.controls.indexOf(row);
              if (index < 0 || !isActive(current) || !canRemove(isLocked())) {
                return;
              }
              current.settledFields = null;
              control.removeAt(index);
              control.markAsDirty();
              current.revision.update((count) => count + 1);
            },
            fields: toViews(
              config.itemFields,
              row,
              `${key}.${index}`,
              values,
              current,
              isLocked,
            ),
          })),
        };
        return [{ kind: 'array', key, path: key, meta, control, array }];
      }

      if (node.kind === 'statement') {
        return [{ kind: 'statement', key, path: null, meta, control: null }];
      }
      return control instanceof FormControl
        ? [{ kind: 'leaf', key, path: key, meta, control }]
        : [];
    });
  }

  const fields = computed(() =>
    destroyed() ? EMPTY_FIELDS : (getSession()?.fields() ?? EMPTY_FIELDS),
  );

  async function settleValues(
    current: FormSession,
    generation: number,
    submittedValues: Values,
  ) {
    const settled = await current.engine.settle(
      toFormEngineValues(current.nodes, submittedValues),
    );
    if (
      !settled?.isCurrent ||
      !isActive(current) ||
      current.generation !== generation
    ) {
      return settled;
    }
    const dirtyArrays: FormArray[] = [];
    collectDirtyArrays(current.group, dirtyArrays);
    syncDisabled(
      current.nodes,
      current.group,
      settled.fields,
      current.serverErrors.clearControl,
    );
    for (const array of dirtyArrays) {
      array.markAsDirty({ emitEvent: false });
    }
    applyForcedValues(
      current.group,
      settled,
      current.serverErrors.clearControl,
    );
    applyErrors(current.group, settled.errors);
    current.settledFields = {
      fields: settled.fields,
      flatFieldsets: settled.flatFieldsets,
    };
    current.revision.update((count) => count + 1);
    publishControlSnapshot(current.group);
    return settled;
  }

  async function validateSession(current: FormSession, generation: number) {
    const isLatest = () =>
      isActive(current) && current.generation === generation;
    try {
      const settled = await settleValues(
        current,
        generation,
        current.group.getRawValue(),
      );
      return settled?.isCurrent && isLatest() ? settled.errors : null;
    } catch (error) {
      if (isLatest()) {
        throw error;
      }
      return null;
    }
  }

  function validateInBackground(current: FormSession) {
    const generation = ++current.generation;
    void validateSession(current, generation).catch((error: unknown) => {
      if (isActive(current) && current.generation === generation) {
        errorHandler.handleError(error);
      }
    });
  }

  async function validate() {
    if (destroyRef.destroyed) {
      return null;
    }
    const current = getSession();
    return current ? validateSession(current, ++current.generation) : {};
  }

  effect(() => {
    const current = getSession();
    if (current && current.generation === 0) {
      untracked(() => validateInBackground(current));
    }
  });

  async function submit({ trackServerErrors = false } = {}): Promise<{
    hasErrors: boolean;
    values: Values;
    showServerErrors?: ShowServerErrors;
  }> {
    const invalid = { hasErrors: true, values: {} };
    if (destroyRef.destroyed) {
      return invalid;
    }
    const current = getSession();
    if (!current) {
      return { hasErrors: false, values: {} };
    }
    current.group.markAllAsTouched();
    const captureTargets = trackServerErrors
      ? current.serverErrors.captureTargets()
      : undefined;
    try {
      const settled = await settleValues(
        current,
        ++current.generation,
        current.group.getRawValue(),
      );
      if (
        !settled ||
        destroyRef.destroyed ||
        Object.keys(settled.errors).length > 0
      ) {
        return invalid;
      }
      const apply = captureTargets?.(settled);
      const showServerErrors: ShowServerErrors | undefined =
        apply &&
        ((fieldErrors) => {
          if (current !== getSession()) {
            return;
          }
          const isShown = apply(fieldErrors, () =>
            toFormEngineValues(current.nodes, current.group.getRawValue()),
          );
          return (fieldError) =>
            current === getSession() && isShown(fieldError);
        });
      const values = await settled.parse(settled.values);
      return destroyRef.destroyed
        ? invalid
        : {
            hasErrors: false,
            values,
            ...(showServerErrors && { showServerErrors }),
          };
    } catch (error) {
      if (destroyRef.destroyed) {
        return invalid;
      }
      throw error;
    }
  }

  async function parse() {
    const current = getSession();
    if (!current) {
      return {};
    }
    const values = await current.parse(
      toFormEngineValues(current.nodes, current.group.getRawValue()),
    );
    return destroyRef.destroyed ? {} : values;
  }

  function rawValues(): Values {
    return getSession()?.group.getRawValue() ?? {};
  }

  function clearServerErrors() {
    getSession()?.serverErrors.clear();
  }

  return {
    fields,
    validate,
    submit,
    parse,
    rawValues,
    clearServerErrors,
  };
}
