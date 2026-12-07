export const MALFORMED_LOGIC_SCHEMA = {
  name: 'Malformed: broken x-jsf-logic',
  description: 'A validation references a rule that does not exist',
  schema: {
    type: 'object',
    properties: {
      name: {
        type: 'string',
        title: 'Name',
        'x-jsf-presentation': { inputType: 'text' },
      },
    },
    'x-jsf-logic': {
      validations: { broken: { rule: { '===': [{ var: 'name' }] } } },
    },
    allOf: [
      {
        if: { validations: { missing: { const: true } } },
        then: { required: ['nope'] },
      },
    ],
  },
};
