export const MALFORMED_PROPERTIES_SCHEMA = {
  name: 'Malformed: null field definition',
  description: 'A property is null instead of a field definition',
  schema: {
    type: 'object',
    properties: {
      name: null,
    },
  },
};
