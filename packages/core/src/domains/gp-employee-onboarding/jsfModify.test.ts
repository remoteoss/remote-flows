import { createGPEmployeeJsfModify, createHeadlessForm } from '../../index';

describe('createGPEmployeeJsfModify', () => {
  it('adds the USA hint without changing text presentation or validation', () => {
    const schema = {
      type: 'object',
      properties: {
        mobile_number: {
          type: 'string',
          pattern: '^\\d{10}$',
          'x-jsf-presentation': { inputType: 'text' },
        },
      },
    };
    const original = structuredClone(schema);
    const jsfModify = createGPEmployeeJsfModify('USA', 'personal_details');
    const form = createHeadlessForm(schema, {}, { jsfModify });

    expect(form.fields[0]?.inputType).toBe('text');
    expect(form.fields[0]?.description).toBe(
      'Enter 10 digits, no country code (e.g. 5389274785)',
    );
    expect(form.fields[0]?.pattern).toBe('^\\d{10}$');
    expect(schema).toEqual(original);
  });

  it.each(['GBR', 'FRA', undefined])(
    'uses a telephone field for %s without changing its dial-code branches',
    (countryCode) => {
      const schema = {
        type: 'object',
        properties: {
          mobile_number: {
            type: 'string',
            anyOf: [{ pattern: '^\\+44\\d+$' }, { pattern: '^\\+33\\d+$' }],
          },
        },
      };
      const original = structuredClone(schema);
      const jsfModify = createGPEmployeeJsfModify(
        countryCode,
        'personal_details',
      );
      const form = createHeadlessForm(schema, {}, { jsfModify });

      expect(jsfModify).toBe(
        createGPEmployeeJsfModify('GBR', 'personal_details'),
      );
      expect(form.fields[0]?.inputType).toBe('tel');
      expect(form.fields[0]?.options).toEqual([
        { label: '', value: undefined, pattern: '^\\+44\\d+$' },
        { label: '', value: undefined, pattern: '^\\+33\\d+$' },
      ]);
      expect(schema).toEqual(original);
    },
  );

  it.each(['USA', 'GBR'])(
    'does not add a missing mobile field for %s',
    (countryCode) => {
      const schema = {
        type: 'object',
        properties: { first_name: { type: 'string' } },
      };
      const jsfModify = createGPEmployeeJsfModify(
        countryCode,
        'personal_details',
      );
      const form = createHeadlessForm(schema, {}, { jsfModify });

      expect(form.fields.map((field) => field.name)).toEqual(['first_name']);
    },
  );

  it.each([
    'home_address',
    'bank_account',
    'federal_taxes',
    'state_taxes',
  ] as const)('leaves %s unmodified', (step) => {
    expect(createGPEmployeeJsfModify('USA', step)).toBeUndefined();
    expect(createGPEmployeeJsfModify('GBR', step)).toBeUndefined();
  });
});
