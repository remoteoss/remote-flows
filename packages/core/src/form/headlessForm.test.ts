import { createHeadlessForm, parseValuesForValidation } from './headlessForm';
import type { JSONSchemaFormResultWithFieldsets } from '../types';

describe('createHeadlessForm', () => {
  it('skips false schema properties while converting money values', () => {
    const form = createHeadlessForm(
      {
        type: 'object',
        properties: {
          unavailable: false,
          salary: {
            type: 'integer',
            'x-jsf-presentation': { type: 'money', currency: 'CAD' },
            'x-jsf-logic-computedAttrs': { default: 'salary_in_cents' },
          },
        },
        'x-jsf-logic': {
          computedValues: {
            salary_in_cents: { rule: { var: 'salary' } },
          },
        },
      },
      { salary: 123.45 },
    );

    expect(
      form.fields
        .filter((field) => field.type === 'money')
        .map(({ name, default: value }) => ({ name, value })),
    ).toEqual([{ name: 'salary', value: 12345 }]);
  });

  it('skips properties without presentation metadata while converting money values', () => {
    const form = createHeadlessForm(
      {
        type: 'object',
        properties: {
          note: { type: 'string' },
          salary: {
            type: 'integer',
            'x-jsf-presentation': { inputType: 'money', currency: 'CAD' },
            'x-jsf-logic-computedAttrs': { default: 'salary_in_cents' },
          },
        },
        'x-jsf-logic': {
          computedValues: {
            salary_in_cents: { rule: { var: 'salary' } },
          },
        },
      },
      { salary: 123.45 },
    );

    expect(
      form.fields
        .filter((field) => field.type === 'money')
        .map(({ name, default: value }) => ({ name, value })),
    ).toEqual([{ name: 'salary', value: 12345 }]);
  });
});

describe('parseValuesForValidation', () => {
  it('converts selected files with the converter it is given', async () => {
    const files = [{ name: 'contract.pdf', id: 'file-1' }];
    const convertFiles = vi.fn().mockResolvedValue([{ name: 'converted.pdf' }]);
    const form = {
      fields: [{ name: 'contract', type: 'file', isVisible: true }],
    } as unknown as JSONSchemaFormResultWithFieldsets;

    const result = await parseValuesForValidation(
      form,
      'buildOnce',
      { contract: files },
      convertFiles,
    );

    expect(convertFiles).toHaveBeenCalledWith(files);
    expect(result).toEqual({ contract: [{ name: 'converted.pdf' }] });
  });

  it('passes non-plain file objects through untouched by default', async () => {
    class MockFile {
      readonly #name: string;
      constructor(name: string) {
        this.#name = name;
      }
      get name() {
        return this.#name;
      }
    }

    const file = new MockFile('contract.pdf');
    const form = {
      fields: [{ name: 'contract', type: 'file', isVisible: true }],
    } as unknown as JSONSchemaFormResultWithFieldsets;

    const result = await parseValuesForValidation(form, 'buildOnce', {
      contract: [file],
    });

    expect(result.contract).toEqual([file]);
    expect((result.contract as unknown[])[0]).toBe(file);
  });
});
