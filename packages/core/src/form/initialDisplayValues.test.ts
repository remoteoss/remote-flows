import { createFormEngine } from './formEngine';
import {
  getInitialDisplayValues,
  omitUnsetSavedValues,
  syncInitialDisplayValues,
} from './initialDisplayValues';

const money = (title: string) => ({
  type: ['integer', 'null'],
  title,
  'x-jsf-presentation': { inputType: 'money', currency: 'CAD' },
});

const schema = {
  type: 'object',
  'x-rmt-meta': { jsfVersion: '1' },
  properties: {
    salary: money('Salary'),
    details: {
      type: 'object',
      title: 'Details',
      'x-jsf-presentation': { inputType: 'fieldset' },
      properties: {
        signing_bonus: money('Signing bonus'),
        allowance: money('Allowance'),
        reimbursement: money('Reimbursement'),
        note: { type: 'string', title: 'Note', default: 'Schema note' },
        reference: {
          type: 'string',
          title: 'Reference',
          default: 'Schema reference',
        },
      },
    },
    bonuses: {
      type: 'array',
      title: 'Bonuses',
      'x-jsf-presentation': { inputType: 'group-array' },
      items: {
        type: 'object',
        properties: {
          amount: money('Amount'),
          name: { type: 'string', title: 'Name', default: 'Annual bonus' },
        },
        required: ['name'],
      },
    },
  },
};

it('merges display defaults and drafts with saved API values by nested field', async () => {
  const saved = omitUnsetSavedValues({
    salary: '',
    details: { signing_bonus: 125050, allowance: 0, reimbursement: null },
  });
  const form = createFormEngine().sync(schema, saved)!;
  const partner = {
    salary: 5000,
    details: { signing_bonus: 500, allowance: 75, reimbursement: 30, note: '' },
  };

  const initial = getInitialDisplayValues(form, saved, { partner });
  expect(initial).toEqual({
    salary: 5000,
    details: {
      signing_bonus: 1250.5,
      allowance: 0,
      reimbursement: 30,
      note: '',
      reference: 'Schema reference',
    },
    bonuses: [],
  });

  const restored = getInitialDisplayValues(form, saved, {
    partner,
    draft: {
      details: { signing_bonus: '', reimbursement: 45, reference: undefined },
    },
  });
  expect(restored.details).toEqual({
    signing_bonus: '',
    allowance: 0,
    reimbursement: 45,
    note: '',
    reference: 'Schema reference',
  });
  expect(await form.parse(restored)).toEqual({
    salary: 500000,
    details: {
      allowance: 0,
      reimbursement: 4500,
      reference: 'Schema reference',
    },
    bonuses: [],
  });
});

it('uses whole array rows from the highest-priority source without converting display values', () => {
  const saved = omitUnsetSavedValues({ bonuses: [{ amount: 200500 }] });
  const form = createFormEngine().sync(schema, saved)!;
  const partner = { bonuses: [{ amount: 4000 }, { amount: 5000 }] };

  expect(getInitialDisplayValues(form, {}, { partner }).bonuses).toEqual([
    { amount: 4000, name: 'Annual bonus' },
    { amount: 5000, name: 'Annual bonus' },
  ]);
  expect(getInitialDisplayValues(form, saved, { partner }).bonuses).toEqual([
    { amount: 2005, name: 'Annual bonus' },
  ]);
  expect(
    getInitialDisplayValues(form, saved, {
      partner,
      draft: { bonuses: [{ amount: '', name: '' }] },
    }).bonuses,
  ).toEqual([{ amount: '', name: '' }]);
  expect(
    getInitialDisplayValues(form, saved, { partner, draft: { bonuses: [] } })
      .bonuses,
  ).toEqual([]);
});

it('preserves minItems starter rows for an empty partner array while keeping an empty draft array authoritative', () => {
  const minItemsSchema = {
    type: 'object',
    'x-rmt-meta': { jsfVersion: '1' },
    properties: {
      bonuses: {
        type: 'array',
        title: 'Bonuses',
        minItems: 1,
        'x-jsf-presentation': { inputType: 'group-array' },
        items: {
          type: 'object',
          properties: {
            amount: money('Amount'),
            name: { type: 'string', title: 'Name', default: 'Annual bonus' },
          },
          required: ['name'],
        },
      },
    },
  };
  const form = createFormEngine().sync(minItemsSchema, {})!;

  expect(
    getInitialDisplayValues(form, {}, { partner: { bonuses: [] } }).bonuses,
  ).toEqual([{ amount: '', name: 'Annual bonus' }]);
  expect(
    getInitialDisplayValues(
      form,
      {},
      { partner: { bonuses: [] }, draft: { bonuses: [] } },
    ).bonuses,
  ).toEqual([]);
});

