import '@angular/compiler';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ErrorHandler,
  Input,
  provideZonelessChangeDetection,
  signal,
  type Type,
  ɵsetClassMetadata as setClassMetadata,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  FormControl,
  FormGroup,
  PristineChangeEvent,
  ReactiveFormsModule,
} from '@angular/forms';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import userEvent from '@testing-library/user-event';
import { toSubmitError } from '@remoteoss/remote-flows-core';
// oxlint-disable-next-line no-restricted-imports -- Angular tests build real engine descriptors directly; this package has no useHeadlessForm wrapper.
import { createHeadlessForm } from '@remoteoss/remote-flows-core';
import {
  flatFieldsetDescription,
  flatFieldsetErrorMessage,
  flatFieldsetExpectedPayload,
  flatFieldsetInitialValues,
  flatFieldsetRequestError,
  flatFieldsetSchema,
} from '../../../core/src/form/scenarios/flatFieldsetScenario';
import type { NormalizedFieldError } from '../flows/errors';
import { controlState, SERVER_ERROR } from './control-state';
import {
  ArrayFieldComponent,
  FIELD_COMPONENTS,
  FieldComponent,
  FieldsetComponent,
  LeafFieldComponent,
  type FieldView,
} from './field-contract';
import { FieldOutlet } from './field-outlet';
import { createFormStore } from './form-store';

async function applyServerError(
  store: ReturnType<typeof createFormStore>,
  error: NormalizedFieldError,
) {
  const submission = await store.submit({ trackServerErrors: true });
  return submission.showServerErrors?.([error]);
}

function leafControl(field: FieldView | undefined) {
  if (field?.kind !== 'leaf') {
    throw new Error('The leaf field is not shown');
  }
  return field.control;
}

function arrayField(field: FieldView | undefined) {
  if (field?.kind !== 'array') {
    throw new Error('The array field is not shown');
  }
  return field;
}

function fieldsetField(field: FieldView | undefined) {
  if (field?.kind !== 'fieldset' && field?.kind !== 'flat-fieldset') {
    throw new Error('The fieldset field is not shown');
  }
  return field;
}

const nameSchema = {
  type: 'object',
  properties: {
    name: { title: 'Name', type: 'string' },
  },
};

const nameAndRoleSchema = {
  type: 'object',
  properties: {
    name: { title: 'Name', type: 'string' },
    role: { title: 'Role', type: 'string' },
  },
};

const fileSchema = {
  type: 'object',
  'x-rmt-meta': { jsfVersion: '1' },
  properties: {
    details: {
      title: 'Details',
      type: 'object',
      'x-jsf-presentation': { inputType: 'fieldset' },
      properties: {
        ...nameSchema.properties,
        attachment: {
          title: 'Attachment',
          type: 'array',
          'x-jsf-presentation': { inputType: 'file' },
        },
      },
      required: ['name', 'attachment'],
    },
  },
  required: ['details'],
};

const money = (title: string) => ({
  title,
  type: ['integer', 'null'],
  'x-jsf-presentation': { inputType: 'money', currency: 'EUR' },
});

const yesNo = (title: string) => ({
  title,
  type: 'string',
  oneOf: [
    { const: 'yes', title: 'Yes' },
    { const: 'no', title: 'No' },
  ],
  'x-jsf-presentation': { inputType: 'radio', direction: 'row' },
});

const signingBonusSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    annual_gross_salary: money('Annual gross salary'),
    has_signing_bonus: yesNo('Offer a signing bonus?'),
    signing_bonus_amount: money('Signing bonus amount'),
  },
  required: ['annual_gross_salary', 'has_signing_bonus'],
  allOf: [
    {
      if: {
        properties: { has_signing_bonus: { const: 'yes' } },
        required: ['has_signing_bonus'],
      },
      then: { required: ['signing_bonus_amount'] },
      else: { properties: { signing_bonus_amount: false } },
    },
  ],
  'x-jsf-order': [
    'annual_gross_salary',
    'has_signing_bonus',
    'signing_bonus_amount',
  ],
};

const bonusNoteSchema = {
  type: 'object',
  properties: {
    has_bonus: yesNo('Offer a bonus?'),
    bonus_note: { title: 'Bonus note', type: 'string' },
  },
};

const bonusDetailsSchema = {
  type: 'object',
  properties: {
    has_bonus: yesNo('Offer a bonus?'),
    details: {
      title: 'Details',
      type: 'object',
      properties: {
        note: { title: 'Note', type: 'string' },
      },
      'x-jsf-presentation': { inputType: 'fieldset' },
    },
  },
};

const currencySchema = {
  type: 'object',
  properties: {
    use_company_currency: yesNo('Use the company currency?'),
    currency: { title: 'Currency', type: 'string' },
  },
};

const exchangeRateSchema = {
  type: 'object',
  properties: {
    use_company_currency: yesNo('Use the company currency?'),
    currency: { title: 'Currency', type: 'string' },
    exchange_rate: { title: 'Exchange rate', type: 'string' },
  },
};

const vatNumberSchema = {
  type: 'object',
  properties: {
    use_company_currency: yesNo('Use the company currency?'),
    currency: { title: 'Currency', type: 'string' },
    vat_number: { title: 'VAT number', type: 'string' },
  },
  allOf: [
    {
      if: {
        properties: { currency: { const: 'EUR' } },
        required: ['currency'],
      },
      then: { required: ['vat_number'] },
      else: { properties: { vat_number: false } },
    },
  ],
};

const companyCurrencyModify = {
  currency: {
    presentation: {
      calculateDynamicProperties: (values: Record<string, unknown>) =>
        values.use_company_currency === 'yes'
          ? { readOnly: true, default: 'EUR' }
          : {},
    },
  },
};

const fixedCurrencySchema = {
  type: 'object',
  properties: {
    currency: {
      title: 'Currency',
      type: 'string',
      const: 'EUR',
      default: 'EUR',
    },
  },
};

const inventionsSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    inventions: {
      title: 'Imaginary inventions',
      type: 'array',
      minItems: 1,
      maxItems: 2,
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          title: {
            title: 'Invention title',
            type: 'string',
            minLength: 1,
            default: 'Untitled invention',
          },
          budget: money('Prototype budget'),
        },
        required: ['title'],
        'x-jsf-order': ['title', 'budget'],
      },
      'x-jsf-presentation': {
        inputType: 'group-array',
        addFieldText: 'Add invention',
        // JSF v0 reads row limits from presentation rather than JSON Schema constraints.
        minItems: 1,
        maxItems: 2,
      },
    },
  },
  required: ['inventions'],
};

const approvalSteps = ['step_1', 'step_2', 'step_3', 'step_4', 'step_5'];

const approvalChainSchema = {
  type: 'object',
  properties: {
    approved: yesNo('Approved?'),
    ...Object.fromEntries(
      approvalSteps.map((step) => [step, yesNo(`Approved at ${step}?`)]),
    ),
  },
  required: ['step_5'],
};

const approvalChainModify = Object.fromEntries(
  approvalSteps.map((step, index) => [
    step,
    {
      presentation: {
        calculateDynamicProperties: (values: Record<string, unknown>) =>
          values[index === 0 ? 'approved' : approvalSteps[index - 1]] === 'yes'
            ? { readOnly: true, default: 'yes' }
            : {},
      },
    },
  ]),
);

const signOffSchema = {
  ...approvalChainSchema,
  properties: {
    ...approvalChainSchema.properties,
    sign_off_note: { title: 'Sign-off note', type: 'string' },
  },
};

const signOffModify = {
  ...approvalChainModify,
  sign_off_note: {
    presentation: {
      calculateDynamicProperties: (values: Record<string, unknown>) => ({
        readOnly: values.step_5 === 'yes',
      }),
    },
  },
};

function fieldKeys(store: ReturnType<typeof createFormStore>) {
  return store.fields().map((field) => field.key);
}

type ClassWithPropDecorators = {
  propDecorators?: Record<string, unknown>;
};

function signalInputForJit(required: boolean) {
  return [
    {
      type: Input,
      args: [{ isSignal: true, required, transform: undefined }],
    },
  ];
}

function withFieldOutletJitMetadata<T>(run: () => T): T {
  const entries: Array<[unknown, Record<string, unknown>]> = [
    [FieldOutlet, { view: signalInputForJit(true) }],
    [
      FieldComponent,
      {
        key: signalInputForJit(true),
        path: signalInputForJit(true),
        meta: signalInputForJit(true),
      },
    ],
    [LeafFieldComponent, { control: signalInputForJit(true) }],
    [
      FieldsetComponent,
      {
        control: signalInputForJit(true),
        children: signalInputForJit(true),
      },
    ],
    [
      ArrayFieldComponent,
      {
        control: signalInputForJit(true),
        array: signalInputForJit(true),
      },
    ],
  ];
  const previous = entries.map(([target]) => {
    const clazz = target as ClassWithPropDecorators;
    const hasOwn = Object.prototype.hasOwnProperty.call(
      clazz,
      'propDecorators',
    );
    return {
      clazz,
      hasOwn,
      value:
        hasOwn && clazz.propDecorators
          ? { ...clazz.propDecorators }
          : clazz.propDecorators,
    };
  });
  for (const [target, propDecorators] of entries) {
    setClassMetadata(target as Type<unknown>, null, null, propDecorators);
  }
  try {
    return run();
  } finally {
    for (const { clazz, hasOwn, value } of previous) {
      if (hasOwn) {
        clazz.propDecorators = value;
      } else {
        delete clazz.propDecorators;
      }
    }
  }
}

function createOnPushForm(
  args: Parameters<typeof createFormStore>[0],
  detectChanges = true,
) {
  @Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
      <span [attr.data-value-for]="key()">{{ formControl().value }}</span>
      @if (visibleError(); as error) {
        <p role="alert" [attr.data-error-for]="key()">{{ error }}</p>
      }
    `,
  })
  class TestField extends LeafFieldComponent {}

  @Component({
    imports: [FieldOutlet],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
      @for (view of store.fields(); track view.key) {
        <rf-field [view]="view" />
      }
    `,
  })
  class TestHost {
    readonly store = createFormStore(args);
  }

  return withFieldOutletJitMetadata(() => {
    TestBed.overrideProvider(FIELD_COMPONENTS, {
      useValue: { text: TestField, number: TestField },
    });
    const fixture = TestBed.createComponent(TestHost);
    if (detectChanges) {
      fixture.detectChanges();
    }
    return {
      fixture,
      store: fixture.componentInstance.store,
      element: fixture.nativeElement as HTMLElement,
    };
  });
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

