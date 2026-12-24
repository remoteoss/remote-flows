import '@angular/compiler';
import {
  computed,
  provideZonelessChangeDetection,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
// oxlint-disable-next-line no-restricted-imports -- Angular tests build real engine descriptors directly; this package has no useHeadlessForm wrapper.
import { createHeadlessForm } from '@remoteoss/remote-flows-core';
import { controlState, SERVER_ERROR } from './control-state';
import { createFormStore } from './form-store';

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
        const view = store.fields()[0]?.array;
        if (!view) {
          throw new Error('The inventions array is not shown');
        }
        return view;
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

      addedRow.fields[0].control?.setValue('Clockwork kite');
      addedRow.fields[1].control?.setValue('48.25');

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

      array().rows[0].fields[0].control?.setValue('');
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

    const rows = store.fields()[0].array?.rows;
    if (!rows) {
      throw new Error('The inventions array is not shown');
    }
    const secondRow = rows[1].id;
    const removeFirstRow = rows[0].remove;

    removeFirstRow();
    expect(store.fields()[0].array?.rows[0].canRemove).toBe(true);
    removeFirstRow();

    expect(store.fields()[0].array?.rows.map((row) => row.id)).toEqual([
      secondRow,
    ]);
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
    const arrayControl = store.fields()[0].control;

    store.fields()[0].array?.add();

    expect(store.fields()[0].array?.rows).toHaveLength(2);
    expect(store.rawValues()).toEqual({
      inventions: [
        { title: 'First', budget: '' },
        { title: 'Second', budget: '' },
      ],
    });
    expect(arrayControl?.pristine).toBe(true);
    expect(arrayControl?.parent?.pristine).toBe(true);
  });

  it('ignores remove commands when the array is at minItems', () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({
        schema: signal(inventionsSchema),
        defaultValues: { inventions: [{ title: 'Only row' }] },
      }),
    );
    TestBed.tick();
    const row = store.fields()[0].array?.rows[0];
    const arrayControl = store.fields()[0].control;

    row?.remove();

    expect(store.fields()[0].array?.rows.map((current) => current.id)).toEqual([
      row?.id,
    ]);
    expect(store.rawValues()).toEqual({
      inventions: [{ title: 'Only row', budget: '' }],
    });
    expect(arrayControl?.pristine).toBe(true);
    expect(arrayControl?.parent?.pristine).toBe(true);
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

      const { array, control } = store.fields()[0];
      expect(array?.canAdd).toBe(false);
      expect(array?.rows.map((row) => row.canRemove)).toEqual([false, false]);
      for (const row of array?.rows ?? []) {
        expect(row.fields.map((field) => field.control?.disabled)).toEqual([
          true,
          true,
        ]);
      }

      array?.add();
      expect(store.fields()[0].array?.rows).toHaveLength(2);
      array?.rows[0].remove();
      expect(store.rawValues()).toEqual({
        inventions: [
          { title: 'First', budget: '' },
          { title: 'Second', budget: '' },
        ],
      });
      expect(control?.pristine).toBe(true);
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

    const arrayControl = store.fields()[0].control;
    const formControl = arrayControl?.parent;
    expect(arrayControl?.disabled).toBe(true);
    expect(store.fields()[0].array?.canAdd).toBe(true);
    store.fields()[0].array?.add();
    await store.validate();

    expect(store.fields()[0].array?.rows).toHaveLength(2);
    expect(arrayControl?.disabled).toBe(true);
    expect(arrayControl?.dirty).toBe(true);
    expect(formControl?.dirty).toBe(true);
    const row = store.fields()[0].array?.rows[0];
    expect(row?.canRemove).toBe(true);
    row?.remove();
    expect(store.fields()[0].array?.rows).toHaveLength(1);

    formControl?.reset();
    await store.validate();

    expect(arrayControl?.pristine).toBe(true);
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
    const field = store.fields()[0];
    const arrayControl = field.control;
    const formControl = arrayControl?.parent;

    field.array?.add();

    expect(arrayControl?.dirty).toBe(true);
    expect(formControl?.dirty).toBe(true);

    arrayControl?.markAsPristine();
    store.fields()[0].array?.rows[1].remove();

    expect(arrayControl?.dirty).toBe(true);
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
    store.fields()[0].control?.setValue('yes');

    expect(await store.validate()).toEqual({});
    expect(fieldKeys(store)).toEqual(['include_inventions', 'inventions']);
    const inventions = store.fields()[1];
    expect(
      inventions.array?.rows[0].fields.map((field) => [
        field.key,
        field.control?.value,
      ]),
    ).toEqual([
      ['inventions.0.title', 'Untitled invention'],
      ['inventions.0.budget', ''],
    ]);
    inventions.array?.rows[0].fields[0].control?.setValue('Pocket observatory');
    expect(await store.submit()).toEqual({
      hasErrors: false,
      values: {
        include_inventions: 'yes',
        inventions: [{ title: 'Pocket observatory' }],
      },
    });

    store.fields()[0].control?.setValue('no');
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

    store
      .fields()
      .find((field) => field.key === 'has_signing_bonus')
      ?.control?.setValue('yes');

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

    store
      .fields()
      .find((field) => field.key === 'has_bonus')
      ?.control?.setValue('yes');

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

    const detailsKeys = () =>
      store
        .fields()
        .find((field) => field.key === 'details')
        ?.children.map((child) => child.key);

    expect(fieldKeys(store)).toEqual(['has_bonus']);

    store
      .fields()
      .find((field) => field.key === 'has_bonus')
      ?.control?.setValue('yes');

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

    store
      .fields()
      .find((field) => field.key === 'use_company_currency')
      ?.control?.setValue('yes');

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

    field('use_company_currency')?.control?.setValue('yes');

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

    store
      .fields()
      .find((field) => field.key === 'use_company_currency')
      ?.control?.setValue('yes');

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

    field('approved')?.control?.setValue('yes');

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

  it('keeps the server error of a field shown as text for the form message', () => {
    const store = TestBed.runInInjectionContext(() =>
      createFormStore({ schema: signal(fixedCurrencySchema) }),
    );
    TestBed.tick();
    const fieldError = {
      field: 'currency',
      messages: ['is invalid'],
      userFriendlyLabel: 'currency',
    };

    store.showServerErrors([fieldError]);

    expect(store.isShownOnField(fieldError)).toBe(false);
    expect(store.fields()[0]?.control?.errors).toBeNull();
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

    field('approved')?.control?.setValue('yes');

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
    const approved = field('approved')?.control;

    approved?.setValue('yes', { emitEvent: false });
    const replaced = store.validate();
    approved?.setValue('no');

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

    field('other_allowance')?.control?.setValue('');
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
    expect(
      details?.children.find((child) => child.key === 'details.salary')?.control
        ?.value,
    ).toBe('75000');
    expect(
      details?.children.find((child) => child.key === 'details.note')?.control
        ?.value,
    ).toBe('');

    const rows =
      store.fields().find((view) => view.key === 'bonuses')?.array?.rows ?? [];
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

    field('approved')?.control?.setValue('yes');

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

    store
      .fields()
      .find((view) => view.key === 'has_bonus')
      ?.control?.setValue('yes');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(fieldKeys(store)).toEqual(['has_bonus', 'details']);
      expect(store.rawValues()).toEqual({
        has_bonus: 'yes',
        details: { note: 'FORCED' },
      });
    });
  });

  it('emits control.valueChanges once and marks a forced control dirty without marking it touched', async () => {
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

    field('use_company_currency')?.control?.setValue('yes');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(currencyControl?.value).toBe('EUR');
    });
    sub?.unsubscribe();

    expect(emitted).toEqual(['EUR']);
    expect(currencyControl?.dirty).toBe(true);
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

    field('use_company_currency')?.control?.setValue('yes', {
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
    store.showServerErrors([serverError]);
    TestBed.tick();

    const itemsView = () => store.fields().find((view) => view.key === 'items');
    const currencyControl = () =>
      itemsView()?.array?.rows[0]?.fields.find(
        (view) => view.key === 'items.0.currency',
      )?.control;

    expect(itemsView()?.control?.errors?.[SERVER_ERROR]).toBe('Too few items');
    expect(arrayState().error).toBe('Too few items');
    expect(store.isShownOnField(serverError)).toBe(true);

    store
      .fields()
      .find((view) => view.key === 'lock_currency')
      ?.control?.setValue('yes');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(currencyControl()?.value).toBe('EUR');
      expect(currencyControl()?.disabled).toBe(true);
    });

    expect(itemsView()?.control?.errors?.[SERVER_ERROR]).toBe('Too few items');
    expect(arrayState().error).toBe('Too few items');
    expect(store.isShownOnField(serverError)).toBe(true);

    store
      .fields()
      .find((view) => view.key === 'lock_currency')
      ?.control?.setValue('no');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(currencyControl()?.disabled).toBe(false);
    });

    expect(itemsView()?.control?.errors?.[SERVER_ERROR]).toBe('Too few items');
    expect(arrayState().error).toBe('Too few items');
    expect(store.isShownOnField(serverError)).toBe(true);
  });
});
