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

    const errors = await engine.validate({ name: '' });

    expect(errors).toHaveProperty('name');
  });

  it('reports no errors for valid values', async () => {
    const engine = createFormEngine();
    engine.sync(schema);

    expect(await engine.validate({ name: 'Ada' })).toEqual({});
  });

  it('parses the values for the API', async () => {
    const engine = createFormEngine();
    engine.sync(schema);

    expect(await engine.parse({ name: 'Ada' })).toEqual({ name: 'Ada' });
  });
});
