import { buildGPSelectCountrySchema } from './selectCountrySchema';

const countryPickerSchema = (
  oneOf: Array<{ const: string; title: string }>,
) => ({
  'x-rmt-meta': { jsfVersion: '1' },
  additionalProperties: false,
  properties: {
    country_code: {
      title: 'Country',
      description: '',
      type: 'string',
      oneOf,
      'x-jsf-presentation': { inputType: 'select' },
    },
  },
  required: ['country_code'],
  type: 'object',
  'x-jsf-order': ['country_code'],
});

describe('buildGPSelectCountrySchema', () => {
  it('offers each country as an option of the country picker', () => {
    expect(
      buildGPSelectCountrySchema([{ label: 'Portugal', value: 'PRT' }]),
    ).toEqual(countryPickerSchema([{ const: 'PRT', title: 'Portugal' }]));
  });

  it('offers no option when there are no countries', () => {
    expect(buildGPSelectCountrySchema([])).toEqual(countryPickerSchema([]));
  });

  it('offers no option when no countries are given', () => {
    expect(buildGPSelectCountrySchema()).toEqual(countryPickerSchema([]));
  });
});
