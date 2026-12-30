import '@angular/compiler';
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import {
  FORM_SCENARIO_ENGINES,
  FORM_SCENARIOS,
} from '../../../core/src/form/scenarios/formScenarios';
import { createFormStore } from './form-store';
import type { FieldView } from './field-contract';

type FormStore = ReturnType<typeof createFormStore>;

const statementFirstSchema: Record<string, unknown> = {
  type: 'object',
  properties: {
    heads_up: {
      type: 'null',
      title: 'Heads up',
      'x-jsf-presentation': {
        inputType: 'hidden',
        statement: {
          title: 'Heads up',
          description: 'Read this',
          inputType: 'statement',
          severity: 'info',
        },
      },
    },
    name: { title: 'Name', type: 'string' },
  },
  required: ['name'],
  'x-jsf-order': ['heads_up', 'name'],
};

const hiddenOnlySchema: Record<string, unknown> = {
  type: 'object',
  properties: {
    token: {
      title: 'Token',
      type: 'string',
      'x-jsf-presentation': { inputType: 'hidden' },
    },
  },
  required: ['token'],
};

function flattenFieldsets(fields: readonly FieldView[]): FieldView[] {
  return fields.flatMap((field) =>
    field.kind === 'flat-fieldset' ? flattenFieldsets(field.children) : [field],
  );
}

function controlOf(store: FormStore, name: string) {
  const field = fieldOf(store, name);
  if (field?.kind !== 'leaf') {
    throw new Error(`The field ${name} is not shown`);
  }
  return field.control;
}

function fieldOf(store: FormStore, name: string) {
  const field = flattenFieldsets(store.fields()).find(
    (field) => field.key === name,
  );
  if (!field) {
    throw new Error(`The field ${name} is not shown`);
  }
  return field;
}

function fieldsWithErrors(store: FormStore, validation: object | null) {
  const form = store
    .fields()
    .map((field) => field.control?.parent)
    .find((parent): parent is FormGroup => parent instanceof FormGroup);
  const controlErrors = form
    ? Object.entries(form.controls)
        .filter(([, control]) => control.errors)
        .map(([name]) => name)
    : [];
  return Array.from(
    new Set([...Object.keys(validation ?? {}), ...controlErrors]),
  );
}

beforeAll(() => {
  TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
});

beforeEach(() => {
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection()],
  });
});

afterEach(() => TestBed.resetTestingModule());

afterAll(() => TestBed.resetTestEnvironment());

describe.each(FORM_SCENARIO_ENGINES)(
  'form scenarios on the Angular form store with $engine',
  ({ meta }) => {
    it.each(FORM_SCENARIOS)(
      '$name',
      async ({ schema, initialValues, changes, expected }) => {
        const store = TestBed.runInInjectionContext(() =>
          createFormStore({
            schema: signal(meta ? { ...schema, 'x-rmt-meta': meta } : schema),
            defaultValues: initialValues,
          }),
        );
        TestBed.tick();
        let validation = await store.validate();

        for (const [name, value] of Object.entries(
          expected.initialFormValues ?? {},
        )) {
          expect(controlOf(store, name).value).toEqual(value);
        }
        for (const [name, presentation] of Object.entries(
          expected.fieldPresentation ?? {},
        )) {
          const field = fieldOf(store, name);
          expect(field.meta.type).toBe(presentation.type);
          if (presentation.description !== undefined) {
            expect(field.meta.description).toBe(presentation.description);
          }
        }

        for (const change of changes) {
          controlOf(store, change.field).setValue(change.value);
          validation = await store.validate();
        }

        expect(
          flattenFieldsets(store.fields()).map((field) => field.key),
        ).toEqual(expected.visibleFields);
        expect(fieldsWithErrors(store, validation)).toEqual(
          expected.errorFields,
        );
        expect(await store.parse()).toEqual(expected.parsed);
        for (const [name, value] of Object.entries(
          expected.hiddenFields ?? {},
        )) {
          if (value !== undefined) {
            expect(store.rawValues()[name]).toEqual(value);
          }
        }
      },
    );
  },
);

describe('form scenario error fields', () => {
  it('finds errors after a control-less first field', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({ schema: signal(statementFirstSchema) }),
    );
    TestBed.tick();
    const validation = await store.validate();

    expect(store.fields().map((field) => field.key)).toEqual([
      'heads_up',
      'name',
    ]);
    expect(fieldsWithErrors(store, null)).toEqual(['name']);
    expect(fieldsWithErrors(store, validation)).toEqual(['name']);
  });

  it('finds validation errors when no fields are shown', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({ schema: signal(hiddenOnlySchema) }),
    );
    TestBed.tick();
    const validation = await store.validate();

    expect(store.fields()).toEqual([]);
    expect(fieldsWithErrors(store, validation)).toEqual(['token']);
  });
});