describe('createFormStore', () => {
  it('calls the change handler synchronously before the first effect and only for the current form', () => {
    withFieldOutletJitMetadata(() => {
      const key = signal('first');
      const onValuesChange = vi.fn((_values: Record<string, unknown>) =>
        key.set('second'),
      );
      const { fixture, store } = createOnPushForm(
        { schema: signal(nameSchema), key, onValuesChange },
        false,
      );
      const previousName = leafControl(store.fields()[0]);

      previousName.setValue('Ada');
      expect(onValuesChange.mock.calls).toEqual([[{ name: 'Ada' }]]);
      fixture.detectChanges();
      expect(store.rawValues()).toEqual({ name: '' });

      previousName.setValue('Grace');
      expect(onValuesChange).toHaveBeenCalledTimes(1);
    });
  });

  it('keeps the active controls and unsaved edits when the schema emits an identical copy', async () => {
    const nickname = { type: 'string', title: 'Nickname' };
    const initialSchema = {
      ...nameAndRoleSchema,
      properties: { ...nameAndRoleSchema.properties, nickname },
    };
    const schema = signal<Record<string, unknown>>(initialSchema);
    let startingValues = { name: 'Ada', role: 'Old default', nickname: '' };
    const { fixture, store, element } = createOnPushForm({
      schema,
      defaultValues: () => startingValues,
    });
    const name = leafControl(store.fields()[0]);
    const role = leafControl(store.fields()[1]);
    const nicknameControl = leafControl(store.fields()[2]);
    name.setValue('Grace');
    nicknameControl.markAsDirty();
    nicknameControl.setValue('A');
    nicknameControl.setValue('');
    startingValues = {
      name: 'New default',
      role: 'New role',
      nickname: 'New nickname',
    };

    schema.set(structuredClone(initialSchema));
    await fixture.whenStable();

    expect(leafControl(store.fields()[0])).toBe(name);
    expect(leafControl(store.fields()[1])).toBe(role);
    expect(element.querySelector('[data-value-for="name"]')?.textContent).toBe(
      'Grace',
    );
    expect(store.rawValues()).toEqual({
      name: 'Grace',
      role: 'Old default',
      nickname: '',
    });

    schema.set({
      ...nameSchema,
      properties: {
        ...nameSchema.properties,
        role: { type: 'integer', title: 'Role' },
      },
    });
    startingValues = { name: 'New default', role: '2', nickname: '' };
    await fixture.whenStable();

    expect(leafControl(store.fields()[0])).not.toBe(name);
    expect(store.rawValues()).toEqual({
      name: 'New default',
      role: '2',
    });
  });

  it('reports a rejected background validation and validates again on the next edit', async () => {
    const failure = new Error('Validation failed');
    const handleError = vi.fn();
    TestBed.overrideProvider(ErrorHandler, { useValue: { handleError } });
    let shouldThrow = false;
    const { store } = createOnPushForm({
      schema: signal(nameSchema),
      options: {
        jsfModify: {
          fields: {
            name: {
              presentation: {
                calculateDynamicProperties: () => {
                  if (shouldThrow) {
                    throw failure;
                  }
                  return {};
                },
              },
            },
          },
        },
      },
    });
    const name = leafControl(store.fields()[0]);
    await store.validate();

    shouldThrow = true;
    name.setValue('Ada');
    await vi.waitFor(() =>
      expect(handleError).toHaveBeenCalledExactlyOnceWith(failure),
    );

    shouldThrow = false;
    name.setValue('Grace');
    expect(await store.submit()).toEqual({
      hasErrors: false,
      values: { name: 'Grace' },
    });
  });

  it('keeps an edit to a field unlocked by another edit during refresh', async () => {
    const schema = signal(nameAndRoleSchema);
    const { store } = createOnPushForm({
      schema,
      defaultValues: { role: 'locked', name: 'Default name' },
      options: {
        jsfModify: {
          fields: {
            name: {
              presentation: {
                calculateDynamicProperties: (
                  values: Record<string, unknown>,
                ) => ({ readOnly: values.role === 'locked' }),
              },
            },
          },
        },
      },
    });
    leafControl(store.fields()[1]).setValue('unlocked');
    await store.validate();
    const name = leafControl(store.fields()[0]);
    expect(name.enabled).toBe(true);
    name.markAsDirty();
    name.markAsTouched();
    name.setValue('Edited name');
    schema.set({ ...nameAndRoleSchema });
    const refreshed = leafControl(store.fields()[0]);
    expect(refreshed.value).toBe('Edited name');
    expect(refreshed.dirty).toBe(true);
    expect(refreshed.touched).toBe(true);
  });

  it('does not apply validation errors to a form destroyed while validation is pending', async () => {
    const { fixture, store } = createOnPushForm(
      { schema: signal({ ...nameSchema, required: ['name'] }) },
      false,
    );
    const name = leafControl(store.fields()[0]);
    const validation = store.validate();

    fixture.destroy();

    expect(await validation).toBeNull();
    expect(await store.validate()).toBeNull();
    expect(await store.submit()).toEqual({ hasErrors: true, values: {} });
    expect(name.errors).toBeNull();
    expect(store.fields()).toEqual([]);
    expect(store.fields()).toBe(store.fields());
  });

  it('returns an invalid submission when the form is destroyed during file parsing', async () => {
    const attachment = new File(['abc'], 'new.txt');
    const { fixture, store } = createOnPushForm({
      schema: signal(fileSchema),
      defaultValues: { details: { name: 'Ada', attachment } },
    });
    const readAsDataURL = FileReader.prototype.readAsDataURL;
    const read = vi
      .spyOn(FileReader.prototype, 'readAsDataURL')
      .mockImplementation(function (this: FileReader, file) {
        readAsDataURL.call(this, file);
        fixture.destroy();
      });
    try {
      expect(await store.submit()).toEqual({ hasErrors: true, values: {} });
      expect(read).toHaveBeenCalledExactlyOnceWith(attachment);
    } finally {
      read.mockRestore();
    }
  });

  it('updates a touched error when its control is disabled and enabled without group value events', async () => {
    const { fixture, store, element } = createOnPushForm({
      schema: signal({ ...nameAndRoleSchema, required: ['name'] }),
      options: {
        jsfModify: {
          fields: {
            name: {
              presentation: {
                calculateDynamicProperties: (
                  values: Record<string, unknown>,
                ) => ({ readOnly: values.role === 'locked' }),
              },
            },
          },
        },
      },
    });
    const name = leafControl(store.fields()[0]);
    const role = leafControl(store.fields()[1]);
    const onGroupValue = vi.fn();
    const subscription = name.root.valueChanges.subscribe(onGroupValue);
    const error = () =>
      element.querySelector('[data-error-for="name"]')?.textContent;

    expect(await store.submit()).toEqual({ hasErrors: true, values: {} });
    await fixture.whenStable();
    const message = error();
    expect(message).toBeTruthy();

    role.setValue('locked', { emitEvent: false });
    await store.validate();
    await fixture.whenStable();
    expect(name.disabled).toBe(true);
    expect(error()).toBeUndefined();

    role.setValue('unlocked', { emitEvent: false });
    await store.validate();
    await fixture.whenStable();
    expect(name.enabled).toBe(true);
    expect(error()).toBe(message);
    expect(onGroupValue).not.toHaveBeenCalled();
    subscription.unsubscribe();
  });

  it('reads only the submitted file when validation is superseded and projects the uploaded reference', async () => {
    const uploaded = { name: ' saved.txt ', id: 'saved', sub_type: 'contract' };
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(fileSchema),
        defaultValues: { details: { name: ' Ada ', attachment: [uploaded] } },
      }),
    );
    TestBed.tick();
    const details = fieldsetField(
      store.fields().find((view) => view.key === 'details'),
    );
    const attachment = leafControl(
      details.children.find((view) => view.key === 'details.attachment'),
    );

    const read = vi.spyOn(FileReader.prototype, 'readAsDataURL');
    try {
      const abandonedFile = new File(['old'], 'old.txt');
      const file = new File(['abc'], ' new.txt ', { type: 'text/plain' });
      attachment.setValue(abandonedFile);
      const abandoned = store.validate();
      attachment.setValue([uploaded, file]);

      expect(await abandoned).toBeNull();
      expect(await store.validate()).toEqual({});
      expect(read).not.toHaveBeenCalled();

      const submission = store.submit();
      const latest = store.validate();
      expect(await submission).toEqual({
        hasErrors: false,
        values: {
          details: {
            name: 'Ada',
            attachment: [
              { name: 'saved.txt', id: 'saved' },
              { name: 'new.txt', content: 'YWJj' },
            ],
          },
        },
      });
      expect(await latest).toEqual({});
      expect(read).toHaveBeenCalledExactlyOnceWith(file);
      expect(attachment.value).toEqual([uploaded, file]);
    } finally {
      read.mockRestore();
    }
  });

  it.each(['File', 'FileList'])('submits a %s', async (kind) => {
    const file = new File(['abc'], 'new.txt');
    const input = document.createElement('input');
    input.type = 'file';
    await userEvent.upload(input, file);
    const attachment = kind === 'FileList' ? input.files : file;
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(fileSchema),
        defaultValues: { details: { name: 'Ada', attachment } },
      }),
    );
    TestBed.tick();

    expect(await store.submit()).toEqual({
      hasErrors: false,
      values: {
        details: {
          name: 'Ada',
          attachment: [{ name: 'new.txt', content: 'YWJj' }],
        },
      },
    });
  });

  it.each([
    { event: 'error', message: 'Could not read selected file.' },
    { event: 'abort', message: 'Reading selected file was cancelled.' },
  ])('reader $event rejects submit', async ({ event, message }) => {
    const file = new File(['abc'], 'new.txt');
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(fileSchema),
        defaultValues: { details: { name: 'Ada', attachment: file } },
      }),
    );
    TestBed.tick();

    const read = vi
      .spyOn(FileReader.prototype, 'readAsDataURL')
      .mockImplementation(function (this: FileReader) {
        this.dispatchEvent(new ProgressEvent(event));
      });
    try {
      await expect(store.submit()).rejects.toThrow(message);
    } finally {
      read.mockRestore();
    }
  });

  it('does not read files when submission fails validation', async () => {
    const file = new File(['abc'], 'new.txt');
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(fileSchema),
        defaultValues: { details: { attachment: [file] } },
      }),
    );
    TestBed.tick();

    const read = vi.spyOn(FileReader.prototype, 'readAsDataURL');
    try {
      expect(await store.submit()).toEqual({ hasErrors: true, values: {} });
      expect(read).not.toHaveBeenCalled();
    } finally {
      read.mockRestore();
    }
  });

  it.each([
    { engine: 'JSF v0', meta: { jsfOldVersion: true }, rowFields: 'function' },
    { engine: 'JSF v1', meta: { jsfVersion: '1' }, rowFields: 'array' },
  ])(
    'builds and submits editable group-array rows from $rowFields fields on $engine',
    async ({ meta, rowFields }) => {
      const schema = { ...inventionsSchema, 'x-rmt-meta': meta };
      const built = createHeadlessForm(schema);
      const inventions = built.fields.find(
        (field) => field.name === 'inventions',
      );
      expect(inventions?.type).toBe('group-array');
      expect(
        Array.isArray(inventions?.fields) ? 'array' : typeof inventions?.fields,
      ).toBe(rowFields);

      const store = TestBed.runInInjectionContext(() =>
        createFormStore({
          schema: signal(schema),
          defaultValues: {
            inventions: [{ title: 'Cloud lantern', budget: 12500 }],
          },
        }),
      );
      TestBed.tick();
      const array = () => {
        const view = store.fields()[0];
        if (view?.kind !== 'array') {
          throw new Error('The inventions array is not shown');
        }
        return view.array;
      };

      expect(store.rawValues()).toEqual({
        inventions: [{ title: 'Cloud lantern', budget: 125 }],
      });
      expect(
        array().rows[0]?.fields.map((field) => [
          field.key,
          field.control?.value,
        ]),
      ).toEqual([
        ['inventions.0.title', 'Cloud lantern'],
        ['inventions.0.budget', 125],
      ]);
      expect(array().addFieldText).toBe('Add invention');
      expect(array().canAdd).toBe(true);
      expect(array().rows[0].canRemove).toBe(false);

      array().add();

      expect(array().rows).toHaveLength(2);
      expect(array().canAdd).toBe(false);
      expect(array().rows.map((row) => row.canRemove)).toEqual([true, true]);
      expect(store.rawValues()).toEqual({
        inventions: [
          { title: 'Cloud lantern', budget: 125 },
          { title: '', budget: '' },
        ],
      });
      expect(await store.submit()).toEqual({ hasErrors: true, values: {} });
      const addedRow = array().rows[1];
      expect(addedRow.fields[0].control?.errors?.engine).toBe('Required field');
      expect(addedRow.fields[1].control?.errors).toBeNull();
      expect(addedRow.fields[0].control?.touched).toBe(true);

      leafControl(addedRow.fields[0]).setValue('Clockwork kite');
      leafControl(addedRow.fields[1]).setValue('48.25');

      expect(await store.validate()).toEqual({});
      expect(addedRow.fields[0].control?.errors).toBeNull();
      expect(await store.submit()).toEqual({
        hasErrors: false,
        values: {
          inventions: [
            { title: 'Cloud lantern', budget: 12500 },
            { title: 'Clockwork kite', budget: 4825 },
          ],
        },
      });

      leafControl(array().rows[0].fields[0]).setValue('');
      expect(await store.submit()).toEqual({ hasErrors: true, values: {} });
      expect(array().rows[0].fields[0].control?.errors?.engine).toBe(
        'Required field',
      );
      expect(array().rows[0].fields[1].control?.errors).toBeNull();

      array().rows[0].remove();

      expect(await store.validate()).toEqual({});
      expect(array().rows).toHaveLength(1);
      expect(array().rows[0].id).toBe(addedRow.id);
      expect(array().rows[0].canRemove).toBe(false);
      expect(array().canAdd).toBe(true);
      expect(
        array().rows[0].fields.map((field) => [
          field.key,
          field.control?.value,
          field.control?.errors,
        ]),
      ).toEqual([
        ['inventions.0.title', 'Clockwork kite', null],
        ['inventions.0.budget', '48.25', null],
      ]);
      expect(await store.submit()).toEqual({
        hasErrors: false,
        values: { inventions: [{ title: 'Clockwork kite', budget: 4825 }] },
      });
    },
  );

  it('makes a captured remove callback safe to call twice', () => {
    const inventions = inventionsSchema.properties.inventions;
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal({
          ...inventionsSchema,
          properties: {
            inventions: {
              ...inventions,
              minItems: 0,
              'x-jsf-presentation': {
                ...inventions['x-jsf-presentation'],
                minItems: 0,
              },
            },
          },
        }),
        defaultValues: {
          inventions: [{ title: 'First' }, { title: 'Second' }],
        },
      }),
    );
    TestBed.tick();

    const rows = arrayField(store.fields()[0]).array.rows;
    const secondRow = rows[1].id;
    const removeFirstRow = rows[0].remove;

    removeFirstRow();
    expect(arrayField(store.fields()[0]).array.rows[0].canRemove).toBe(true);
    removeFirstRow();

    expect(
      arrayField(store.fields()[0]).array.rows.map((row) => row.id),
    ).toEqual([secondRow]);
    expect(store.rawValues()).toEqual({
      inventions: [{ title: 'Second', budget: '' }],
    });
  });

  it('ignores add commands when the array is already at maxItems', () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(inventionsSchema),
        defaultValues: {
          inventions: [{ title: 'First' }, { title: 'Second' }],
        },
      }),
    );
    TestBed.tick();
    const arrayControl = arrayField(store.fields()[0]).control;

    arrayField(store.fields()[0]).array.add();

    expect(arrayField(store.fields()[0]).array.rows).toHaveLength(2);
    expect(store.rawValues()).toEqual({
      inventions: [
        { title: 'First', budget: '' },
        { title: 'Second', budget: '' },
      ],
    });
    expect(arrayControl.pristine).toBe(true);
    expect(arrayControl.parent?.pristine).toBe(true);
  });

  it('ignores remove commands when the array is at minItems', () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(inventionsSchema),
        defaultValues: { inventions: [{ title: 'Only row' }] },
      }),
    );
    TestBed.tick();
    const field = arrayField(store.fields()[0]);
    const row = field.array.rows[0];
    const arrayControl = field.control;

    row.remove();

    expect(
      arrayField(store.fields()[0]).array.rows.map((current) => current.id),
    ).toEqual([row.id]);
    expect(store.rawValues()).toEqual({
      inventions: [{ title: 'Only row', budget: '' }],
    });
    expect(arrayControl.pristine).toBe(true);
    expect(arrayControl.parent?.pristine).toBe(true);
  });

  it.each(['disabled', 'readOnly'])(
    'locks the array and its row controls when the schema sets %s',
    async (lock) => {
      const inventions = inventionsSchema.properties.inventions;
      const store = TestBed.runInInjectionContext(() =>
        createFormStore({
          schema: signal({
            ...inventionsSchema,
            properties: {
              inventions: {
                ...inventions,
                [lock]: true,
                maxItems: 3,
                'x-jsf-presentation': {
                  ...inventions['x-jsf-presentation'],
                  maxItems: 3,
                },
              },
            },
          }),
          defaultValues: {
            inventions: [{ title: 'First' }, { title: 'Second' }],
          },
        }),
      );
      TestBed.tick();
      await store.validate();

      const { array, control } = arrayField(store.fields()[0]);
      expect(array.canAdd).toBe(false);
      expect(array.rows.map((row) => row.canRemove)).toEqual([false, false]);
      for (const row of array.rows) {
        expect(row.fields.map((field) => field.control?.disabled)).toEqual([
          true,
          true,
        ]);
      }

      array.add();
      expect(arrayField(store.fields()[0]).array.rows).toHaveLength(2);
      array.rows[0].remove();
      expect(store.rawValues()).toEqual({
        inventions: [
          { title: 'First', budget: '' },
          { title: 'Second', budget: '' },
        ],
      });
      expect(control.pristine).toBe(true);
    },
  );

  it('allows adding and removing rows in an enabled array with read-only row fields', async () => {
    const inventions = inventionsSchema.properties.inventions;
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal({
          ...inventionsSchema,
          properties: {
            inventions: {
              ...inventions,
              items: {
                ...inventions.items,
                properties: {
                  title: {
                    ...inventions.items.properties.title,
                    default: undefined,
                    readOnly: true,
                  },
                  budget: {
                    ...inventions.items.properties.budget,
                    readOnly: true,
                  },
                },
              },
            },
          },
        }),
        defaultValues: { inventions: [{ title: 'Untitled invention' }] },
      }),
    );
    TestBed.tick();
    await store.validate();

    const arrayControl = arrayField(store.fields()[0]).control;
    const formControl = arrayControl.parent;
    expect(arrayControl.disabled).toBe(true);
    expect(arrayField(store.fields()[0]).array.canAdd).toBe(true);
    arrayField(store.fields()[0]).array.add();
    await store.validate();

    expect(arrayField(store.fields()[0]).array.rows).toHaveLength(2);
    expect(arrayControl.disabled).toBe(true);
    expect(arrayControl.dirty).toBe(true);
    expect(formControl?.dirty).toBe(true);
    const row = arrayField(store.fields()[0]).array.rows[0];
    expect(row.canRemove).toBe(true);
    row.remove();
    expect(arrayField(store.fields()[0]).array.rows).toHaveLength(1);

    formControl?.reset();
    await store.validate();

    expect(arrayControl.pristine).toBe(true);
    expect(formControl?.pristine).toBe(true);
  });

  it('marks the array and its form dirty after successful structural changes', () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(inventionsSchema),
        defaultValues: { inventions: [{ title: 'First' }] },
      }),
    );
    TestBed.tick();
    const field = arrayField(store.fields()[0]);
    const arrayControl = field.control;
    const formControl = arrayControl.parent;

    field.array.add();

    expect(arrayControl.dirty).toBe(true);
    expect(formControl?.dirty).toBe(true);

    arrayControl.markAsPristine();
    arrayField(store.fields()[0]).array.rows[1].remove();

    expect(arrayControl.dirty).toBe(true);
    expect(formControl?.dirty).toBe(true);
  });

  it('reveals function-valued group-array rows after a conditional answer', async () => {
    const schema = {
      type: 'object',
      'x-rmt-meta': { jsfOldVersion: true },
      properties: {
        include_inventions: yesNo('List imaginary inventions?'),
        ...inventionsSchema.properties,
      },
      required: ['include_inventions'],
      allOf: [
        {
          if: {
            properties: { include_inventions: { const: 'yes' } },
            required: ['include_inventions'],
          },
          then: { required: ['inventions'] },
          else: { properties: { inventions: false } },
        },
      ],
      'x-jsf-order': ['include_inventions', 'inventions'],
    };
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(schema),
        defaultValues: { include_inventions: 'no' },
      }),
    );
    TestBed.tick();

    expect(fieldKeys(store)).toEqual(['include_inventions']);
    leafControl(store.fields()[0]).setValue('yes');

    expect(await store.validate()).toEqual({});
    expect(fieldKeys(store)).toEqual(['include_inventions', 'inventions']);
    const inventions = store.fields()[1];
    if (inventions?.kind !== 'array') {
      throw new Error('The inventions array is not shown');
    }
    expect(
      inventions.array?.rows[0].fields.map((field) => [
        field.key,
        field.control?.value,
      ]),
    ).toEqual([
      ['inventions.0.title', 'Untitled invention'],
      ['inventions.0.budget', ''],
    ]);
    leafControl(inventions.array.rows[0].fields[0]).setValue(
      'Pocket observatory',
    );
    expect(await store.submit()).toEqual({
      hasErrors: false,
      values: {
        include_inventions: 'yes',
        inventions: [{ title: 'Pocket observatory' }],
      },
    });

    leafControl(store.fields()[0]).setValue('no');
    expect(await store.submit()).toEqual({
      hasErrors: false,
      values: { include_inventions: 'no' },
    });
    expect(fieldKeys(store)).toEqual(['include_inventions']);
  });

  it('shows a conditional field once the answer it depends on is given', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({ schema: signal(signingBonusSchema) }),
    );
    TestBed.tick();

    expect(fieldKeys(store)).toEqual([
      'annual_gross_salary',
      'has_signing_bonus',
    ]);

    leafControl(
      store.fields().find((field) => field.key === 'has_signing_bonus'),
    ).setValue('yes');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(fieldKeys(store)).toEqual([
        'annual_gross_salary',
        'has_signing_bonus',
        'signing_bonus_amount',
      ]);
    });
  });

  it('shows a field whose dynamic properties make it visible for the current values', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(bonusNoteSchema),
        options: {
          jsfModify: {
            fields: {
              bonus_note: {
                presentation: {
                  calculateDynamicProperties: (
                    values: Record<string, unknown>,
                  ) => ({ isVisible: values.has_bonus === 'yes' }),
                },
              },
            },
          },
        },
      }),
    );
    TestBed.tick();

    expect(fieldKeys(store)).toEqual(['has_bonus']);

    leafControl(
      store.fields().find((field) => field.key === 'has_bonus'),
    ).setValue('yes');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(fieldKeys(store)).toEqual(['has_bonus', 'bonus_note']);
    });
  });

  it('shows a fieldset child whose dynamic properties read an answer at the root of the form', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(bonusDetailsSchema),
        options: {
          jsfModify: {
            fields: {
              'details.note': {
                presentation: {
                  calculateDynamicProperties: (
                    values: Record<string, unknown>,
                  ) => ({ isVisible: values.has_bonus === 'yes' }),
                },
              },
            },
          },
        },
      }),
    );
    TestBed.tick();

    const detailsKeys = () => {
      const details = store.fields().find((field) => field.key === 'details');
      return details?.kind === 'fieldset'
        ? details.children.map((child) => child.key)
        : undefined;
    };

    expect(fieldKeys(store)).toEqual(['has_bonus']);

    leafControl(
      store.fields().find((field) => field.key === 'has_bonus'),
    ).setValue('yes');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(fieldKeys(store)).toEqual(['has_bonus', 'details']);
      expect(detailsKeys()).toEqual(['details.note']);
    });
  });

  it('locks a field whose dynamic properties make it read-only for the current values', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(currencySchema),
        options: {
          jsfModify: {
            fields: {
              currency: {
                presentation: {
                  calculateDynamicProperties: (
                    values: Record<string, unknown>,
                  ) => ({ readOnly: values.use_company_currency === 'yes' }),
                },
              },
            },
          },
        },
      }),
    );
    TestBed.tick();

    const currency = () =>
      store.fields().find((field) => field.key === 'currency');

    expect(currency()?.meta.disabled).toBe(false);
    expect(currency()?.control?.disabled).toBe(false);

    leafControl(
      store.fields().find((field) => field.key === 'use_company_currency'),
    ).setValue('yes');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(currency()?.meta.disabled).toBe(true);
      expect(currency()?.control?.disabled).toBe(true);
    });
  });

  it('locks a field whose dynamic properties read a value another locked field was forced to', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(exchangeRateSchema),
        options: {
          jsfModify: {
            fields: {
              ...companyCurrencyModify,
              exchange_rate: {
                presentation: {
                  calculateDynamicProperties: (
                    values: Record<string, unknown>,
                  ) => ({ readOnly: values.currency === 'EUR' }),
                },
              },
            },
          },
        },
      }),
    );
    TestBed.tick();

    const field = (key: string) =>
      store.fields().find((view) => view.key === key);

    leafControl(field('use_company_currency')).setValue('yes');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(field('currency')?.control?.value).toBe('EUR');
      expect(field('exchange_rate')?.meta.disabled).toBe(true);
      expect(field('exchange_rate')?.control?.disabled).toBe(true);
    });
  });

  it('shows a conditional field once a locked field is forced to the value it depends on', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(vatNumberSchema),
        options: { jsfModify: { fields: companyCurrencyModify } },
      }),
    );
    TestBed.tick();

    expect(fieldKeys(store)).toEqual(['use_company_currency', 'currency']);

    leafControl(
      store.fields().find((field) => field.key === 'use_company_currency'),
    ).setValue('yes');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(fieldKeys(store)).toEqual([
        'use_company_currency',
        'currency',
        'vat_number',
      ]);
    });
  });

  it('submits without errors once a chain of five locked fields fills a required field', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(approvalChainSchema),
        options: { jsfModify: { fields: approvalChainModify } },
      }),
    );
    TestBed.tick();

    const field = (key: string) =>
      store.fields().find((view) => view.key === key);

    leafControl(field('approved')).setValue('yes');

    expect(await store.submit()).toEqual({
      hasErrors: false,
      values: {
        approved: 'yes',
        step_1: 'yes',
        step_2: 'yes',
        step_3: 'yes',
        step_4: 'yes',
        step_5: 'yes',
      },
    });
    expect(field('step_5')?.control?.value).toBe('yes');
    expect(field('step_5')?.control?.errors).toBeNull();
  });

  it('submits the forced value of a field shown as text, whatever value it starts from', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(fixedCurrencySchema),
        defaultValues: { currency: 'USD' },
      }),
    );
    TestBed.tick();

    expect(store.fields()[0]?.meta.type).toBe('forced-value');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(store.fields()[0]?.control?.value).toBe('EUR');
    });
    expect(await store.parse()).toEqual({ currency: 'EUR' });
    expect(await store.submit()).toEqual({
      hasErrors: false,
      values: { currency: 'EUR' },
    });
  });

  it.each([undefined, null, '', 'part_time'])(
    'keeps a hidden control and submits its forced value when starting from %s',
    async (workSchedule) => {
      const store = TestBed.runInInjectionContext(() =>
        createFormStore({
          schema: signal({
            type: 'object',
            additionalProperties: false,
            properties: {
              work_schedule: {
                title: 'Employment type',
                type: 'string',
                const: 'full_time',
                default: 'full_time',
                oneOf: [
                  { const: 'full_time', title: 'Full time' },
                  { const: 'part_time', title: 'Part time' },
                ],
                'x-jsf-presentation': { inputType: 'hidden' },
              },
              role: { title: 'Role', type: 'string' },
            },
            required: ['work_schedule'],
          }),
          defaultValues: { work_schedule: workSchedule, role: 'Coordinator' },
        }),
      );
      TestBed.tick();

      expect(fieldKeys(store)).toEqual(['role']);
      await vi.waitFor(() => {
        expect(store.rawValues()).toEqual({
          work_schedule: 'full_time',
          role: 'Coordinator',
        });
      });
      expect(await store.parse()).toEqual({
        work_schedule: 'full_time',
        role: 'Coordinator',
      });
      expect(await store.submit()).toEqual({
        hasErrors: false,
        values: { work_schedule: 'full_time', role: 'Coordinator' },
      });
    },
  );

  it('keeps and submits a hidden value supplied through default values without a forced const', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal({
          type: 'object',
          additionalProperties: false,
          properties: {
            ledger_source: {
              title: 'Ledger source',
              type: 'string',
              'x-jsf-presentation': { inputType: 'hidden' },
            },
            role: { title: 'Role', type: 'string' },
          },
          required: ['ledger_source'],
        }),
        defaultValues: { ledger_source: 'partner_api', role: 'Archivist' },
      }),
    );
    TestBed.tick();

    expect(fieldKeys(store)).toEqual(['role']);
    await vi.waitFor(() => {
      expect(store.rawValues()).toEqual({
        ledger_source: 'partner_api',
        role: 'Archivist',
      });
    });
    expect(await store.parse()).toEqual({
      ledger_source: 'partner_api',
      role: 'Archivist',
    });
    expect(await store.submit()).toEqual({
      hasErrors: false,
      values: { ledger_source: 'partner_api', role: 'Archivist' },
    });
  });

  it('keeps an unforced locked hidden raw value before and after validation', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal({
          type: 'object',
          additionalProperties: false,
          properties: {
            ledger_source: {
              title: 'Ledger source',
              type: 'string',
              default: 'schema_default',
              readOnly: true,
              'x-jsf-presentation': { inputType: 'hidden' },
            },
            role: { title: 'Role', type: 'string' },
          },
          required: ['ledger_source'],
        }),
        defaultValues: { ledger_source: 'partner_api', role: 'Archivist' },
      }),
    );
    TestBed.tick();

    expect(fieldKeys(store)).toEqual(['role']);
    expect(store.rawValues()).toEqual({
      ledger_source: 'partner_api',
      role: 'Archivist',
    });
    await store.validate();
    expect(store.rawValues()).toEqual({
      ledger_source: 'partner_api',
      role: 'Archivist',
    });
  });

  it('supports an older field registry across flat required fields, phone fields and a country switch', async () => {
    class LegacyLeafField extends LeafFieldComponent {}
    class LegacyFieldsetField extends FieldsetComponent {}
    const country = signal('PRI');
    const schema = signal({
      type: 'object',
      properties: {
        first_name: { title: 'First name', type: 'string' },
        phone_number: {
          title: 'Phone number',
          type: 'string',
          'x-jsf-presentation': { inputType: 'tel' },
        },
        tax_countries: {
          title: 'Tax countries',
          type: 'array',
          items: { type: 'string', enum: ['France', 'Germany'] },
          'x-jsf-presentation': {
            inputType: 'countries',
            options: [
              { label: 'France', value: 'France' },
              { label: 'Germany', value: 'Germany' },
            ],
          },
        },
      },
      required: ['first_name', 'phone_number', 'tax_countries'],
      'x-jsf-fieldsets': {
        contact: {
          title: 'Contact details',
          propertiesByName: ['first_name', 'phone_number', 'tax_countries'],
        },
      },
    });
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema,
        key: country,
        fieldComponents: {
          text: LegacyLeafField,
          tel: LegacyLeafField,
          countries: LegacyLeafField,
          fieldset: LegacyFieldsetField,
        },
      }),
    );
    TestBed.tick();

    const flatGroup = fieldsetField(store.fields()[0]);
    expect(flatGroup.meta.type).toBe('fieldset-flat');
    expect(flatGroup.children.map((field) => field.meta.type)).toEqual([
      'text',
      'tel',
      'countries',
    ]);
    const firstName = leafControl(flatGroup.children[0]);
    const phone = leafControl(flatGroup.children[1]);
    const countries = leafControl(flatGroup.children[2]);

    expect(await store.submit()).toEqual({ hasErrors: true, values: {} });
    expect(firstName.errors?.engine).toBe('Required field');
    expect(phone.errors?.engine).toBe('Required field');

    firstName.setValue('Alex');
    phone.setValue('+33123456789');
    countries.setValue(['France']);
    expect(await store.submit()).toEqual({
      hasErrors: false,
      values: {
        first_name: 'Alex',
        phone_number: '+33123456789',
        tax_countries: ['France'],
      },
    });

    const phoneError = {
      field: 'phone_number',
      messages: ['is invalid'],
      userFriendlyLabel: 'Phone number',
    };
    const isShown = await applyServerError(store, phoneError);
    expect(isShown?.(phoneError)).toBe(true);
    expect(phone.errors?.server).toBe('is invalid');

    country.set('USA');
    schema.set({
      ...schema(),
      properties: {
        ...schema().properties,
        phone_number: {
          ...schema().properties.phone_number,
          title: 'US phone number',
        },
      },
    });
    TestBed.tick();

    const switchedFlatGroup = fieldsetField(store.fields()[0]);
    expect(switchedFlatGroup.meta.type).toBe('fieldset-flat');
    expect(switchedFlatGroup.children.map((field) => field.key)).toEqual([
      'first_name',
      'phone_number',
      'tax_countries',
    ]);
    expect(phone.errors).toBeNull();
  });

  it('keeps the server error of a field shown as text for the form message', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({ schema: signal(fixedCurrencySchema) }),
    );
    TestBed.tick();
    const fieldError = {
      field: 'currency',
      messages: ['is invalid'],
      userFriendlyLabel: 'currency',
    };

    const isShown = await applyServerError(store, fieldError);
    expect(isShown?.(fieldError)).toBe(false);
    expect(store.fields()[0]?.control?.errors).toBeNull();
  });

  it('keeps an error for a field without a registered component in the form summary', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({ schema: signal(nameSchema), fieldComponents: {} }),
    );
    TestBed.tick();
    const fieldError = {
      field: 'name',
      messages: ['is invalid'],
      userFriendlyLabel: 'name',
    };

    const isShown = await applyServerError(store, fieldError);
    expect(isShown?.(fieldError)).toBe(false);
  });

  it('locks a field whose dynamic properties read the value a locked field was forced to on the last pass', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(signOffSchema),
        options: { jsfModify: { fields: signOffModify } },
      }),
    );
    TestBed.tick();

    const field = (key: string) =>
      store.fields().find((view) => view.key === key);

    leafControl(field('approved')).setValue('yes');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(field('step_5')?.control?.value).toBe('yes');
      expect(field('sign_off_note')?.meta.disabled).toBe(true);
      expect(field('sign_off_note')?.control?.disabled).toBe(true);
    });
  });

  it('keeps the result of the newest validation when a change replaces a running one', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(approvalChainSchema),
        options: { jsfModify: { fields: approvalChainModify } },
      }),
    );
    TestBed.tick();

    const field = (key: string) =>
      store.fields().find((view) => view.key === key);
    const approved = leafControl(field('approved'));

    approved.setValue('yes', { emitEvent: false });
    const replaced = store.validate();
    approved.setValue('no');

    expect(await replaced).toBeNull();
    expect(await store.submit()).toEqual({ hasErrors: true, values: {} });
    expect(field('step_1')?.control?.value).toBe('');
    expect(field('step_1')?.control?.disabled).toBe(false);
    expect(field('step_5')?.control?.errors).not.toBeNull();
  });

  it('starts a control from the default values object', () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(nameSchema),
        defaultValues: { name: 'Ada' },
      }),
    );
    TestBed.tick();

    expect(store.fields()[0]?.control?.value).toBe('Ada');
  });

  it('does not supply invoice defaults to an unrelated form’s dynamic defaults', () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(nameSchema),
        options: {
          jsfModify: {
            fields: {
              name: {
                presentation: {
                  calculateDynamicProperties: (
                    values: Record<string, unknown>,
                  ) => ({
                    default:
                      Object.keys(values).sort().join(',') ||
                      'No supplied defaults',
                  }),
                },
              },
            },
          },
        },
      }),
    );
    TestBed.tick();

    expect(store.rawValues()).toEqual({ name: 'No supplied defaults' });
  });

  it('keeps caller overrides and schema defaults for invoice-named fields in other forms', () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal({
          type: 'object',
          properties: {
            currency: { type: 'string', default: 'EUR' },
            note: { type: 'string', default: 'Payroll note' },
          },
        }),
        defaultValues: { currency: 'USD', note: '' },
      }),
    );
    TestBed.tick();

    expect(store.rawValues()).toEqual({
      currency: 'USD',
      note: 'Payroll note',
    });
  });

  it('starts a control from the values the default values function returns', () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(nameSchema),
        defaultValues: () => ({ name: 'Ada' }),
      }),
    );
    TestBed.tick();

    expect(store.fields()[0]?.control?.value).toBe('Ada');
  });

  it('starts a new schema from the values the default values function returns at that time', () => {
    const schema = signal<Record<string, unknown>>(nameSchema);
    let startingValues = { name: 'Ada' };
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({ schema, defaultValues: () => startingValues }),
    );
    TestBed.tick();

    startingValues = { name: 'Grace' };
    schema.set(nameAndRoleSchema);
    TestBed.tick();

    expect(fieldKeys(store)).toEqual(['name', 'role']);
    expect(store.fields()[0]?.control?.value).toBe('Grace');
  });

  it('starts a schema that arrives later from the values at that time, without calling the default values function while loading', () => {
    const schema = signal<Record<string, unknown> | undefined>(undefined);
    let calls = 0;
    let startingValues = { name: 'Ada' };
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema,
        defaultValues: () => {
          calls++;
          return startingValues;
        },
      }),
    );
    TestBed.tick();

    expect(store.fields()).toEqual([]);
    expect(calls).toBe(0);

    startingValues = { name: 'Grace' };
    schema.set(nameSchema);
    TestBed.tick();

    expect(store.fields()[0]?.control?.value).toBe('Grace');
  });

  it('builds the form for a new schema after the default values function threw', () => {
    const schema = signal<Record<string, unknown>>(nameSchema);
    let ready = false;
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema,
        defaultValues: () => {
          if (!ready) {
            throw new Error('not ready');
          }
          return { name: 'Ada' };
        },
      }),
    );

    expect(() => store.fields()).toThrow('not ready');

    ready = true;
    schema.set(nameAndRoleSchema);
    TestBed.tick();

    expect(fieldKeys(store)).toEqual(['name', 'role']);
    expect(store.fields()[0]?.control?.value).toBe('Ada');
  });

  it('keeps the form when only the values the default values function returns change', () => {
    const startingValues = signal({ name: 'Ada' });
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(nameSchema),
        defaultValues: () => startingValues(),
      }),
    );
    TestBed.tick();
    const name = store.fields()[0]?.control;

    startingValues.set({ name: 'Grace' });
    TestBed.tick();

    expect(store.fields()[0]?.control).toBe(name);
    expect(name?.value).toBe('Ada');
  });

  it('restores display-unit money drafts without dividing by 100 or turning empty fields into 0', async () => {
    const compensationSchema = {
      ...signingBonusSchema,
      properties: {
        ...signingBonusSchema.properties,
        relocation_allowance: money('Relocation allowance'),
        other_allowance: money('Other allowance'),
      },
      'x-jsf-order': [
        ...signingBonusSchema['x-jsf-order'],
        'relocation_allowance',
        'other_allowance',
      ],
    };
    const key = signal('step-1');
    let draft: Record<string, unknown> = {
      annual_gross_salary: '50000',
      has_signing_bonus: 'yes',
      signing_bonus_amount: '5000',
      relocation_allowance: '',
      other_allowance: 'abc',
    };
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(compensationSchema),
        key,
        draftValues: () => draft,
      }),
    );
    TestBed.tick();

    const field = (name: string) =>
      store.fields().find((view) => view.key === name);

    await vi.waitFor(() => {
      TestBed.tick();
      expect(field('signing_bonus_amount')?.control?.value).toBe('5000');
    });
    expect(field('annual_gross_salary')?.control?.value).toBe('50000');
    expect(field('relocation_allowance')?.control?.value).toBe('');
    expect(field('other_allowance')?.control?.value).toBe('abc');

    leafControl(field('other_allowance')).setValue('');
    draft = store.rawValues();
    key.set('step-2');
    TestBed.tick();

    await vi.waitFor(() => {
      TestBed.tick();
      expect(field('signing_bonus_amount')?.control?.value).toBe('5000');
    });
    expect(await store.submit()).toEqual({
      hasErrors: false,
      values: {
        annual_gross_salary: 5000000,
        has_signing_bonus: 'yes',
        signing_bonus_amount: 500000,
      },
    });
  });

  it('keeps cleared draft values over schema defaults while applying defaults when the draft is empty', () => {
    const noteWithDefaultSchema = {
      type: 'object',
      properties: {
        note: { title: 'Note', type: 'string', default: 'Default note' },
      },
    };
    const key = signal('initial');
    let draft: Record<string, unknown> = {};
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(noteWithDefaultSchema),
        key,
        draftValues: () => draft,
      }),
    );
    TestBed.tick();

    expect(store.fields()[0]?.control?.value).toBe('Default note');

    draft = { note: '' };
    key.set('cleared');
    TestBed.tick();

    expect(store.fields()[0]?.control?.value).toBe('');
  });

  it('restores nested fieldset and group-array rows from draft values in display units', async () => {
    const nestedDraftSchema = {
      type: 'object',
      properties: {
        details: {
          title: 'Details',
          type: 'object',
          properties: {
            salary: money('Salary'),
            note: { title: 'Note', type: 'string', default: 'Default note' },
          },
          'x-jsf-presentation': { inputType: 'fieldset' },
        },
        bonuses: {
          title: 'Bonuses',
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            properties: {
              label: { title: 'Label', type: 'string' },
              amount: money('Amount'),
            },
          },
          'x-jsf-presentation': { inputType: 'group-array' },
        },
      },
    };
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(nestedDraftSchema),
        draftValues: () => ({
          details: { salary: '75000', note: '' },
          bonuses: [
            { label: 'Q1', amount: '1200' },
            { label: 'Q2', amount: '' },
          ],
        }),
      }),
    );
    TestBed.tick();

    const details = store.fields().find((view) => view.key === 'details');
    if (details?.kind !== 'fieldset') {
      throw new Error('The details fieldset is not shown');
    }
    expect(
      details?.children.find((child) => child.key === 'details.salary')?.control
        ?.value,
    ).toBe('75000');
    expect(
      details?.children.find((child) => child.key === 'details.note')?.control
        ?.value,
    ).toBe('');

    const bonuses = store.fields().find((view) => view.key === 'bonuses');
    const rows = bonuses?.kind === 'array' ? bonuses.array.rows : [];
    expect(rows).toHaveLength(2);
    expect(
      rows[0]?.fields.map((child) => [child.key, child.control?.value]),
    ).toEqual([
      ['bonuses.0.label', 'Q1'],
      ['bonuses.0.amount', '1200'],
    ]);
    expect(
      rows[1]?.fields.map((child) => [child.key, child.control?.value]),
    ).toEqual([
      ['bonuses.1.label', 'Q2'],
      ['bonuses.1.amount', ''],
    ]);

    expect(await store.submit()).toEqual({
      hasErrors: false,
      values: {
        details: { salary: 7500000 },
        bonuses: [{ label: 'Q1', amount: 120000 }, { label: 'Q2' }],
      },
    });
  });

  it('rebuilds the form from fresh draft values when key changes even with the same schema reference', () => {
    const key = signal('step-a');
    let draft: Record<string, unknown> = { name: 'Ada' };
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(nameSchema),
        key,
        draftValues: () => draft,
      }),
    );
    TestBed.tick();
    const initialControl = store.fields()[0]?.control;
    expect(initialControl?.value).toBe('Ada');

    draft = { name: 'Grace' };
    key.set('step-b');
    TestBed.tick();

    const rebuiltControl = store.fields()[0]?.control;
    expect(rebuiltControl).not.toBe(initialControl);
    expect(rebuiltControl?.value).toBe('Grace');
  });

  it('settles a chain of more than five locked fields without a hardcoded pass limit', async () => {
    const steps = [
      'step_1',
      'step_2',
      'step_3',
      'step_4',
      'step_5',
      'step_6',
      'step_7',
    ];
    const longChainSchema = {
      type: 'object',
      properties: {
        approved: yesNo('Approved?'),
        ...Object.fromEntries(
          steps.map((step) => [step, yesNo(`Approved at ${step}?`)]),
        ),
      },
      required: ['step_7'],
    };
    const longChainModify = Object.fromEntries(
      steps.map((step, index) => [
        step,
        {
          presentation: {
            calculateDynamicProperties: (values: Record<string, unknown>) =>
              values[index === 0 ? 'approved' : steps[index - 1]] === 'yes'
                ? { readOnly: true, default: 'yes' }
                : {},
          },
        },
      ]),
    );
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(longChainSchema),
        options: { jsfModify: { fields: longChainModify } },
      }),
    );
    TestBed.tick();

    const field = (key: string) =>
      store.fields().find((view) => view.key === key);

    leafControl(field('approved')).setValue('yes');

    expect(await store.submit()).toEqual({
      hasErrors: false,
      values: {
        approved: 'yes',
        step_1: 'yes',
        step_2: 'yes',
        step_3: 'yes',
        step_4: 'yes',
        step_5: 'yes',
        step_6: 'yes',
        step_7: 'yes',
      },
    });
    expect(field('step_7')?.meta.disabled).toBe(true);
    expect(field('step_7')?.control?.disabled).toBe(true);
  });

  it('does not force locked defaults on hidden fields or inside hidden fieldsets', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(bonusDetailsSchema),
        defaultValues: {
          has_bonus: 'no',
          details: { note: 'kept' },
        },
        options: {
          jsfModify: {
            fields: {
              details: {
                presentation: {
                  calculateDynamicProperties: (
                    values: Record<string, unknown>,
                  ) => ({ isVisible: values.has_bonus === 'yes' }),
                },
              },
              'details.note': {
                presentation: {
                  calculateDynamicProperties: () => ({
                    readOnly: true,
                    default: 'FORCED',
                  }),
                },
              },
            },
          },
        },
      }),
    );
    TestBed.tick();

    await store.validate();
    TestBed.tick();

    expect(fieldKeys(store)).toEqual(['has_bonus']);
    expect(store.rawValues()).toEqual({
      has_bonus: 'no',
      details: { note: 'kept' },
    });

    leafControl(
      store.fields().find((view) => view.key === 'has_bonus'),
    ).setValue('yes');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(fieldKeys(store)).toEqual(['has_bonus', 'details']);
      expect(store.rawValues()).toEqual({
        has_bonus: 'yes',
        details: { note: 'FORCED' },
      });
    });
  });

  it('emits control.valueChanges once without marking a forced control dirty or touched', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(currencySchema),
        options: { jsfModify: { fields: companyCurrencyModify } },
      }),
    );
    TestBed.tick();
    await store.validate();
    TestBed.tick();

    const field = (key: string) =>
      store.fields().find((view) => view.key === key);
    const currencyControl = field('currency')?.control;
    expect(currencyControl?.dirty).toBe(false);
    expect(currencyControl?.touched).toBe(false);

    const emitted: unknown[] = [];
    const sub = currencyControl?.valueChanges.subscribe((value) => {
      emitted.push(value);
    });

    leafControl(field('use_company_currency')).setValue('yes');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(currencyControl?.value).toBe('EUR');
    });
    sub?.unsubscribe();

    expect(emitted).toEqual(['EUR']);
    expect(currencyControl?.dirty).toBe(false);
    expect(currencyControl?.touched).toBe(false);
    expect(currencyControl?.disabled).toBe(true);
  });

  it('leaves a locked control pristine when its initial value already matches the forced default', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(fixedCurrencySchema),
      }),
    );
    TestBed.tick();
    await store.validate();
    TestBed.tick();

    const control = store.fields()[0]?.control;
    expect(control?.value).toBe('EUR');
    expect(control?.dirty).toBe(false);
  });

  it('stops a cyclic locked default cascade gracefully with a dev warning', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const store = TestBed.runInInjectionContext(() =>
        createFormStore({
          schema: signal(nameAndRoleSchema),
          defaultValues: { name: 'a', role: 'a' },
          options: {
            jsfModify: {
              fields: {
                name: {
                  presentation: {
                    calculateDynamicProperties: (
                      values: Record<string, unknown>,
                    ) => ({
                      readOnly: true,
                      default: values.role === 'b' ? 'a' : 'b',
                    }),
                  },
                },
                role: {
                  presentation: {
                    calculateDynamicProperties: (
                      values: Record<string, unknown>,
                    ) => ({
                      readOnly: true,
                      default: values.name === 'b' ? 'b' : 'a',
                    }),
                  },
                },
              },
            },
          },
        }),
      );
      TestBed.tick();

      const errors = await store.validate();

      expect(errors).toEqual({});
      expect(warnSpy).toHaveBeenCalledWith(
        'Form did not settle after 3 validation passes. Check for cyclic locked defaults.',
      );
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('settles to the latest forced values when submit races with validate or valueChanges', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(currencySchema),
        defaultValues: { use_company_currency: 'no', currency: 'USD' },
        options: { jsfModify: { fields: companyCurrencyModify } },
      }),
    );
    TestBed.tick();
    await store.validate();
    TestBed.tick();

    const field = (key: string) =>
      store.fields().find((view) => view.key === key);

    leafControl(field('use_company_currency')).setValue('yes', {
      emitEvent: false,
    });
    const submitPromise = store.submit();
    const validatePromise = store.validate();

    const [submitted] = await Promise.all([submitPromise, validatePromise]);
    TestBed.tick();

    expect(submitted).toEqual({
      hasErrors: false,
      values: { use_company_currency: 'yes', currency: 'EUR' },
    });
    expect(field('currency')?.control?.value).toBe('EUR');
    expect(field('currency')?.control?.disabled).toBe(true);
  });

  it('finishes settling and validating the submitted snapshot when the schema is cleared mid-submit', async () => {
    const schema = signal<Record<string, unknown> | undefined>(currencySchema);
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema,
        defaultValues: { use_company_currency: 'yes', currency: 'USD' },
        options: { jsfModify: { fields: companyCurrencyModify } },
      }),
    );
    TestBed.tick();

    const validSubmit = store.submit();
    schema.set(undefined);
    TestBed.tick();

    expect(await validSubmit).toEqual({
      hasErrors: false,
      values: { use_company_currency: 'yes', currency: 'EUR' },
    });

    schema.set({
      ...nameSchema,
      required: ['name'],
    });
    TestBed.tick();

    const invalidSubmit = store.submit();
    schema.set(undefined);
    TestBed.tick();

    expect(await invalidSubmit).toEqual({ hasErrors: true, values: {} });
  });

  it('preserves a FormArray server error when a child row control is forced or toggled disabled', async () => {
    const arrayRowLockSchema = {
      type: 'object',
      properties: {
        lock_currency: yesNo('Lock currency?'),
        items: {
          title: 'Items',
          type: 'array',
          minItems: 1,
          'x-jsf-presentation': { inputType: 'group-array' },
          items: {
            type: 'object',
            properties: {
              label: { title: 'Label', type: 'string' },
              currency: { title: 'Currency', type: 'string' },
            },
          },
        },
      },
      if: {
        properties: { lock_currency: { const: 'yes' } },
        required: ['lock_currency'],
      },
      then: {
        properties: {
          items: {
            items: {
              properties: {
                currency: { readOnly: true, default: 'EUR' },
              },
            },
          },
        },
      },
    };
    const { store, arrayState } = TestBed.runInInjectionContext(() => {
      const store = createFormStore({
        schema: signal(arrayRowLockSchema),
        defaultValues: {
          lock_currency: 'no',
          items: [{ label: 'Bonus', currency: 'USD' }],
        },
      });
      const arrayControl = computed(
        () =>
          store.fields().find((view) => view.key === 'items')?.control ?? null,
      );
      return { store, arrayState: controlState(arrayControl) };
    });
    TestBed.tick();
    await store.validate();
    TestBed.tick();

    const serverError = {
      field: 'items',
      messages: ['Too few items'],
      userFriendlyLabel: 'Items',
    };
    const isShown = await applyServerError(store, serverError);
    TestBed.tick();

    const itemsView = () => store.fields().find((view) => view.key === 'items');
    const currencyControl = () => {
      const view = itemsView();
      const field =
        view?.kind === 'array'
          ? view.array.rows[0]?.fields.find(
              (field) => field.key === 'items.0.currency',
            )
          : undefined;
      return field?.kind === 'leaf' ? field.control : undefined;
    };

    expect(itemsView()?.control?.errors?.[SERVER_ERROR]).toBe('Too few items');
    expect(arrayState().error).toBe('Too few items');
    expect(isShown?.(serverError)).toBe(true);

    leafControl(
      store.fields().find((view) => view.key === 'lock_currency'),
    ).setValue('yes');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(currencyControl()?.value).toBe('EUR');
      expect(currencyControl()?.disabled).toBe(true);
    });

    expect(itemsView()?.control?.errors?.[SERVER_ERROR]).toBe('Too few items');
    expect(arrayState().error).toBe('Too few items');
    expect(isShown?.(serverError)).toBe(true);

    leafControl(
      store.fields().find((view) => view.key === 'lock_currency'),
    ).setValue('no');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(currencyControl()?.disabled).toBe(false);
    });

    expect(itemsView()?.control?.errors?.[SERVER_ERROR]).toBe('Too few items');
    expect(arrayState().error).toBe('Too few items');
    expect(isShown?.(serverError)).toBe(true);

    leafControl(
      store.fields().find((view) => view.key === 'lock_currency'),
    ).setValue('yes', { emitEvent: false });
    currencyControl()?.setValue('USD', { emitEvent: false });

    const submission = await store.submit({ trackServerErrors: true });
    expect(submission.values.items).toEqual([
      { label: 'Bonus', currency: 'EUR' },
    ]);
    expect(submission.showServerErrors?.([serverError])?.(serverError)).toBe(
      true,
    );
    expect(itemsView()?.control?.errors?.[SERVER_ERROR]).toBe('Too few items');
  });

  it('preserves the outer array error and interaction state when a nested array locks and unlocks', async () => {
    const schema = signal({
      type: 'object',
      'x-rmt-meta': { jsfVersion: '1' },
      properties: {
        lock_details: yesNo('Lock details?'),
        items: {
          type: 'array',
          'x-jsf-presentation': { inputType: 'group-array' },
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              details: {
                type: 'array',
                'x-jsf-presentation': { inputType: 'group-array' },
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    code: { type: 'string', readOnly: true },
                  },
                },
              },
            },
          },
        },
      },
      if: { properties: { lock_details: { const: 'yes' } } },
      then: {
        properties: {
          items: { items: { properties: { details: { readOnly: true } } } },
        },
      },
    });
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema,
        defaultValues: {
          lock_details: 'no',
          items: [{ label: 'Bonus', details: [{ name: 'Choice', code: 'A' }] }],
        },
      }),
    );
    const errors = ['items', 'items.0.details', 'items.0.details.0.name'].map(
      (field) => ({
        field,
        messages: ['Check this value'],
        userFriendlyLabel: field,
      }),
    );
    const submission = await store.submit({ trackServerErrors: true });
    const isShown = submission.showServerErrors?.(errors);
    expect(errors.map((error) => isShown?.(error))).toEqual([true, true, true]);

    const items = arrayField(
      store.fields().find((view) => view.key === 'items'),
    );
    const details = arrayField(
      items.array.rows[0].fields.find((view) => view.key === 'items.0.details'),
    );
    const name = details.control.get('0.name');
    const code = details.control.get('0.code');
    const lock = leafControl(
      store.fields().find((view) => view.key === 'lock_details'),
    );
    details.control.markAsDirty();
    lock.setValue('yes');
    await store.validate();

    expect(details.control.disabled).toBe(true);
    expect(name?.disabled).toBe(true);
    expect(items.control.value).toEqual([{ label: 'Bonus' }]);
    expect(errors.map((error) => isShown?.(error))).toEqual([
      true,
      false,
      false,
    ]);
    expect(items.control.errors?.[SERVER_ERROR]).toBe('Check this value');
    expect(details.control.errors?.[SERVER_ERROR]).toBeUndefined();

    lock.setValue('no');
    await store.validate();

    expect(details.control.enabled).toBe(true);
    expect(name?.enabled).toBe(true);
    expect(code?.disabled).toBe(true);
    expect(items.control.value).toEqual([
      { label: 'Bonus', details: [{ name: 'Choice' }] },
    ]);
    expect(details.control.dirty).toBe(true);
    expect(details.control.touched).toBe(true);
    expect(name?.touched).toBe(true);
    expect(items.control.errors?.[SERVER_ERROR]).toBe('Check this value');
    expect(details.control.errors?.[SERVER_ERROR]).toBeUndefined();
    expect(name?.errors?.[SERVER_ERROR]).toBeUndefined();
  });

  it('groups flat fieldset fields visually while keeping FormGroup controls and submitted values flat', async () => {
    const flatFieldsetSchema = {
      type: 'object',
      properties: {
        first_name: { title: 'First name', type: 'string' },
        annual_gross_salary: money('Annual gross salary'),
        job_title: { title: 'Job title', type: 'string' },
        bonus_amount: money('Bonus amount'),
      },
      required: ['first_name', 'annual_gross_salary'],
      'x-jsf-order': [
        'first_name',
        'annual_gross_salary',
        'job_title',
        'bonus_amount',
      ],
      'x-jsf-fieldsets': {
        compensation: {
          title: 'Compensation',
          description: 'Salary and bonus.',
          propertiesByName: ['annual_gross_salary', 'bonus_amount'],
        },
      },
    };
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({ schema: signal(flatFieldsetSchema) }),
    );
    TestBed.tick();

    expect(store.fields().map((view) => [view.key, view.meta.type])).toEqual([
      ['first_name', 'text'],
      ['fieldset-flat:compensation', 'fieldset-flat'],
      ['job_title', 'text'],
    ]);

    const firstName = leafControl(store.fields()[0]);
    const compensation = fieldsetField(store.fields()[1]);
    expect(compensation.control).toBeNull();
    expect(compensation.meta).toMatchObject({
      type: 'fieldset-flat',
      label: 'Compensation',
      description: 'Salary and bonus.',
    });
    expect(compensation.children.map((child) => child.key)).toEqual([
      'annual_gross_salary',
      'bonus_amount',
    ]);

    const salary = leafControl(compensation.children[0]);
    const bonus = leafControl(compensation.children[1]);
    const rootGroup = firstName.parent;
    expect(rootGroup).toBeInstanceOf(FormGroup);
    expect(salary.parent).toBe(rootGroup);
    expect(bonus.parent).toBe(rootGroup);
    expect((rootGroup as FormGroup).controls.compensation).toBeUndefined();

    firstName.setValue('Ada');
    salary.setValue('60000');
    bonus.setValue('2500');

    expect(store.rawValues()).toEqual({
      first_name: 'Ada',
      annual_gross_salary: '60000',
      job_title: '',
      bonus_amount: '2500',
    });
    expect(await store.parse()).toEqual({
      first_name: 'Ada',
      annual_gross_salary: 6000000,
      bonus_amount: 250000,
    });
    expect(await store.submit()).toEqual({
      hasErrors: false,
      values: {
        first_name: 'Ada',
        annual_gross_salary: 6000000,
        bonus_amount: 250000,
      },
    });
  });

  it('restores flat draft values, validates, applies server errors, and locks defaults inside flat fieldsets', async () => {
    const flatFieldsetSchema = {
      type: 'object',
      'x-rmt-meta': { jsfVersion: '1' },
      properties: {
        show_compensation: yesNo('Include compensation?'),
        annual_gross_salary: money('Annual gross salary'),
        currency: {
          title: 'Currency',
          type: 'string',
          const: 'EUR',
          default: 'EUR',
        },
        locked_note: {
          title: 'Locked note',
          type: 'string',
          default: 'Standard',
          readOnly: true,
        },
      },
      required: ['show_compensation', 'annual_gross_salary'],
      'x-jsf-order': [
        'show_compensation',
        'annual_gross_salary',
        'currency',
        'locked_note',
      ],
      allOf: [
        {
          if: {
            properties: { show_compensation: { const: 'no' } },
            required: ['show_compensation'],
          },
          then: {
            properties: {
              annual_gross_salary: false,
              currency: false,
              locked_note: false,
            },
          },
        },
      ],
      'x-rmt-flatFieldsets': {
        compensation: {
          title: 'Compensation',
          propertiesByName: ['annual_gross_salary', 'currency', 'locked_note'],
        },
      },
    };
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(flatFieldsetSchema),
        draftValues: () => ({
          show_compensation: 'yes',
          annual_gross_salary: '50000',
          currency: 'USD',
          locked_note: 'Changed',
        }),
      }),
    );
    TestBed.tick();

    const compensation = () => {
      const view = store
        .fields()
        .find((field) => field.key === 'fieldset-flat:compensation');
      return view?.kind === 'flat-fieldset' ? view : undefined;
    };
    const salary = () =>
      compensation()?.children.find(
        (child) => child.key === 'annual_gross_salary',
      );
    const currency = () =>
      compensation()?.children.find((child) => child.key === 'currency');
    const lockedNote = () =>
      compensation()?.children.find((child) => child.key === 'locked_note');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(currency()?.control?.value).toBe('EUR');
      expect(lockedNote()?.control?.value).toBe('Standard');
      expect(lockedNote()?.control?.disabled).toBe(true);
    });

    expect(salary()?.control?.value).toBe('50000');
    expect(currency()?.meta.type).toBe('forced-value');

    const salaryError = {
      field: 'annual_gross_salary',
      messages: ['Must be above minimum'],
      userFriendlyLabel: 'Annual gross salary',
    };
    const isShown = await applyServerError(store, salaryError);
    expect(isShown?.(salaryError)).toBe(true);
    expect(salary()?.control?.errors?.server).toBe('Must be above minimum');

    leafControl(salary()).setValue('');
    expect(await store.submit()).toEqual({ hasErrors: true, values: {} });
    expect(salary()?.control?.errors?.engine).toBeTruthy();

    leafControl(
      store.fields().find((view) => view.key === 'show_compensation'),
    ).setValue('no');
    await vi.waitFor(() => {
      TestBed.tick();
      expect(compensation()).toBeUndefined();
    });

    leafControl(
      store.fields().find((view) => view.key === 'show_compensation'),
    ).setValue('yes');
    await vi.waitFor(() => {
      TestBed.tick();
      expect(compensation()?.children.map((child) => child.key)).toEqual([
        'annual_gross_salary',
        'currency',
        'locked_note',
      ]);
    });
  });

  it('keeps a flat fieldset and its child distinct when they share the same name', async () => {
    const sameNameSchema = {
      type: 'object',
      properties: {
        seniority_date: { title: 'Start date', type: 'string' },
      },
      'x-jsf-fieldsets': {
        seniority_date: {
          title: 'Seniority date',
          propertiesByName: ['seniority_date'],
        },
      },
    };
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({ schema: signal(sameNameSchema) }),
    );
    TestBed.tick();

    const group = fieldsetField(store.fields()[0]);
    expect(group.key).toBe('fieldset-flat:seniority_date');
    expect(group.meta.type).toBe('fieldset-flat');
    expect(group.meta.label).toBe('Seniority date');
    expect(group.control).toBeNull();

    const [child] = group.children;
    expect(child?.key).toBe('seniority_date');
    expect(child?.meta.type).toBe('text');
    expect(child?.meta.label).toBe('Start date');
    leafControl(child).setValue('2025-01-15');

    expect(await store.submit()).toEqual({
      hasErrors: false,
      values: { seniority_date: '2025-01-15' },
    });
  });

  it('renders a fieldset-flat through FieldOutlet using the partner fieldset-flat component', () => {
    withFieldOutletJitMetadata(() => {
      @Component({
        selector: 'test-text-field',
        template: `<span class="field-label">{{ meta().label }}</span>`,
      })
      class TestTextField extends LeafFieldComponent {}

      @Component({
        selector: 'test-flat-fieldset',
        imports: [FieldOutlet],
        template: `
          <fieldset class="flat-fieldset">
            <legend>{{ meta().label }}</legend>
            @for (child of children(); track child.key) {
              <rf-field [view]="child" />
            }
          </fieldset>
        `,
      })
      class TestFlatFieldset extends FieldsetComponent {}

      @Component({
        selector: 'test-host',
        imports: [FieldOutlet],
        template: `
          @for (view of store.fields(); track view.key) {
            <rf-field [view]="view" />
          }
        `,
      })
      class TestHost {
        readonly store = createFormStore({
          schema: signal({
            type: 'object',
            properties: {
              annual_gross_salary: {
                title: 'Annual gross salary',
                type: 'string',
              },
              bonus_amount: { title: 'Bonus amount', type: 'string' },
            },
            'x-jsf-fieldsets': {
              compensation: {
                title: 'Compensation',
                propertiesByName: ['annual_gross_salary', 'bonus_amount'],
              },
            },
          }),
        });
      }

      TestBed.overrideProvider(FIELD_COMPONENTS, {
        useValue: {
          text: TestTextField,
          'fieldset-flat': TestFlatFieldset,
        },
      });
      const fixture = TestBed.createComponent(TestHost);
      fixture.detectChanges();

      const element = fixture.nativeElement as HTMLElement;
      expect(
        element.querySelector('fieldset.flat-fieldset legend')?.textContent,
      ).toBe('Compensation');
      expect(
        Array.from(element.querySelectorAll('.field-label')).map(
          (node) => node.textContent,
        ),
      ).toEqual(['Annual gross salary', 'Bonus amount']);
    });
  });

  it('gives a flat fieldset a distinct key from a top-level sibling field with the same name', async () => {
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      let hostStore!: ReturnType<typeof createFormStore>;
      withFieldOutletJitMetadata(() => {
        @Component({
          selector: 'test-sibling-text-field',
          template: `<span class="field-label">{{ meta().label }}</span>`,
        })
        class TestSiblingTextField extends LeafFieldComponent {}

        @Component({
          selector: 'test-sibling-flat-fieldset',
          imports: [FieldOutlet],
          template: `
            <fieldset class="flat-fieldset">
              <legend>{{ meta().label }}</legend>
              @for (child of children(); track child.key) {
                <rf-field [view]="child" />
              }
            </fieldset>
          `,
        })
        class TestSiblingFlatFieldset extends FieldsetComponent {}

        @Component({
          selector: 'test-sibling-host',
          imports: [FieldOutlet],
          template: `
            @for (view of store.fields(); track view.key) {
              <rf-field [view]="view" />
            }
          `,
        })
        class TestSiblingHost {
          readonly store = createFormStore({
            schema: signal({
              type: 'object',
              properties: {
                compensation: { title: 'Compensation summary', type: 'string' },
                annual_gross_salary: {
                  title: 'Annual gross salary',
                  type: 'string',
                },
              },
              'x-jsf-order': ['compensation', 'annual_gross_salary'],
              'x-jsf-fieldsets': {
                compensation: {
                  title: 'Compensation',
                  propertiesByName: ['annual_gross_salary'],
                },
              },
            }),
          });
        }

        TestBed.overrideProvider(FIELD_COMPONENTS, {
          useValue: {
            text: TestSiblingTextField,
            'fieldset-flat': TestSiblingFlatFieldset,
          },
        });
        const fixture = TestBed.createComponent(TestSiblingHost);
        fixture.detectChanges();
        hostStore = fixture.componentInstance.store;

        expect(
          hostStore.fields().map((view) => [view.key, view.meta.type]),
        ).toEqual([
          ['compensation', 'text'],
          ['fieldset-flat:compensation', 'fieldset-flat'],
        ]);
        expect(
          fieldsetField(hostStore.fields()[1]).children.map(
            (child) => child.key,
          ),
        ).toEqual(['annual_gross_salary']);

        const element = fixture.nativeElement as HTMLElement;
        expect(
          element.querySelector('fieldset.flat-fieldset legend')?.textContent,
        ).toBe('Compensation');
        expect(
          Array.from(element.querySelectorAll('.field-label')).map(
            (node) => node.textContent,
          ),
        ).toEqual(['Compensation summary', 'Annual gross salary']);
        expect(consoleWarn).not.toHaveBeenCalledWith(
          expect.stringContaining('NG0955'),
        );
      });

      leafControl(hostStore.fields()[0]).setValue('Competitive');
      leafControl(fieldsetField(hostStore.fields()[1]).children[0]).setValue(
        '80000',
      );

      expect(await hostStore.submit()).toEqual({
        hasErrors: false,
        values: {
          compensation: 'Competitive',
          annual_gross_salary: '80000',
        },
      });
    } finally {
      consoleWarn.mockRestore();
    }
  });

  it('omits a flat fieldset whose only visible child is a silent forced-value field while keeping its forced value in the form and payload', async () => {
    const silentForcedFieldsetSchema = {
      type: 'object',
      'x-rmt-meta': { jsfVersion: '1' },
      properties: {
        name: { title: 'Name', type: 'string' },
        currency: {
          title: 'Currency',
          type: 'string',
          const: 'EUR',
          default: 'EUR',
        },
      },
      'x-jsf-fieldsets': {
        compensation: {
          title: 'Compensation',
          propertiesByName: ['currency'],
        },
      },
    };
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(silentForcedFieldsetSchema),
        defaultValues: { name: 'Ada', currency: 'USD' },
      }),
    );
    TestBed.tick();

    expect(store.fields().map((view) => view.key)).toEqual(['name']);
    await vi.waitFor(() => {
      TestBed.tick();
      expect(store.rawValues()).toEqual({ name: 'Ada', currency: 'EUR' });
    });
    expect(await store.submit()).toEqual({
      hasErrors: false,
      values: { name: 'Ada', currency: 'EUR' },
    });
  });

  it('keeps a flat fieldset visible when its forced-value child has a description or statement', () => {
    const visibleForcedFieldsetSchema = {
      type: 'object',
      'x-rmt-meta': { jsfVersion: '1' },
      properties: {
        currency: {
          title: 'Currency',
          type: 'string',
          const: 'EUR',
          default: 'EUR',
          description: 'Paid in EUR',
        },
        pay_frequency: {
          title: 'Pay frequency',
          type: 'string',
          const: 'monthly',
          default: 'monthly',
          'x-jsf-presentation': {
            statement: { title: 'Monthly payroll' },
          },
        },
      },
      'x-jsf-fieldsets': {
        by_description: {
          title: 'Currency',
          propertiesByName: ['currency'],
        },
        by_statement: {
          title: 'Pay frequency',
          propertiesByName: ['pay_frequency'],
        },
      },
    };
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({ schema: signal(visibleForcedFieldsetSchema) }),
    );
    TestBed.tick();

    expect(store.fields().map((view) => view.key)).toEqual([
      'fieldset-flat:by_description',
      'fieldset-flat:by_statement',
    ]);
    expect(fieldsetField(store.fields()[0]).children[0]?.meta).toMatchObject({
      type: 'forced-value',
      description: 'Paid in EUR',
    });
    expect(fieldsetField(store.fields()[1]).children[0]?.meta).toMatchObject({
      type: 'forced-value',
      statement: { title: 'Monthly payroll', description: null },
    });
  });

  it('omits a flat fieldset whose only child is an empty nested fieldset and shows it once the nested fieldset has content', async () => {
    const nestedFieldsetSchema = {
      ...bonusDetailsSchema,
      'x-jsf-fieldsets': {
        extra_section: {
          title: 'Extra section',
          propertiesByName: ['details'],
        },
      },
    };
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(nestedFieldsetSchema),
        options: {
          jsfModify: {
            fields: {
              'details.note': {
                presentation: {
                  calculateDynamicProperties: (
                    values: Record<string, unknown>,
                  ) => ({ isVisible: values.has_bonus === 'yes' }),
                },
              },
            },
          },
        },
      }),
    );
    TestBed.tick();

    expect(fieldKeys(store)).toEqual(['has_bonus']);

    leafControl(
      store.fields().find((field) => field.key === 'has_bonus'),
    ).setValue('yes');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(fieldKeys(store)).toEqual([
        'has_bonus',
        'fieldset-flat:extra_section',
      ]);
      expect(
        fieldsetField(
          fieldsetField(store.fields()[1]).children[0],
        ).children.map((child) => child.key),
      ).toEqual(['details.note']);
    });
  });

  it('presents each flat field once and keeps validation and server errors on its flat path', async () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(flatFieldsetSchema),
        defaultValues: flatFieldsetInitialValues,
      }),
    );
    TestBed.tick();

    await store.validate();
    const details = () => fieldsetField(store.fields()[3]);
    expect(fieldKeys(store)).toEqual([
      'show_note',
      'details',
      'fieldset-flat:details',
      'fieldset-flat:details',
      'fieldset-flat:other_details',
    ]);
    expect(leafControl(store.fields()[1]).value).toBe('ABC');
    expect(store.fields()[2].path).toBe('fieldset-flat:details');
    expect(leafControl(store.fields()[2]).value).toBe('XYZ');
    expect(details().meta.description).toBe(flatFieldsetDescription);
    expect(details().children).toEqual([]);
    expect(details().control).toBeNull();

    leafControl(store.fields()[0]).setValue('yes');
    expect(await store.submit()).toEqual({ hasErrors: true, values: {} });
    expect(
      details().children.map((child) => [child.key, child.meta.type]),
    ).toEqual([
      ['note', 'text'],
      ['currency', 'forced-value'],
    ]);
    expect(
      fieldsetField(store.fields()[4]).children.map((child) => child.key),
    ).toEqual(['other']);
    expect(
      fieldsetField(store.fields()[5]).children.map((child) => child.key),
    ).toEqual(['extra_note']);
    const note = leafControl(details().children[0]);
    expect(note.errors?.engine).toBeTruthy();

    note.setValue(flatFieldsetExpectedPayload.note);
    const submission = await store.submit({ trackServerErrors: true });
    expect(submission).toMatchObject({
      hasErrors: false,
      values: flatFieldsetExpectedPayload,
    });

    submission.showServerErrors?.(
      toSubmitError(flatFieldsetRequestError).fieldErrors,
    );
    expect(note.errors?.server).toBe(flatFieldsetErrorMessage);
  });

  it('keeps a flat fieldset visible when its only child is a hidden field with a statement', () => {
    const statementFlatFieldsetSchema = {
      type: 'object',
      properties: {
        notice: {
          type: 'string',
          'x-jsf-presentation': {
            inputType: 'hidden',
            statement: { title: 'Heads up', description: 'Read carefully.' },
          },
        },
      },
      'x-jsf-fieldsets': {
        notices: {
          title: 'Notices',
          propertiesByName: ['notice'],
        },
      },
    };
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({ schema: signal(statementFlatFieldsetSchema) }),
    );
    TestBed.tick();

    expect(fieldKeys(store)).toEqual(['fieldset-flat:notices']);
    const notices = fieldsetField(store.fields()[0]);
    expect(notices.children).toHaveLength(1);
    expect(notices.children[0]?.meta).toMatchObject({
      type: 'statement',
      statement: { title: 'Heads up', description: 'Read carefully.' },
    });
  });
});

