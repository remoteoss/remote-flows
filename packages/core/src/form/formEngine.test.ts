import { createFileConverter } from './files';
import { createFormEngine } from './formEngine';
import * as headlessForm from './headlessForm';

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

const fileSchema = {
  type: 'object',
  'x-rmt-meta': { jsfVersion: '1' },
  properties: {
    attachment: {
      title: 'Attachment',
      type: 'array',
      'x-jsf-presentation': { inputType: 'file' },
    },
  },
  required: ['attachment'],
};

const nestedFileSchema = {
  ...fileSchema,
  properties: {
    details: {
      type: 'object',
      'x-jsf-presentation': { inputType: 'fieldset' },
      properties: { ...fileSchema.properties, ...schema.properties },
    },
  },
  required: ['details'],
};

class SelectedFile {
  readonly name = ' new.txt ';
}

function fileSubmission() {
  const file = new SelectedFile();
  const uploaded = {
    name: ' existing.txt ',
    id: 'saved',
    sub_type: null,
    extra: 'not submitted',
  };
  const readBase64 = vi.fn(
    async (_file: SelectedFile) => 'data:text/plain;base64,YWJj',
  );
  const convertFiles = createFileConverter(
    (value): value is SelectedFile => value instanceof SelectedFile,
    readBase64,
  );
  return {
    engine: createFormEngine({ convertFiles }),
    file,
    readBase64,
    values: { attachment: [file, uploaded] },
    payload: {
      attachment: [
        { name: 'new.txt', content: 'YWJj' },
        { name: 'existing.txt', id: 'saved' },
      ],
    },
  };
}

