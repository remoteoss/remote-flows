import { createFormEngine } from './formEngine';

const schema = {
  type: 'object',
  properties: {
    name: {
      title: 'Name',
      type: 'string',
      'x-jsf-presentation': { inputType: 'text' },
    },
  },
  required: ['name'],
};

const noteSchema = {
  type: 'object',
  'x-rmt-meta': { jsfVersion: '1' },
  properties: {
    show_note: {
      title: 'Add a note?',
      type: 'string',
      oneOf: [
        { const: 'yes', title: 'Yes' },
        { const: 'no', title: 'No' },
      ],
      'x-jsf-presentation': { inputType: 'radio' },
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
        properties: { show_note: { const: 'yes' } },
        required: ['show_note'],
      },
      then: { required: ['note'] },
      else: { properties: { note: false } },
    },
  ],
};

describe('createFormEngine', () => {
  it('gives no form without a schema', () => {
    expect(createFormEngine().sync(undefined)).toBeNull();
  });

  it('builds one node per schema field', () => {
    const form = createFormEngine().sync(schema);

    expect(form?.nodes.map((node) => node.name)).toEqual(['name']);
  });

  it('reports a required field left empty', async () => {
    const engine = createFormEngine();
    engine.sync(schema);

    const validation = await engine.validate({ name: '' });

    expect(validation?.errors).toHaveProperty('name');
  });

  it('reports no errors for valid values', async () => {
    const engine = createFormEngine();
    engine.sync(schema);

    expect(await engine.validate({ name: 'Ada' })).toMatchObject({
      errors: {},
      isCurrent: true,
    });
  });

  it('parses the values for the API', async () => {
    const form = createFormEngine().sync(schema);

    expect(await form?.parse({ name: 'Ada' })).toEqual({ name: 'Ada' });
  });

  it('parses a replaced validation with the fields that checked its values', async () => {
    const engine = createFormEngine();
    engine.sync(noteSchema);
    const submittedValues = { show_note: 'yes', note: 'A note' };

    const submitted = engine.validate(submittedValues);
    const latest = engine.validate({ show_note: 'no', note: 'A note' });
    const [validation] = await Promise.all([submitted, latest]);

    expect(validation?.isCurrent).toBe(false);
    expect(await validation?.parse(submittedValues)).toEqual(submittedValues);
  });

  it('parses a completed validation with its own fields after a later validation', async () => {
    const engine = createFormEngine();
    engine.sync(noteSchema);
    const submittedValues = { show_note: 'yes', note: 'A note' };

    const validation = await engine.validate(submittedValues);
    await engine.validate({ show_note: 'no' });

    expect(validation?.isCurrent).toBe(true);
    expect(await validation?.parse(submittedValues)).toEqual(submittedValues);
  });
});

const countriesSchema = {
  type: 'object',
  properties: {
    tax_servicing_countries: {
      title: 'Tax servicing countries',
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
};

describe.each([
  { engine: 'JSF v0', meta: { jsfOldVersion: true } },
  { engine: 'JSF v1', meta: undefined },
])('countries field on $engine', ({ meta }) => {
  const schemaWithMeta = meta
    ? { ...countriesSchema, 'x-rmt-meta': meta }
    : countriesSchema;

  it('reports the field as multiple', () => {
    const form = createFormEngine().sync(schemaWithMeta);
    const node = form?.nodes.find(
      (candidate) => candidate.name === 'tax_servicing_countries',
    );

    expect(node?.meta({}).multiple).toBe(true);
  });

  it('submits several countries', async () => {
    const engine = createFormEngine();
    const form = engine.sync(schemaWithMeta);
    const values = { tax_servicing_countries: ['France', 'Germany'] };

    expect(await form?.parse(values)).toEqual(values);

    const validation = await engine.validate(values);

    expect(validation?.errors).toEqual({});
    expect(await validation?.parse(values)).toEqual(values);
  });
});

const groupArraySchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    contacts: {
      title: 'Emergency contacts',
      type: 'array',
      'x-jsf-presentation': {
        inputType: 'group-array',
        addFieldText: 'Add contact',
      },
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['full_name'],
        properties: {
          full_name: {
            title: 'Full name',
            type: 'string',
            minLength: 1,
            'x-jsf-presentation': { inputType: 'text' },
          },
          stipend: {
            title: 'Stipend',
            type: 'integer',
            'x-jsf-presentation': { inputType: 'money', currency: 'EUR' },
          },
        },
        'x-jsf-order': ['full_name', 'stipend'],
      },
    },
  },
  required: ['contacts'],
  'x-jsf-order': ['contacts'],
};

describe.each([
  { engine: 'JSF v0', meta: { jsfOldVersion: true } },
  { engine: 'JSF v1', meta: { jsfVersion: '1' } },
])('group-array field on $engine', ({ meta }) => {
  const schemaWithMeta = { ...groupArraySchema, 'x-rmt-meta': meta };

  it('builds array itemFields, blankRow, initialValues, validation, and parsed output', async () => {
    const engine = createFormEngine();
    const form = engine.sync(schemaWithMeta);
    const node = form?.nodes.find((candidate) => candidate.name === 'contacts');

    expect(node?.kind).toBe('array');
    expect(node?.array?.itemFields.map((field) => field.name)).toEqual([
      'full_name',
      'stipend',
    ]);
    expect(node?.array?.blankRow()).toEqual({ full_name: '', stipend: '' });
    expect(
      form?.initialValues({
        contacts: [{ full_name: 'Ada Lovelace', stipend: 12500 }],
      }),
    ).toEqual({
      contacts: [{ full_name: 'Ada Lovelace', stipend: 125 }],
    });

    const invalid = await engine.validate({
      contacts: [{ full_name: '', stipend: '' }],
    });
    expect(invalid?.errors).toHaveProperty('contacts');

    const validValues = {
      contacts: [{ full_name: 'Grace Hopper', stipend: '50.50' }],
    };
    const valid = await engine.validate(validValues);
    expect(valid?.errors).toEqual({});
    expect(await valid?.parse(validValues)).toEqual({
      contacts: [{ full_name: 'Grace Hopper', stipend: 5050 }],
    });
  });
});