it('groups a multi-country control visually without adding a path or changing what gets submitted', async () => {
  const store = TestBed.runInInjectionContext(() =>
    createFormStore({
      schema: signal({
        type: 'object',
        'x-rmt-flatFieldsets': {
          address: {
            title: 'Address',
            description: 'Where the employee will work',
            propertiesByName: ['countries'],
          },
        },
        properties: {
          countries: {
            title: 'Countries',
            type: 'array',
            items: { type: 'string', enum: ['France'] },
            'x-jsf-presentation': {
              inputType: 'countries',
              options: [{ label: 'France', value: 'France' }],
            },
          },
        },
      }),
    }),
  );
  TestBed.tick();

  const [view] = store.fields();
  if (view?.kind !== 'flat-fieldset') {
    throw new Error('The flat fieldset is not shown');
  }
  const [countries] = view.children;
  const control = leafControl(countries);
  expect(view.path).toBeNull();
  expect(view.meta.description).toBe('Where the employee will work');
  expect(countries.path).toBe('countries');
  expect(control.value).toEqual([]);
  expect(await store.submit()).toEqual({ hasErrors: false, values: {} });
  control.setValue(['France']);
  expect(await store.submit()).toEqual({
    hasErrors: false,
    values: { countries: ['France'] },
  });
  control.patchValue([], { emitEvent: false });
  expect(control.pristine).toBe(true);
  expect(await store.parse()).toEqual({ countries: [] });
  expect(await store.submit()).toEqual({
    hasErrors: false,
    values: { countries: [] },
  });
  control.reset();
  expect(await store.parse()).toEqual({});

  control.reset([]);
  expect(await store.submit()).toEqual({
    hasErrors: false,
    values: { countries: [] },
  });
  control.parent?.reset({}, { emitEvent: false });
  expect(await store.parse()).toEqual({});
  control.parent?.reset(
    { countries: { value: [], disabled: false } },
    { emitEvent: false },
  );
  expect(await store.parse()).toEqual({ countries: [] });
});

