import '@angular/compiler';
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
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

    expect(detailsKeys()).toEqual([]);

    store
      .fields()
      .find((field) => field.key === 'has_bonus')
      ?.control?.setValue('yes');

    await vi.waitFor(() => {
      TestBed.tick();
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
});
