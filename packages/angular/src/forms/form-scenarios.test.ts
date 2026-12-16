import '@angular/compiler';
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import { FORM_SCENARIOS } from '../../../core/src/form/scenarios/formScenarios';
import { createFormStore } from './form-store';

type FormStore = ReturnType<typeof createFormStore>;

const ENGINES = [
  { engine: 'jsf v0', meta: { jsfOldVersion: true } },
  { engine: 'jsf v1', meta: { jsfVersion: '1' } },
  { engine: 'no meta', meta: undefined },
];

function controlOf(store: FormStore, name: string) {
  const control = store.fields().find((field) => field.key === name)?.control;
  if (!control) {
    throw new Error(`The field ${name} is not shown`);
  }
  return control;
}

function fieldsWithErrors(store: FormStore) {
  const form = store.fields()[0]?.control?.parent;
  if (!(form instanceof FormGroup)) {
    return [];
  }
  return Object.entries(form.controls)
    .filter(([, control]) => control.errors)
    .map(([name]) => name);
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

describe.each(ENGINES)(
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
        await store.validate();

        for (const change of changes) {
          controlOf(store, change.field).setValue(change.value);
          await store.validate();
        }

        expect(store.fields().map((field) => field.key)).toEqual(
          expected.visibleFields,
        );
        expect(fieldsWithErrors(store)).toEqual(expected.errorFields);
        expect(await store.parse()).toEqual(expected.parsed);
      },
    );
  },
);
