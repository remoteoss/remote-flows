import { RequestError } from '../../errors';

export const flatFieldsetDescription = 'Notes follow the local policy.';

const text = (title: string) => ({
  type: 'string',
  title,
  'x-jsf-presentation': { inputType: 'text' },
});

export const flatFieldsetSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    show_note: {
      type: 'string',
      title: 'Include a note?',
      oneOf: [
        { const: 'no', title: 'No' },
        { const: 'yes', title: 'Yes' },
      ],
      'x-jsf-presentation': { inputType: 'radio' },
    },
    details: text('Reference'),
    'fieldset-flat:details': text('External reference'),
    note: text('Note'),
    currency: {
      ...text('Currency'),
      description: 'The currency is fixed.',
      const: 'EUR',
      default: 'EUR',
    },
    other: text('Other field'),
    extra_note: text('Extra note'),
    locale: {
      ...text('Locale'),
      const: 'en',
      default: 'en',
      'x-jsf-presentation': { inputType: 'hidden' },
    },
  },
  'x-jsf-order': [
    'show_note',
    'details',
    'fieldset-flat:details',
    'note',
    'currency',
    'other',
    'extra_note',
    'locale',
  ],
  allOf: [
    {
      if: {
        properties: { show_note: { const: 'yes' } },
        required: ['show_note'],
      },
      then: { required: ['note'] },
      else: { properties: { note: false, currency: false, extra_note: false } },
    },
  ],
  'x-jsf-fieldsets': {
    details: {
      title: 'Details',
      description: flatFieldsetDescription,
      propertiesByName: ['note', 'note', 'currency'],
    },
    other_details: {
      title: 'Other details',
      propertiesByName: ['note', 'other'],
    },
    extra_details: {
      title: 'Extra details',
      propertiesByName: ['extra_note', 'locale'],
    },
  },
};

export const flatFieldsetInitialValues = {
  show_note: 'no',
  details: 'ABC',
  'fieldset-flat:details': 'XYZ',
};

export const flatFieldsetExpectedPayload = {
  show_note: 'yes',
  details: 'ABC',
  'fieldset-flat:details': 'XYZ',
  note: 'Approved',
  currency: 'EUR',
  locale: 'en',
};

export const flatFieldsetErrorMessage = 'Choose a more specific note.';

export const flatFieldsetErrorBody = {
  errors: { note: [flatFieldsetErrorMessage] },
};

export const flatFieldsetRequestError = new RequestError(
  422,
  flatFieldsetErrorBody,
);