describe.each([
  { version: 'JSF v0', meta: { jsfOldVersion: true } },
  { version: 'JSF v1', meta: { jsfVersion: '1' } },
])('createFormEngine with $version and file conversion', ({ meta }) => {
  it('does not rebuild a file-free form during validation or settlement', async () => {
    const buildSpy = vi.spyOn(headlessForm, 'buildHeadlessForm');
    try {
      const fileFreeSchema = {
        type: 'object',
        'x-rmt-meta': meta,
        properties: {
          name: {
            title: 'Name',
            type: 'string',
            'x-jsf-presentation': { inputType: 'text' },
          },
        },
      };
      const engine = createFormEngine({
        convertFiles: async (selection) => selection,
      });
      engine.sync(fileFreeSchema);

      expect(buildSpy).toHaveBeenCalledTimes(1);
      expect(await engine.validate({ name: 'Ada' })).toMatchObject({
        errors: {},
        isCurrent: true,
      });
      expect(await engine.settle({ name: 'Grace' })).toMatchObject({
        errors: {},
        isCurrent: true,
      });
      expect(buildSpy).toHaveBeenCalledTimes(1);
    } finally {
      buildSpy.mockRestore();
    }
  });
});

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

  it('rejects an unchecked acknowledgement without parsing it as checked', async () => {
    const engine = createFormEngine();
    const form = engine.sync({
      type: 'object',
      'x-rmt-meta': { jsfVersion: '1' },
      properties: {
        accepted: {
          type: 'boolean',
          const: true,
          default: true,
          'x-jsf-presentation': { inputType: 'checkbox' },
        },
      },
      required: ['accepted'],
    });
    const values = { accepted: false };

    const validation = await engine.validate(values);

    expect(validation?.errors).toEqual({
      accepted: 'Please acknowledge this field',
    });
    expect(await form?.parse(values)).toEqual({ accepted: false });
  });

  it('parses the values for the API', async () => {
    const form = createFormEngine().sync(schema);

    expect(await form?.parse({ name: 'Ada' })).toEqual({ name: 'Ada' });
  });

  it('encodes new files and projects uploaded references only when parsing', async () => {
    const { engine, file, readBase64, values, payload } = fileSubmission();
    const form = engine.sync(fileSchema);
    const validation = await engine.validate(values);
    const settled = await engine.settle(values);

    expect(validation?.errors).toEqual({});
    expect(settled?.errors).toEqual({});
    expect(readBase64).not.toHaveBeenCalled();

    for (const result of [form, validation, settled]) {
      expect(await result?.parse(values)).toEqual(payload);
    }
    expect(readBase64.mock.calls).toEqual([[file], [file], [file]]);
  });

  it('does not read files in replaced validations and can still parse an isolated submission', async () => {
    const { engine, file, readBase64, values, payload } = fileSubmission();
    engine.sync(nestedFileSchema);
    const nestedValues = { details: { ...values, name: ' Ada ' } };

    const abandoned = engine.validate({
      details: { attachment: new SelectedFile() },
    });
    const submission = engine.settle(nestedValues);
    engine.sync(schema);

    expect((await abandoned)?.isCurrent).toBe(false);
    const settled = await submission;
    expect(settled?.isCurrent).toBe(false);
    expect(settled?.errors).toEqual({});
    expect(readBase64).not.toHaveBeenCalled();

    expect(await settled?.parse(nestedValues)).toEqual({
      details: { ...payload, name: 'Ada' },
    });
    expect(readBase64).toHaveBeenCalledExactlyOnceWith(file);
  });

  it('normalizes single-file and iterable selections during validate and settle without reading bytes', async () => {
    const { engine, file, readBase64 } = fileSubmission();
    engine.sync(fileSchema);

    const fileListLike = {
      0: file,
      length: 1,
      *[Symbol.iterator]() {
        yield file;
      },
    };

    const singleValidation = await engine.validate({ attachment: file });
    const iterableValidation = await engine.validate({
      attachment: fileListLike,
    });
    const singleSettled = await engine.settle({ attachment: file });
    const iterableSettled = await engine.settle({ attachment: fileListLike });

    expect(singleValidation?.errors).toEqual({});
    expect(iterableValidation?.errors).toEqual({});
    expect(singleSettled?.errors).toEqual({});
    expect(iterableSettled?.errors).toEqual({});
    expect(readBase64).not.toHaveBeenCalled();

    const expected = {
      attachment: [{ name: 'new.txt', content: 'YWJj' }],
    };
    expect(await singleSettled?.parse({ attachment: file })).toEqual(expected);
    expect(await iterableSettled?.parse({ attachment: fileListLike })).toEqual(
      expected,
    );
    expect(readBase64.mock.calls).toEqual([[file], [file]]);
  });

  it('projects locked read-only file defaults when parsing across sync, validate, settle and isolated submit', async () => {
    const lockedFileSchema = {
      type: 'object',
      properties: {
        attachment: {
          title: 'Attachment',
          type: 'array',
          readOnly: true,
          default: [
            {
              name: 'contract.pdf',
              id: 'file-locked',
              sub_type: 'contract',
              url: 'https://files.example.test/contract.pdf',
            },
          ],
          'x-jsf-presentation': { inputType: 'file' },
        },
      },
    };
    const { engine, readBase64 } = fileSubmission();
    const synced = engine.sync(lockedFileSchema);
    const input = {
      attachment: [
        {
          name: 'contract.pdf',
          id: 'file-locked',
          sub_type: 'contract',
          url: 'https://files.example.test/contract.pdf',
        },
      ],
    };

    const validation = await engine.validate(input);
    const settled = await engine.settle(input);
    const isolatedPromise = engine.settle(input);
    engine.sync(schema);
    const isolated = await isolatedPromise;

    const expected = {
      attachment: [{ name: 'contract.pdf', id: 'file-locked' }],
    };
    for (const result of [synced, validation, settled, isolated]) {
      expect(await result?.parse(input)).toEqual(expected);
    }
    expect(readBase64).not.toHaveBeenCalled();
  });

  it('projects a file default locked only by a conditional submission snapshot', async () => {
    const conditionalLockedFileSchema = {
      type: 'object',
      'x-rmt-meta': { jsfVersion: '1' },
      properties: {
        lock_file: {
          title: 'Lock file',
          type: 'string',
          oneOf: [
            { const: 'yes', title: 'Yes' },
            { const: 'no', title: 'No' },
          ],
          'x-jsf-presentation': { inputType: 'radio' },
        },
        attachment: {
          title: 'Attachment',
          type: 'array',
          'x-jsf-presentation': { inputType: 'file' },
        },
      },
      allOf: [
        {
          if: {
            properties: { lock_file: { const: 'yes' } },
            required: ['lock_file'],
          },
          then: {
            properties: {
              attachment: {
                readOnly: true,
                default: [
                  {
                    name: 'conditional.pdf',
                    id: 'file-cond',
                    sub_type: 'contract',
                    url: 'https://files.example.test/conditional.pdf',
                  },
                ],
              },
            },
          },
        },
      ],
    };
    const { engine, readBase64 } = fileSubmission();
    engine.sync(conditionalLockedFileSchema, { lock_file: 'no' });
    const input = {
      lock_file: 'yes',
      attachment: [
        {
          name: 'conditional.pdf',
          id: 'file-cond',
          sub_type: 'contract',
          url: 'https://files.example.test/conditional.pdf',
        },
      ],
    };

    const validation = await engine.validate(input);
    const settled = await engine.settle(input);

    const expected = {
      lock_file: 'yes',
      attachment: [{ name: 'conditional.pdf', id: 'file-cond' }],
    };
    expect(await validation?.parse(input)).toEqual(expected);
    expect(await settled?.parse(input)).toEqual(expected);
    expect(readBase64).not.toHaveBeenCalled();
  });

  it('projects uploaded references inside a read-only group-array default', async () => {
    const lockedGroupArraySchema = {
      type: 'object',
      properties: {
        documents: {
          title: 'Documents',
          type: 'array',
          readOnly: true,
          default: [
            {
              attachment: [
                {
                  name: 'signed.pdf',
                  id: 'file-row-1',
                  sub_type: 'contract',
                  url: 'https://files.example.test/signed.pdf',
                },
              ],
            },
          ],
          items: {
            type: 'object',
            properties: {
              attachment: {
                title: 'Attachment',
                type: 'array',
                'x-jsf-presentation': { inputType: 'file' },
              },
            },
          },
          'x-jsf-presentation': { inputType: 'group-array' },
        },
      },
    };
    const { engine, readBase64 } = fileSubmission();
    const synced = engine.sync(lockedGroupArraySchema);
    const input = {
      documents: [
        {
          attachment: [
            {
              name: 'signed.pdf',
              id: 'file-row-1',
              sub_type: 'contract',
              url: 'https://files.example.test/signed.pdf',
            },
          ],
        },
      ],
    };

    const validation = await engine.validate(input);
    const settled = await engine.settle(input);

    const expected = {
      documents: [
        {
          attachment: [{ name: 'signed.pdf', id: 'file-row-1' }],
        },
      ],
    };
    for (const result of [synced, validation, settled]) {
      expect(await result?.parse(input)).toEqual(expected);
    }
    expect(readBase64).not.toHaveBeenCalled();
  });

  it('converts a newly selected file once inside a read-only fieldset with a default', async () => {
    const lockedFieldsetSchema = {
      type: 'object',
      properties: {
        documents: {
          title: 'Documents',
          type: 'object',
          readOnly: true,
          default: {
            attachment: [{ name: 'default.pdf', id: 'file-default' }],
          },
          'x-jsf-presentation': { inputType: 'fieldset' },
          properties: {
            attachment: {
              title: 'Attachment',
              type: 'array',
              'x-jsf-presentation': { inputType: 'file' },
            },
          },
        },
      },
    };
    const { engine, file, readBase64 } = fileSubmission();
    const synced = engine.sync(lockedFieldsetSchema);
    const input = {
      documents: {
        attachment: [file],
      },
    };

    const validation = await engine.validate(input);
    const settled = await engine.settle(input);

    const expected = {
      documents: {
        attachment: [{ name: 'new.txt', content: 'YWJj' }],
      },
    };
    for (const result of [synced, validation, settled]) {
      expect(await result?.parse(input)).toEqual(expected);
    }
    expect(readBase64).toHaveBeenCalledTimes(3);
  });

  it('normalizes a statically typed file field while conditional visibility and required state change', async () => {
    const conditionalFileSchema = {
      type: 'object',
      'x-rmt-meta': { jsfVersion: '1' },
      properties: {
        show_attachment: {
          title: 'Show attachment',
          type: 'string',
          oneOf: [
            { const: 'yes', title: 'Yes' },
            { const: 'no', title: 'No' },
          ],
          'x-jsf-presentation': { inputType: 'radio' },
        },
        attachment: {
          title: 'Attachment',
          type: 'array',
          'x-jsf-presentation': { inputType: 'file' },
        },
      },
    };
    const { file, readBase64 } = fileSubmission();
    const engine = createFormEngine({
      convertFiles: createFileConverter(
        (value): value is SelectedFile => value instanceof SelectedFile,
        readBase64,
      ),
      jsfModify: {
        fields: {
          attachment: {
            presentation: {
              calculateDynamicProperties: (
                values: Record<string, unknown>,
              ) => ({
                isVisible: values.show_attachment === 'yes',
                required: values.show_attachment === 'yes',
              }),
            },
          },
        },
      },
    });
    engine.sync(conditionalFileSchema, { show_attachment: 'no' });
    const hidden = await engine.settle({ show_attachment: 'no' });

    const validation = await engine.validate({
      show_attachment: 'yes',
      attachment: file,
    });
    const fileListLike = {
      0: file,
      length: 1,
      *[Symbol.iterator]() {
        yield file;
      },
    };
    const settled = await engine.settle({
      show_attachment: 'yes',
      attachment: fileListLike,
    });

    expect(hidden?.fields.attachment.visible).toBe(false);
    expect(hidden?.fields.attachment.meta.required).toBe(false);
    expect(validation?.errors).toEqual({});
    expect(settled?.errors).toEqual({});
    expect(settled?.fields.attachment.visible).toBe(true);
    expect(settled?.fields.attachment.meta.required).toBe(true);
    expect(readBase64).not.toHaveBeenCalled();
    const expected = {
      show_attachment: 'yes',
      attachment: [{ name: 'new.txt', content: 'YWJj' }],
    };
    expect(
      await validation?.parse({ show_attachment: 'yes', attachment: file }),
    ).toEqual(expected);
    expect(
      await settled?.parse({
        show_attachment: 'yes',
        attachment: fileListLike,
      }),
    ).toEqual(expected);
    expect(readBase64).toHaveBeenCalledTimes(2);
    expect(readBase64).toHaveBeenCalledWith(file);
  });

  it('detaches the validated snapshot so later caller mutations do not alter parse()', async () => {
    const conditionalNoteSchema = {
      type: 'object',
      'x-rmt-meta': { jsfVersion: '1' },
      properties: {
        show_note: {
          title: 'Show note',
          type: 'string',
          oneOf: [
            { const: 'yes', title: 'Yes' },
            { const: 'no', title: 'No' },
          ],
          'x-jsf-presentation': { inputType: 'radio' },
        },
      },
      allOf: [
        {
          if: {
            properties: { show_note: { const: 'yes' } },
            required: ['show_note'],
          },
          then: {
            properties: {
              note: {
                title: 'Note',
                type: 'string',
              },
            },
          },
        },
      ],
    };
    const { engine } = fileSubmission();
    engine.sync(conditionalNoteSchema, { show_note: 'no' });

    const mutableInput = { show_note: 'yes', note: 'A note' };
    const validation = await engine.validate(mutableInput);
    mutableInput.show_note = 'no';

    expect(
      await validation?.parse({ show_note: 'yes', note: 'A note' }),
    ).toEqual({
      show_note: 'yes',
      note: 'A note',
    });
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

const yesNo = (title: string) => ({
  title,
  type: 'string',
  oneOf: [
    { const: 'yes', title: 'Yes' },
    { const: 'no', title: 'No' },
  ],
  'x-jsf-presentation': { inputType: 'radio' },
});

const sevenSteps = [
  'step_1',
  'step_2',
  'step_3',
  'step_4',
  'step_5',
  'step_6',
  'step_7',
];

const longChainSchema = {
  type: 'object',
  properties: {
    approved: yesNo('Approved?'),
    ...Object.fromEntries(
      sevenSteps.map((step) => [step, yesNo(`Approved at ${step}?`)]),
    ),
  },
  required: ['step_7'],
};

const longChainModify = Object.fromEntries(
  sevenSteps.map((step, index) => [
    step,
    {
      presentation: {
        calculateDynamicProperties: (values: Record<string, unknown>) =>
          values[index === 0 ? 'approved' : sevenSteps[index - 1]] === 'yes'
            ? { readOnly: true, default: 'yes' }
            : {},
      },
    },
  ]),
);

const cyclicSchema = {
  type: 'object',
  properties: {
    first: { title: 'First', type: 'string' },
    second: { title: 'Second', type: 'string' },
  },
};

const cyclicModify = {
  first: {
    presentation: {
      calculateDynamicProperties: (values: Record<string, unknown>) => ({
        readOnly: true,
        default: values.second === 'yes' ? 'no' : 'yes',
      }),
    },
  },
  second: {
    presentation: {
      calculateDynamicProperties: (values: Record<string, unknown>) => ({
        readOnly: true,
        default: values.first === 'yes' ? 'yes' : 'no',
      }),
    },
  },
};

const nestedFieldsetSchema = {
  type: 'object',
  properties: {
    show_details: yesNo('Show details?'),
    details: {
      title: 'Details',
      type: 'object',
      properties: {
        currency: { title: 'Currency', type: 'string' },
      },
      'x-jsf-presentation': { inputType: 'fieldset' },
    },
  },
};

const settleGroupArraySchema = {
  type: 'object',
  properties: {
    show_items: yesNo('Show items?'),
    items: {
      title: 'Items',
      type: 'array',
      'x-jsf-presentation': { inputType: 'group-array' },
      items: {
        type: 'object',
        properties: {
          label: { title: 'Label', type: 'string' },
          currency: {
            title: 'Currency',
            type: 'string',
            readOnly: true,
            default: 'EUR',
          },
        },
      },
    },
  },
};

const conditionalCascadeSchema = {
  type: 'object',
  'x-rmt-meta': { jsfVersion: '1' },
  properties: {
    trigger: {
      title: 'Trigger',
      type: 'string',
      readOnly: true,
      default: 'yes',
      'x-jsf-presentation': { inputType: 'text' },
    },
    details: {
      title: 'Details',
      type: 'object',
      'x-jsf-presentation': { inputType: 'fieldset' },
      properties: {},
    },
  },
  allOf: [
    {
      if: {
        properties: { trigger: { const: 'yes' } },
        required: ['trigger'],
      },
      then: {
        properties: {
          details: {
            properties: {
              currency: {
                title: 'Currency',
                type: 'string',
                readOnly: true,
                default: 'EUR',
                'x-jsf-presentation': { inputType: 'text' },
              },
              note: {
                title: 'Note',
                type: 'string',
                'x-jsf-presentation': { inputType: 'text' },
              },
            },
            required: ['note'],
          },
        },
      },
      else: {
        properties: {
          details: false,
        },
      },
    },
  ],
};

describe('FormEngine.settle', () => {
  it('returns null when no schema is synced', async () => {
    const engine = createFormEngine();

    expect(await engine.settle({ name: 'Ada' })).toBeNull();
  });

  it('settles a chain of more than five locked fields without hitting a hardcoded cap', async () => {
    const engine = createFormEngine({
      jsfModify: { fields: longChainModify },
    });
    engine.sync(longChainSchema);

    const settled = await engine.settle({
      approved: 'yes',
      step_1: '',
      step_2: '',
      step_3: '',
      step_4: '',
      step_5: '',
      step_6: '',
      step_7: '',
    });

    expect(settled?.isCurrent).toBe(true);
    expect(settled?.errors).toEqual({});
    expect(settled?.values).toEqual({
      approved: 'yes',
      step_1: 'yes',
      step_2: 'yes',
      step_3: 'yes',
      step_4: 'yes',
      step_5: 'yes',
      step_6: 'yes',
      step_7: 'yes',
    });
    expect(settled?.forcedPaths).toEqual(sevenSteps.map((step) => [step]));
    expect(settled?.fields.step_7).toMatchObject({
      visible: true,
      locked: true,
    });
    expect(await settled?.parse(settled.values)).toEqual(settled?.values);
  });

  it('stops a cyclic lock cascade at controls + 1 passes and warns in dev mode', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      let evaluations = 0;
      const engine = createFormEngine({
        jsfModify: {
          fields: {
            first: {
              presentation: {
                calculateDynamicProperties: (
                  values: Record<string, unknown>,
                ) => {
                  evaluations += 1;
                  return cyclicModify.first.presentation.calculateDynamicProperties(
                    values,
                  );
                },
              },
            },
            second: cyclicModify.second,
          },
        },
      });
      engine.sync(cyclicSchema);
      evaluations = 0;

      const settled = await engine.settle({ first: 'no', second: 'no' });

      expect(settled?.isCurrent).toBe(true);
      expect(settled?.values).toEqual({ first: 'yes', second: 'yes' });
      expect(settled?.forcedPaths).toEqual([['first'], ['second']]);
      expect(settled?.errors).toEqual({});
      expect(settled?.fields.first).toMatchObject({
        visible: true,
        locked: true,
      });
      expect(settled?.fields.second).toMatchObject({
        visible: true,
        locked: true,
      });
      expect(evaluations).toBe(8);
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy).toHaveBeenCalledWith(
        'Form did not settle after 3 validation passes. Check for cyclic locked defaults.',
      );
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('does not warn on a cycle when isDevMode is false', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      let evaluations = 0;
      const engine = createFormEngine({
        isDevMode: false,
        jsfModify: {
          fields: {
            first: {
              presentation: {
                calculateDynamicProperties: (
                  values: Record<string, unknown>,
                ) => {
                  evaluations += 1;
                  return cyclicModify.first.presentation.calculateDynamicProperties(
                    values,
                  );
                },
              },
            },
            second: cyclicModify.second,
          },
        },
      });
      engine.sync(cyclicSchema);
      evaluations = 0;

      const settled = await engine.settle({ first: 'no', second: 'no' });

      expect(settled?.isCurrent).toBe(true);
      expect(settled?.values).toEqual({ first: 'yes', second: 'yes' });
      expect(settled?.forcedPaths).toEqual([['first'], ['second']]);
      expect(settled?.errors).toEqual({});
      expect(evaluations).toBe(8);
      expect(warnSpy).not.toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('does not force skipped fields while still forcing dynamically hidden fields', async () => {
    const hiddenLockedSchema = {
      type: 'object',
      properties: {
        invisible_field: { title: 'Invisible', type: 'string' },
        hidden_flag_field: { title: 'Hidden flag', type: 'string' },
        deprecated_field: { title: 'Deprecated', type: 'string' },
        hidden_locked_field: { title: 'Hidden locked', type: 'string' },
        hidden_const_field: { title: 'Hidden const', type: 'string' },
        visible_field: { title: 'Visible', type: 'string' },
      },
    };
    const engine = createFormEngine({
      jsfModify: {
        fields: {
          invisible_field: {
            presentation: {
              calculateDynamicProperties: () => ({
                isVisible: false,
                readOnly: true,
                default: 'SHOULD_NOT_FORCE',
              }),
            },
          },
          hidden_flag_field: {
            presentation: {
              calculateDynamicProperties: () => ({
                hidden: true,
                readOnly: true,
                default: 'SHOULD_NOT_FORCE',
              }),
            },
          },
          deprecated_field: {
            presentation: {
              calculateDynamicProperties: () => ({
                deprecated: true,
                readOnly: true,
                default: 'SHOULD_NOT_FORCE',
              }),
            },
          },
          hidden_locked_field: {
            presentation: {
              calculateDynamicProperties: () => ({
                type: 'hidden',
                readOnly: true,
                default: 'COMPUTED_LOCKED',
              }),
            },
          },
          hidden_const_field: {
            presentation: {
              calculateDynamicProperties: () => ({
                type: 'hidden',
                const: 'COMPUTED_CONST',
                default: 'COMPUTED_CONST',
              }),
            },
          },
          visible_field: {
            presentation: {
              calculateDynamicProperties: () => ({
                readOnly: true,
                default: 'FORCED',
              }),
            },
          },
        },
      },
    });
    engine.sync(hiddenLockedSchema);

    const settled = await engine.settle({
      invisible_field: 'original',
      hidden_flag_field: 'original',
      deprecated_field: 'original',
      hidden_locked_field: 'stale',
      hidden_const_field: 'stale',
      visible_field: '',
    });

    expect(settled?.values).toEqual({
      invisible_field: 'original',
      hidden_flag_field: 'original',
      deprecated_field: 'original',
      hidden_locked_field: 'stale',
      hidden_const_field: 'COMPUTED_CONST',
      visible_field: 'FORCED',
    });
    expect(settled?.forcedPaths).toEqual([
      ['hidden_const_field'],
      ['visible_field'],
    ]);
    expect(settled?.fields.invisible_field?.visible).toBe(false);
    expect(settled?.fields.hidden_flag_field?.visible).toBe(false);
    expect(settled?.fields.deprecated_field?.visible).toBe(false);
    expect(settled?.fields.hidden_locked_field).toMatchObject({
      visible: false,
      locked: true,
    });
    expect(settled?.fields.hidden_locked_field?.meta.type).toBe('hidden');
    expect(settled?.fields.hidden_const_field).toMatchObject({
      visible: false,
      locked: false,
    });
    expect(settled?.fields.hidden_const_field?.meta.type).toBe('hidden');
    expect(settled?.fields.visible_field).toMatchObject({
      visible: true,
      locked: true,
    });
  });

  it('does not force children of a hidden fieldset and forces them once visible', async () => {
    const engine = createFormEngine({
      jsfModify: {
        fields: {
          details: {
            presentation: {
              calculateDynamicProperties: (
                values: Record<string, unknown>,
              ) => ({
                isVisible: values.show_details === 'yes',
              }),
            },
          },
          'details.currency': {
            presentation: {
              calculateDynamicProperties: () => ({
                readOnly: true,
                default: 'EUR',
              }),
            },
          },
        },
      },
    });
    engine.sync(nestedFieldsetSchema);

    const hidden = await engine.settle({
      show_details: 'no',
      details: { currency: 'USD' },
    });

    expect(hidden?.values).toEqual({
      show_details: 'no',
      details: { currency: 'USD' },
    });
    expect(hidden?.forcedPaths).toEqual([]);
    expect(hidden?.fields.details?.visible).toBe(false);
    expect(hidden?.fields['details.currency']?.visible).toBe(false);

    const shown = await engine.settle({
      show_details: 'yes',
      details: { currency: 'USD' },
    });

    expect(shown?.values).toEqual({
      show_details: 'yes',
      details: { currency: 'EUR' },
    });
    expect(shown?.forcedPaths).toEqual([['details', 'currency']]);
    expect(shown?.fields.details?.visible).toBe(true);
    expect(shown?.fields['details.currency']).toMatchObject({
      visible: true,
      locked: true,
    });
  });

  it('does not mutate caller values across nested fieldsets and group-array rows', async () => {
    const engine = createFormEngine({
      jsfModify: {
        fields: {
          items: {
            presentation: {
              calculateDynamicProperties: (
                values: Record<string, unknown>,
              ) => ({
                isVisible: values.show_items === 'yes',
              }),
            },
          },
        },
      },
    });
    engine.sync(settleGroupArraySchema);

    const row0 = { label: 'Bonus 1', currency: 'USD' };
    const row1 = { label: 'Bonus 2', currency: 'GBP' };
    const input = { show_items: 'yes', items: [row0, row1] };

    const settled = await engine.settle(input);

    expect(settled?.values).toEqual({
      show_items: 'yes',
      items: [
        { label: 'Bonus 1', currency: 'EUR' },
        { label: 'Bonus 2', currency: 'EUR' },
      ],
    });
    expect(settled?.forcedPaths).toEqual([
      ['items', 0, 'currency'],
      ['items', 1, 'currency'],
    ]);
    expect(settled?.fields['items.0.currency']).toMatchObject({
      visible: true,
      locked: true,
    });
    expect(settled?.fields['items.1.currency']).toMatchObject({
      visible: true,
      locked: true,
    });
    expect(input.items[0]).toBe(row0);
    expect(row0.currency).toBe('USD');
    expect(row1.currency).toBe('GBP');

    const hidden = await engine.settle({
      show_items: 'no',
      items: [{ label: 'Bonus 1', currency: 'USD' }],
    });

    expect(hidden?.values).toEqual({
      show_items: 'no',
      items: [{ label: 'Bonus 1', currency: 'USD' }],
    });
    expect(hidden?.forcedPaths).toEqual([]);
    expect(hidden?.fields['items.0.currency']?.visible).toBe(false);
  });

  it('marks an earlier settle as not current when superseded by a newer one', async () => {
    const engine = createFormEngine({
      jsfModify: { fields: longChainModify },
    });
    engine.sync(longChainSchema);

    const first = engine.settle({
      approved: 'yes',
      step_1: '',
      step_2: '',
      step_3: '',
      step_4: '',
      step_5: '',
      step_6: '',
      step_7: '',
    });
    const second = engine.settle({
      approved: 'no',
      step_1: '',
      step_2: '',
      step_3: '',
      step_4: '',
      step_5: '',
      step_6: '',
      step_7: '',
    });
    const [firstResult, secondResult] = await Promise.all([first, second]);

    expect(firstResult?.isCurrent).toBe(false);
    expect(firstResult?.errors).toEqual({});
    expect(firstResult?.values.step_7).toBe('yes');
    expect(secondResult?.isCurrent).toBe(true);
    expect(secondResult?.values.step_1).toBe('');
    expect(secondResult?.errors).toHaveProperty('step_7');
  });

  it('marks an in-flight settle as not current when superseded by validate without altering live state', async () => {
    const engine = createFormEngine();
    const synced = engine.sync(noteSchema, { show_note: 'no' });

    const settledPromise = engine.settle({
      show_note: 'yes',
      note: 'Submitted note',
    });
    const validationPromise = engine.validate({
      show_note: 'no',
      note: 'Ignored note',
    });
    const [settled, validation] = await Promise.all([
      settledPromise,
      validationPromise,
    ]);

    expect(settled?.isCurrent).toBe(false);
    expect(settled?.values).toEqual({
      show_note: 'yes',
      note: 'Submitted note',
    });
    expect(settled?.errors).toEqual({});
    expect(settled?.fields.note?.visible).toBe(true);
    expect(
      await settled?.parse({ show_note: 'yes', note: 'Submitted note' }),
    ).toEqual({
      show_note: 'yes',
      note: 'Submitted note',
    });
    expect(validation?.isCurrent).toBe(true);
    expect(validation?.errors).toEqual({});
    expect(
      await synced?.parse({ show_note: 'no', note: 'Ignored note' }),
    ).toEqual({
      show_note: 'no',
    });
  });

  it('marks an in-flight settle as not current when superseded by sync without altering live state', async () => {
    const engine = createFormEngine({
      jsfModify: { fields: longChainModify },
    });
    engine.sync(longChainSchema);

    const settledPromise = engine.settle({
      approved: 'yes',
      step_1: '',
      step_2: '',
      step_3: '',
      step_4: '',
      step_5: '',
      step_6: '',
      step_7: '',
    });
    const nextSynced = engine.sync(schema);
    const settled = await settledPromise;

    expect(settled?.isCurrent).toBe(false);
    expect(settled?.errors).toEqual({});
    expect(settled?.values.step_7).toBe('yes');
    expect(settled?.forcedPaths).toEqual(sevenSteps.map((step) => [step]));
    expect(nextSynced?.nodes.map((node) => node.name)).toEqual(['name']);
    expect(await engine.validate({ name: '' })).toMatchObject({
      isCurrent: true,
      errors: { name: expect.any(String) },
    });
  });

  it('seeds isolated settle passes from current values so conditional fieldsets report nested errors', async () => {
    const conditionalFieldsetSchema = {
      type: 'object',
      'x-rmt-meta': { jsfVersion: '1' },
      properties: {
        show_details: yesNo('Show details?'),
        details: {
          title: 'Details',
          type: 'object',
          properties: {
            note: {
              title: 'Note',
              type: 'string',
              'x-jsf-presentation': { inputType: 'text' },
            },
          },
          'x-jsf-presentation': { inputType: 'fieldset' },
        },
      },
      allOf: [
        {
          if: {
            properties: { show_details: { const: 'yes' } },
            required: ['show_details'],
          },
          then: {
            properties: {
              details: {
                required: ['note'],
              },
            },
          },
          else: {
            properties: {
              details: false,
            },
          },
        },
      ],
    };

    const engine = createFormEngine();
    const synced = engine.sync(conditionalFieldsetSchema, {
      show_details: 'no',
    });

    const first = engine.settle({
      show_details: 'yes',
      details: { note: '' },
    });
    const second = engine.settle({
      show_details: 'no',
      details: { note: 'Ignored' },
    });
    const [firstResult, secondResult] = await Promise.all([first, second]);

    expect(firstResult?.isCurrent).toBe(false);
    expect(firstResult?.errors).toEqual({
      details: { note: expect.any(String) },
    });
    expect(firstResult?.fields.details?.visible).toBe(true);
    expect(firstResult?.fields['details.note']?.visible).toBe(true);
    expect(secondResult?.isCurrent).toBe(true);
    expect(secondResult?.errors).toEqual({});
    expect(secondResult?.fields.details?.visible).toBe(false);
    expect(
      await synced?.parse({ show_details: 'no', details: { note: 'Ignored' } }),
    ).toEqual({ show_details: 'no' });
  });

  it('rebuilds live nodes and pass budget when an earlier forced value unlocks conditional schema defaults', async () => {
    const engine = createFormEngine();
    const synced = engine.sync(conditionalCascadeSchema, { trigger: 'no' });

    const settled = await engine.settle({
      trigger: '',
      details: { currency: 'USD', note: '' },
    });

    expect(settled?.isCurrent).toBe(true);
    expect(settled?.values).toEqual({
      trigger: 'yes',
      details: { currency: 'EUR', note: '' },
    });
    expect(settled?.forcedPaths).toEqual([
      ['trigger'],
      ['details', 'currency'],
    ]);
    expect(settled?.errors).toEqual({
      details: { note: expect.any(String) },
    });
    expect(settled?.fields['details.currency']).toMatchObject({
      visible: true,
      locked: true,
    });
    expect(settled?.fields['details.note']).toMatchObject({
      visible: true,
      locked: false,
    });
    expect(synced?.nodes.map((node) => node.name)).toEqual([
      'trigger',
      'details',
    ]);
    expect(synced?.nodes[1]?.children).toEqual([]);
  });

  it('rebuilds isolated passes and pass budget when an earlier forced value unlocks conditional schema defaults', async () => {
    const engine = createFormEngine();
    const synced = engine.sync(conditionalCascadeSchema, { trigger: 'no' });

    const first = engine.settle({
      trigger: '',
      details: { currency: 'USD', note: '' },
    });
    const second = engine.sync(schema);
    const firstResult = await first;

    expect(firstResult?.isCurrent).toBe(false);
    expect(firstResult?.values).toEqual({
      trigger: 'yes',
      details: { currency: 'EUR', note: '' },
    });
    expect(firstResult?.forcedPaths).toEqual([
      ['trigger'],
      ['details', 'currency'],
    ]);
    expect(firstResult?.errors).toEqual({
      details: { note: expect.any(String) },
    });
    expect(firstResult?.fields['details.currency']).toMatchObject({
      visible: true,
      locked: true,
    });
    expect(firstResult?.fields['details.note']).toMatchObject({
      visible: true,
      locked: false,
    });
    expect(synced?.nodes.map((node) => node.name)).toEqual([
      'trigger',
      'details',
    ]);
    expect(synced?.nodes[1]?.children).toEqual([]);
    expect(second?.nodes.map((node) => node.name)).toEqual(['name']);
  });

  it('handles a form with zero controls cleanly in one pass without warning', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const statementOnlySchema = {
        type: 'object',
        properties: {
          notice: {
            type: 'string',
            'x-jsf-presentation': {
              inputType: 'hidden',
              statement: { title: 'Notice', description: 'Read carefully' },
            },
          },
        },
      };
      const engine = createFormEngine();
      engine.sync(statementOnlySchema);

      const settled = await engine.settle({});

      expect(settled?.isCurrent).toBe(true);
      expect(settled?.errors).toEqual({});
      expect(settled?.forcedPaths).toEqual([]);
      expect(warnSpy).not.toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
    }
  });
});

describe.each(['x-jsf-fieldsets', 'x-rmt-flatFieldsets'] as const)(
  'flat fieldsets via %s',
  (fieldsetsKey) => {
    const flatFieldsetSchema = {
      type: 'object',
      'x-rmt-meta': { jsfVersion: '1' },
      properties: {
        first_name: {
          title: 'First name',
          type: 'string',
          'x-jsf-presentation': { inputType: 'text' },
        },
        show_compensation: {
          title: 'Include compensation?',
          type: 'string',
          oneOf: [
            { const: 'yes', title: 'Yes' },
            { const: 'no', title: 'No' },
          ],
          'x-jsf-presentation': { inputType: 'radio' },
        },
        annual_salary: {
          title: 'Annual salary',
          type: 'string',
          'x-jsf-presentation': { inputType: 'text' },
        },
        job_title: {
          title: 'Job title',
          type: 'string',
          'x-jsf-presentation': { inputType: 'text' },
        },
        bonus_amount: {
          title: 'Bonus amount',
          type: 'string',
          'x-jsf-presentation': { inputType: 'text' },
        },
      },
      required: ['first_name', 'annual_salary'],
      'x-jsf-order': [
        'first_name',
        'show_compensation',
        'annual_salary',
        'job_title',
        'bonus_amount',
      ],
      allOf: [
        {
          if: {
            properties: { show_compensation: { const: 'no' } },
            required: ['show_compensation'],
          },
          then: {
            properties: {
              annual_salary: false,
              bonus_amount: false,
            },
          },
        },
      ],
      [fieldsetsKey]: {
        compensation: {
          title: 'Compensation',
          description: 'Salary and bonus details.',
          propertiesByName: ['annual_salary', 'bonus_amount'],
        },
      },
    };

    it('builds a fieldset-flat node at the first grouped field while keeping values flat', async () => {
      const engine = createFormEngine();
      const form = engine.sync(flatFieldsetSchema);

      expect(form?.nodes.map((node) => [node.name, node.kind])).toEqual([
        ['first_name', 'control'],
        ['show_compensation', 'control'],
        ['compensation', 'fieldset-flat'],
        ['job_title', 'control'],
      ]);

      const compensation = form?.nodes[2];
      expect(compensation?.meta({})).toMatchObject({
        type: 'fieldset-flat',
        label: 'Compensation',
        description: 'Salary and bonus details.',
      });
      expect(compensation?.children.map((child) => child.name)).toEqual([
        'annual_salary',
        'bonus_amount',
      ]);

      const defaults = form?.initialValues({
        first_name: 'Ada',
        annual_salary: '90000',
        bonus_amount: '5000',
      });
      expect(defaults).toMatchObject({
        first_name: 'Ada',
        annual_salary: '90000',
        bonus_amount: '5000',
      });
      expect(defaults).not.toHaveProperty('compensation');

      const missing = await engine.validate({
        first_name: 'Ada',
        show_compensation: 'yes',
        annual_salary: '',
      });
      expect(missing?.errors).toHaveProperty('annual_salary');

      const validValues = {
        first_name: 'Ada',
        show_compensation: 'yes',
        annual_salary: '90000',
        job_title: 'Engineer',
        bonus_amount: '5000',
      };
      const valid = await engine.validate(validValues);
      expect(valid?.errors).toEqual({});
      expect(await valid?.parse(validValues)).toEqual(validValues);
    });

    it('hides the fieldset-flat node when validation hides all its children and it has no description', async () => {
      const schemaWithoutDescription = {
        ...flatFieldsetSchema,
        [fieldsetsKey]: {
          compensation: {
            title: 'Compensation',
            propertiesByName: ['annual_salary', 'bonus_amount'],
          },
        },
      };
      const engine = createFormEngine();
      const form = engine.sync(schemaWithoutDescription);
      const compensation = form?.nodes.find(
        (node) => node.name === 'compensation',
      );

      await engine.validate({ first_name: 'Ada', show_compensation: 'yes' });
      expect(compensation?.isVisible({ show_compensation: 'yes' })).toBe(true);

      await engine.validate({ first_name: 'Ada', show_compensation: 'no' });
      expect(compensation?.isVisible({ show_compensation: 'no' })).toBe(false);
    });

    it('keeps a fieldset-flat node with a description visible when validation hides all its children', async () => {
      const engine = createFormEngine();
      const form = engine.sync(flatFieldsetSchema);
      const compensation = form?.nodes.find(
        (node) => node.name === 'compensation',
      );

      await engine.validate({ first_name: 'Ada', show_compensation: 'no' });
      expect(compensation?.isVisible({ show_compensation: 'no' })).toBe(true);
    });

    it('settles forced values, pass budgets, and field states inside flat fieldsets with flat paths', async () => {
      const settleFlatSchema = {
        type: 'object',
        'x-rmt-meta': { jsfVersion: '1' },
        properties: {
          compensation: {
            title: 'Compensation summary',
            type: 'string',
            'x-jsf-presentation': { inputType: 'text' },
          },
          currency: {
            title: 'Currency',
            type: 'string',
            const: 'EUR',
            default: 'EUR',
            'x-jsf-presentation': { inputType: 'text' },
          },
          locked_note: {
            title: 'Locked note',
            type: 'string',
            default: 'Standard',
            readOnly: true,
            'x-jsf-presentation': { inputType: 'text' },
          },
        },
        'x-jsf-order': ['compensation', 'currency', 'locked_note'],
        [fieldsetsKey]: {
          compensation: {
            title: 'Compensation',
            propertiesByName: ['currency', 'locked_note'],
          },
        },
      };
      const engine = createFormEngine();
      engine.sync(settleFlatSchema);

      const settled = await engine.settle({
        compensation: 'Competitive',
        currency: 'USD',
        locked_note: 'Changed',
      });

      expect(settled?.values).toEqual({
        compensation: 'Competitive',
        currency: 'EUR',
        locked_note: 'Standard',
      });
      expect(settled?.forcedPaths).toEqual([['currency'], ['locked_note']]);
      expect(settled?.fields.compensation).toMatchObject({
        visible: true,
        locked: false,
      });
      expect(settled?.fields.compensation?.meta.type).toBe('text');
      expect(settled?.fields['fieldset-flat:compensation']).toMatchObject({
        visible: true,
        locked: false,
      });
      expect(settled?.fields['fieldset-flat:compensation']?.meta.type).toBe(
        'fieldset-flat',
      );
      expect(settled?.fields.currency).toMatchObject({
        visible: true,
        locked: false,
      });
      expect(settled?.fields.locked_note).toMatchObject({
        visible: true,
        locked: true,
      });
    });
  },
);
