export const FILE_UPLOAD_SCHEMA = {
  name: 'File Upload Performance',
  description:
    'Required and multi-file inputs with text and conditional fields to test validation performance with large files',
  schema: {
    type: 'object',
    additionalProperties: false,
    properties: {
      full_name: {
        type: 'string',
        title: 'Full Name',
        minLength: 2,
        maxLength: 100,
        'x-jsf-presentation': {
          inputType: 'text',
        },
      },
      category: {
        type: 'string',
        title: 'Document Category',
        oneOf: [
          { const: 'contract', title: 'Contract' },
          { const: 'receipt', title: 'Receipt' },
          { const: 'other', title: 'Other' },
        ],
        'x-jsf-presentation': {
          inputType: 'select',
        },
      },
      other_reason: {
        type: 'string',
        title: 'Specify Other Category',
        minLength: 2,
        'x-jsf-presentation': {
          inputType: 'text',
        },
      },
      document_file: {
        type: 'string',
        title: 'Primary Document',
        description:
          'Attach a large file (e.g. 15–25 MB) and type in Full Name to verify validation does not re-encode it.',
        'x-jsf-presentation': {
          inputType: 'file',
          accept: '.pdf,.png,.jpg,.jpeg,.txt,.bin',
        },
      },
      supporting_files: {
        type: 'string',
        title: 'Supporting Files (optional)',
        'x-jsf-presentation': {
          inputType: 'file',
          multiple: true,
        },
      },
      notes: {
        type: 'string',
        title: 'Notes',
        maxLength: 500,
        'x-jsf-presentation': {
          inputType: 'textarea',
        },
      },
    },
    required: ['full_name', 'category', 'document_file'],
    allOf: [
      {
        if: {
          properties: {
            category: { const: 'other' },
          },
          required: ['category'],
        },
        then: {
          required: ['other_reason'],
        },
        else: {
          properties: {
            other_reason: false,
          },
        },
      },
    ],
    'x-jsf-order': [
      'full_name',
      'category',
      'other_reason',
      'document_file',
      'supporting_files',
      'notes',
    ],
    'x-rmt-meta': {
      jsfVersion: '1',
    },
  },
};
