import {
  arePlainValuesEqual,
  getInitialValues,
  parseJSFToValidate,
} from './form';

describe('parseJSFToValidate', () => {
  it('converts numeric zero, keeps false and omits empty fields', async () => {
    const toCents = vi.fn((amount: number) => amount * 100);
    const fields = [
      { name: 'allowances', type: 'number' },
      { name: 'withholding', type: 'money' },
      { name: 'exempt', type: 'checkbox' },
      { name: 'blank', type: 'money' },
      { name: 'missing', type: 'number' },
      { name: 'unset', type: 'number' },
      {
        name: 'adjustment',
        type: 'money',
        transformValueToAPI: () => toCents,
      },
    ];

    const result = await parseJSFToValidate(
      {
        allowances: 0,
        withholding: 0,
        exempt: false,
        blank: '',
        missing: undefined,
        unset: null,
        adjustment: 0,
      },
      fields,
      { convertFiles: async () => [] },
    );

    expect(toCents).toHaveBeenCalledWith(0);
    expect(result).toStrictEqual({
      allowances: 0,
      withholding: 0,
      exempt: false,
      adjustment: 0,
    });
  });

  it('keeps zero and false in fieldsets and array rows', async () => {
    const amount = { name: 'amount', type: 'money' };
    const exempt = { name: 'exempt', type: 'checkbox' };
    const note = { name: 'note', type: 'text' };
    const fields = [
      {
        name: 'details',
        type: 'fieldset',
        fields: [amount, exempt, note],
      },
      { name: 'rows', type: 'group-array', fields: [amount, note] },
    ];

    const result = await parseJSFToValidate(
      {
        details: { amount: 0, exempt: false, note: '' },
        rows: [
          { amount: 0, note: undefined },
          { amount: 12.5, note: '' },
        ],
      },
      fields,
      { convertFiles: async () => [] },
    );

    expect(result).toStrictEqual({
      details: { amount: 0, exempt: false },
      rows: [{ amount: 0 }, { amount: 1250 }],
    });
  });

  it.each([false, true])(
    'sanitizes only string text values (partial validation: %s)',
    async (isPartialValidation) => {
      const fields = [
        { name: 'reference', type: 'text' },
        { name: 'description', type: 'textarea' },
        { name: 'note', type: 'text' },
      ];

      const result = await parseJSFToValidate(
        { reference: 0, description: false, note: 'a\0b' },
        fields,
        { isPartialValidation, convertFiles: async () => [] },
      );

      expect(result).toStrictEqual({
        reference: 0,
        description: false,
        note: 'ab',
      });
    },
  );
});

describe('getInitialValues', () => {
  it.each([
    { saved: undefined, schemaDefault: 5000, expected: 50 },
    { saved: '', schemaDefault: 5000, expected: 50 },
    { saved: null, schemaDefault: 0, expected: 0 },
    { saved: 2500, schemaDefault: 5000, expected: 25 },
    { saved: 0, schemaDefault: 5000, expected: 0 },
    { saved: undefined, schemaDefault: '', expected: '' },
    { saved: undefined, schemaDefault: undefined, expected: '' },
  ])(
    'initializes money as $expected with saved value $saved and schema default $schemaDefault',
    ({ saved, schemaDefault, expected }) => {
      const fields = [
        { name: 'amount', type: 'money', default: schemaDefault },
      ];

      expect(getInitialValues(fields, { amount: saved })).toEqual({
        amount: expected,
      });
    },
  );
});

describe('parseJSFToValidate file conversion', () => {
  const fileField = {
    name: 'contract',
    type: 'file',
    isVisible: true,
  };

  it('hands the selected files to the converter it is given', async () => {
    const files = [{ name: 'contract.pdf', id: 'file-1' }];
    const convertFiles = vi.fn().mockResolvedValue([{ name: 'converted.pdf' }]);

    const result = await parseJSFToValidate({ contract: files }, [fileField], {
      convertFiles,
    });

    expect(convertFiles).toHaveBeenCalledTimes(1);
    expect(convertFiles).toHaveBeenCalledWith(files);
    expect(result).toEqual({ contract: [{ name: 'converted.pdf' }] });
  });

  it('does not call the converter when no file is selected', async () => {
    const convertFiles = vi.fn();

    await parseJSFToValidate({ contract: undefined }, [fileField], {
      convertFiles,
    });

    expect(convertFiles).not.toHaveBeenCalled();
  });
});

describe('arePlainValuesEqual', () => {
  it('detects differences involving sparse arrays in either argument order', () => {
    const sparse = Array(1);

    expect(arePlainValuesEqual(sparse, ['old'])).toBe(false);
    expect(arePlainValuesEqual(['old'], sparse)).toBe(false);
    expect(arePlainValuesEqual(sparse, [undefined])).toBe(false);
    expect(arePlainValuesEqual([undefined], sparse)).toBe(false);
    expect(arePlainValuesEqual(Array(1), Array(1))).toBe(true);
  });
});