it.each(['pristine change', 'value change'] as const)(
  'submits a silent picker clear written on %s during reset',
  async (resetEvent) => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal({
          type: 'object',
          properties: {
            countries: {
              title: 'Countries',
              type: 'array',
              items: { type: 'string', enum: ['France'] },
              'x-jsf-presentation': {
                inputType: 'countries',
                options: [{ label: 'France', value: 'France' }],
              },
            },
          },
        }),
      }),
    );
    const control = leafControl(store.fields()[0]);
    control.setValue(['France']);
    control.markAsDirty();
    const clearPicker = () =>
      control.setValue(control.defaultValue, { emitEvent: false });
    const subscription =
      resetEvent === 'pristine change'
        ? control.events.subscribe((event) => {
            if (event instanceof PristineChangeEvent && event.pristine) {
              clearPicker();
            }
          })
        : control.valueChanges.subscribe(clearPicker);
    control.reset();
    subscription.unsubscribe();

    expect(await store.submit()).toEqual({
      hasErrors: false,
      values: { countries: [] },
    });
  },
);

it('submits an empty selection after a multiple-select value accessor clears it', async () => {
  const store = TestBed.runInInjectionContext(() =>
    createFormStore({
      schema: signal({
        type: 'object',
        properties: {
          countries: {
            title: 'Countries',
            type: 'array',
            items: { type: 'string', enum: ['France'] },
            'x-jsf-presentation': {
              inputType: 'countries',
              options: [{ label: 'France', value: 'France' }],
            },
          },
        },
      }),
    }),
  );
  const control = leafControl(store.fields()[0]);

  @Component({
    imports: [ReactiveFormsModule],
    template: `<select multiple [formControl]="control">
      <option value="France">France</option>
    </select>`,
  })
  class PickerHost {
    readonly control: FormControl<unknown> = control;
  }

  const fixture = TestBed.createComponent(PickerHost);
  fixture.detectChanges();
  const select = (fixture.nativeElement as HTMLElement).querySelector(
    'select',
  )!;
  expect(await store.parse()).toEqual({});
  await userEvent.selectOptions(select, 'France');
  await userEvent.deselectOptions(select, 'France');
  control.markAsPristine();
  expect(await store.submit()).toEqual({
    hasErrors: false,
    values: { countries: [] },
  });
});