it.each([
  { saved: {}, draft: {}, display: 5000, cents: 500000 },
  {
    saved: { details: { signing_bonus: 600000 } },
    draft: {},
    display: 6000,
    cents: 600000,
  },
  {
    saved: { kind: 'b', details: { signing_bonus: 600000 } },
    draft: { kind: 'a', details: { signing_bonus: 7000 } },
    display: 7000,
    cents: 700000,
  },
])(
  'initializes conditional fieldset children with a $display display-unit bonus',
  async ({ saved, draft, display, cents }) => {
    const conditionalSchema = {
      ...schema,
      properties: {
        kind: { type: 'string', title: 'Kind' },
        salary: schema.properties.salary,
        details: { ...schema.properties.details, properties: {} },
      },
      allOf: [
        {
          if: {
            properties: { kind: { const: 'a' }, salary: { const: 100000 } },
            required: ['kind', 'salary'],
          },
          then: {
            properties: {
              details: {
                properties: {
                  note: schema.properties.details.properties.note,
                  signing_bonus:
                    schema.properties.details.properties.signing_bonus,
                },
              },
            },
          },
        },
      ],
    };
    const form = syncInitialDisplayValues(
      createFormEngine(),
      conditionalSchema,
      saved,
      {
        partner: {
          kind: 'a',
          salary: 1000,
          details: { signing_bonus: 5000 },
        },
        draft,
      },
    )!;

    expect(
      form.nodes
        .find((node) => node.name === 'details')
        ?.children.map((node) => node.name),
    ).toEqual(['note', 'signing_bonus']);
    expect(form.values).toEqual({
      kind: 'a',
      salary: 1000,
      details: { note: 'Schema note', signing_bonus: display },
    });
    expect(await form.parse(form.values)).toEqual({
      kind: 'a',
      salary: 100000,
      details: { note: 'Schema note', signing_bonus: cents },
    });
  },
);

it('normalizes chained money-dependent branches until topology stabilizes', async () => {
  const chainedSchema = {
    type: 'object',
    'x-rmt-meta': { jsfVersion: '1' },
    properties: {
      salary: money('Salary'),
      details: { ...schema.properties.details, properties: {} },
    },
    allOf: [
      {
        if: {
          properties: { salary: { const: 100000 } },
          required: ['salary'],
        },
        then: {
          properties: {
            details: {
              properties: {
                signing_bonus:
                  schema.properties.details.properties.signing_bonus,
              },
            },
          },
        },
      },
      {
        if: {
          properties: {
            details: {
              properties: { signing_bonus: { const: 500000 } },
              required: ['signing_bonus'],
            },
          },
          required: ['details'],
        },
        then: {
          properties: {
            details: {
              properties: {
                note: schema.properties.details.properties.note,
              },
            },
          },
        },
      },
    ],
  };

  const form = syncInitialDisplayValues(
    createFormEngine(),
    chainedSchema,
    {},
    {
      partner: {
        salary: 1000,
        details: { signing_bonus: 5000 },
      },
    },
  )!;

  expect(
    form.nodes
      .find((node) => node.name === 'details')
      ?.children.map((node) => node.name),
  ).toEqual(['signing_bonus', 'note']);
  expect(form.values).toEqual({
    salary: 1000,
    details: { signing_bonus: 5000, note: 'Schema note' },
  });
  expect(await form.parse(form.values)).toEqual({
    salary: 100000,
    details: { signing_bonus: 500000, note: 'Schema note' },
  });
});

it('merges partner and draft values and converts money fields inside a flat fieldset', async () => {
  const flatFieldsetSchema = {
    type: 'object',
    'x-rmt-meta': { jsfVersion: '1' },
    'x-jsf-fieldsets': {
      compensation: {
        title: 'Compensation',
        propertiesByName: ['salary', 'note'],
      },
    },
    properties: {
      salary: {
        title: 'Salary',
        type: 'number',
        'x-jsf-presentation': { inputType: 'money' },
      },
      note: {
        title: 'Note',
        type: 'string',
        'x-jsf-presentation': { inputType: 'text' },
      },
    },
    allOf: [
      {
        if: {
          properties: { salary: { const: 500000 } },
          required: ['salary'],
        },
        then: {
          properties: {
            bonus_note: {
              title: 'Bonus note',
              type: 'string',
              default: 'Unlocked',
              'x-jsf-presentation': { inputType: 'text' },
            },
          },
        },
      },
    ],
  };

  const form = syncInitialDisplayValues(
    createFormEngine(),
    flatFieldsetSchema,
    {},
    { partner: { salary: 5000 }, draft: { note: 'Draft note' } },
  )!;

  expect(form.values).toEqual({
    salary: 5000,
    note: 'Draft note',
    bonus_note: 'Unlocked',
  });
  expect(await form.parse(form.values)).toEqual({
    salary: 500000,
    note: 'Draft note',
    bonus_note: 'Unlocked',
  });
});
