type CountryOption = { label: string; value: string };

const gpSelectCountrySchema = {
  'x-rmt-meta': { jsfVersion: '1' },
  additionalProperties: false,
  properties: {
    country_code: {
      title: 'Country',
      description: '',
      type: 'string',
      oneOf: [] as Array<{ const: string; title: string }>,
      'x-jsf-presentation': { inputType: 'select' },
    },
  },
  required: ['country_code'],
  type: 'object',
  'x-jsf-order': ['country_code'],
};

const toOneOf = (options: CountryOption[] = []) =>
  options.map(({ label, value }) => ({ const: value, title: label }));

export const buildGPSelectCountrySchema = (
  countries: CountryOption[] = [],
) => ({
  ...gpSelectCountrySchema,
  properties: {
    country_code: {
      ...gpSelectCountrySchema.properties.country_code,
      oneOf: toOneOf(countries),
    },
  },
});