it('keeps a nullable locked country picker array-valued after validation and reset', async () => {
  const store = TestBed.runInInjectionContext(() =>
    createFormStore({
      schema: signal({
        type: 'object',
        properties: {
          countries: {
            title: 'Countries',
            type: ['array', 'null'],
            items: { type: 'string', enum: ['France'] },
            readOnly: true,
            default: null,
            'x-jsf-presentation': {
              inputType: 'countries',
              options: [{ label: 'France', value: 'France' }],
            },
          },
        },
      }),
    }),
  );
  TestBed.tick();

  const control = leafControl(store.fields()[0]);
  expect(control.value).toEqual([]);
  await store.validate();
  expect(control.value).toEqual([]);

  control.reset();
  expect(control.value).toEqual([]);
  await store.validate();
  expect(control.value).toEqual([]);
});

it('keeps a nested picker clear across schema refresh, draft rebuild and row reorder while omitting untouched pickers', async () => {
  const key = signal(0);
  let draft = {};
  const schema = signal({
    type: 'object',
    'x-rmt-meta': { jsfVersion: '1' },
    properties: {
      items: {
        title: 'Items',
        type: 'array',
        minItems: 1,
        'x-jsf-presentation': { inputType: 'group-array' },
        items: {
          type: 'object',
          properties: {
            details: {
              title: 'Details',
              type: 'object',
              'x-jsf-presentation': { inputType: 'fieldset' },
              properties: {
                colors: {
                  title: 'Colors',
                  type: 'array',
                  uniqueItems: true,
                  items: {
                    type: 'string',
                    oneOf: [
                      { const: 'red', title: 'Red' },
                      { const: 'blue', title: 'Blue' },
                    ],
                  },
                  'x-jsf-presentation': { inputType: 'select', multiple: true },
                },
              },
            },
            name: { title: 'Name', type: 'string', default: '' },
          },
        },
      },
    },
  });
  const store = TestBed.runInInjectionContext(() =>
    createFormStore({ schema, key, draftValues: () => draft }),
  );
  TestBed.tick();
  const items = () => {
    const [view] = store.fields();
    if (view?.kind !== 'array') {
      throw new Error('The items array is not shown');
    }
    return view.array;
  };

  items().add();

  const picker = () =>
    leafControl(
      fieldsetField(
        items().rows[1].fields.find((field) => field.meta.name === 'details'),
      ).children[0],
    );
  expect(picker().value).toEqual([]);
  schema.update((current) => ({ ...current }));
  expect(await store.submit()).toEqual({
    hasErrors: false,
    values: { items: [{}, {}] },
  });

  picker().setValue(['blue']);
  picker().setValue([]);
  schema.update((current) => ({ ...current }));
  expect(await store.submit()).toEqual({
    hasErrors: false,
    values: { items: [{}, { details: { colors: [] } }] },
  });

  draft = store.rawValues();
  key.set(1);
  expect(await store.submit()).toEqual({
    hasErrors: false,
    values: { items: [{}, { details: { colors: [] } }] },
  });
  items().add();
  items().rows[0].remove();
  expect(await store.submit()).toEqual({
    hasErrors: false,
    values: { items: [{ details: { colors: [] } }, {}] },
  });

  const array = arrayField(store.fields()[0]).control;
  const moved = array.at(1);
  array.removeAt(1);
  array.insert(0, moved);
  expect(await store.submit()).toEqual({
    hasErrors: false,
    values: { items: [{}, { details: { colors: [] } }] },
  });
});
