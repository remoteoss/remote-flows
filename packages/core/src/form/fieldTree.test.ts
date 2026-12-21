import { toFieldNodes } from './fieldTree';

const textField = (name: string) => ({
  name,
  type: 'text',
  inputType: 'text',
});

describe('toFieldNodes', () => {
  it('gives no node for a deprecated field', () => {
    const fields = [{ ...textField('nickname'), deprecated: true }];

    expect(toFieldNodes(() => fields)).toEqual([]);
  });

  it('gives no node for a hidden field without a statement', () => {
    const fields = [{ name: 'token', type: 'hidden', inputType: 'hidden' }];

    expect(toFieldNodes(() => fields)).toEqual([]);
  });

  it('gives a statement node for a hidden field with a statement', () => {
    const fields = [
      {
        name: 'notice',
        type: 'hidden',
        inputType: 'hidden',
        statement: { title: 'Heads up', description: 'Read this' },
      },
    ];

    const [node] = toFieldNodes(() => fields);

    expect(node.kind).toBe('statement');
    expect(node.meta({}).type).toBe('statement');
  });

  it('gives the multi-select type for a select that takes several values', () => {
    const fields = [
      {
        name: 'citizenship',
        type: 'select',
        inputType: 'select',
        multiple: true,
      },
    ];

    const [node] = toFieldNodes(() => fields);

    expect(node.meta({}).type).toBe('multi-select');
  });

  it('marks a field as multiple when it takes several values', () => {
    const country = {
      type: 'countries',
      inputType: 'countries',
    };
    const fields = [
      { ...country, name: 'multiple_flag', multiple: true },
      { ...country, name: 'array_type', jsonType: 'array' },
      { ...country, name: 'nullable_array', jsonType: ['array', 'null'] },
      { ...country, name: 'nullable_string', jsonType: ['string', 'null'] },
      { ...country, name: 'country' },
    ];

    const nodes = toFieldNodes(() => fields);

    expect(nodes.map((node) => node.meta({}).multiple)).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
  });

  it('gives the field type, not its input type', () => {
    const fields = [{ name: 'salary', type: 'text', inputType: 'money' }];

    const [node] = toFieldNodes(() => fields);

    expect(node.meta({}).type).toBe('text');
  });

  it('gives a control node with the field label, required flag and description', () => {
    const fields = [
      {
        ...textField('name'),
        label: 'Name',
        required: true,
        description: 'Your legal name',
      },
    ];

    const [node] = toFieldNodes(() => fields);

    expect(node.kind).toBe('control');
    expect(node.meta({})).toMatchObject({
      label: 'Name',
      required: true,
      description: 'Your legal name',
    });
  });

  it('marks disabled and read-only fields as disabled', () => {
    const fields = [
      { ...textField('country'), disabled: true },
      { ...textField('currency'), readOnly: true },
      textField('city'),
    ];

    const nodes = toFieldNodes(() => fields);

    expect(nodes.map((node) => node.meta({}).disabled)).toEqual([
      true,
      true,
      false,
    ]);
  });

  it('gives a fieldset node with its child fields', () => {
    const fields = [
      {
        name: 'address',
        type: 'fieldset',
        inputType: 'fieldset',
        fields: [textField('street'), textField('city')],
      },
    ];

    const [node] = toFieldNodes(() => fields);

    expect(node.kind).toBe('fieldset');
    expect(node.children.map((child) => child.name)).toEqual([
      'street',
      'city',
    ]);
  });

  it('gives an array node whose blank row has one empty value per child field', () => {
    const fields = [
      {
        name: 'dependants',
        type: 'group-array',
        inputType: 'group-array',
        fields: [textField('first_name'), textField('last_name')],
      },
    ];

    const [node] = toFieldNodes(() => fields);

    expect(node.kind).toBe('array');
    expect(node.array?.itemFields.map((child) => child.name)).toEqual([
      'first_name',
      'last_name',
    ]);
    expect(node.array?.blankRow()).toEqual({ first_name: '', last_name: '' });
  });

  it('is visible unless the field says it is not', () => {
    const fields = [
      { ...textField('shown') },
      { ...textField('hidden_by_rule'), isVisible: false },
    ];

    const nodes = toFieldNodes(() => fields);

    expect(nodes.map((node) => node.isVisible({}))).toEqual([true, false]);
  });

  it('is visible only when its dynamic properties say so for the current values', () => {
    const fields = [
      {
        ...textField('bonus_amount'),
        calculateDynamicProperties: (values: Record<string, unknown>) => ({
          isVisible: values.has_bonus === 'yes',
        }),
      },
    ];

    const [node] = toFieldNodes(() => fields);

    expect(node.isVisible({ has_bonus: 'yes' })).toBe(true);
    expect(node.isVisible({ has_bonus: 'no' })).toBe(false);
  });

  it('is not visible when the field is marked hidden', () => {
    const fields = [{ ...textField('internal_code'), hidden: true }];

    const [node] = toFieldNodes(() => fields);

    expect(node.isVisible({})).toBe(false);
  });

  it('gives the meta of the field with its dynamic properties applied', () => {
    const fields = [
      {
        ...textField('bonus_amount'),
        calculateDynamicProperties: () => ({ required: true }),
      },
    ];

    const [node] = toFieldNodes(() => fields);

    expect(node.meta({ has_bonus: 'yes' }).required).toBe(true);
  });

  it('ignores the dynamic properties of array row fields', () => {
    const fields = [
      {
        name: 'dependants',
        type: 'group-array',
        inputType: 'group-array',
        fields: [
          {
            ...textField('first_name'),
            calculateDynamicProperties: () => ({
              isVisible: false,
              required: true,
            }),
          },
          { ...textField('nickname'), hidden: true },
        ],
      },
    ];

    const [node] = toFieldNodes(() => fields);
    const [firstName, nickname] = node.array?.itemFields ?? [];

    expect(firstName.isVisible({})).toBe(true);
    expect(firstName.meta({}).required).toBe(false);
    expect(nickname.isVisible({})).toBe(false);
  });

  it('ignores the dynamic properties of fieldset children in array rows', () => {
    const fields = [
      {
        name: 'dependants',
        type: 'group-array',
        inputType: 'group-array',
        fields: [
          {
            name: 'contact',
            type: 'fieldset',
            inputType: 'fieldset',
            fields: [
              {
                ...textField('phone'),
                calculateDynamicProperties: (
                  values: Record<string, unknown>,
                ) => ({
                  isVisible: values.has_phone === 'yes',
                  required: true,
                }),
              },
            ],
          },
        ],
      },
    ];

    const [node] = toFieldNodes(() => fields);
    const [contact] = node.array?.itemFields ?? [];
    const [phone] = contact.children;

    expect(phone.isVisible({ has_phone: 'no' })).toBe(true);
    expect(phone.meta({ has_phone: 'yes' }).required).toBe(false);
  });

  it('gives the default value only for a locked field', () => {
    const fields = [
      { ...textField('locked'), disabled: true, default: 'fixed' },
      { ...textField('editable'), default: 'suggested' },
    ];

    const [locked, editable] = toFieldNodes(() => fields);

    expect(locked.lockedDefault({})).toBe('fixed');
    expect(editable.lockedDefault({})).toBeUndefined();
  });

  it('locks a default through dynamic properties only outside array rows', () => {
    const lockedByRule = {
      ...textField('currency'),
      calculateDynamicProperties: () => ({ readOnly: true, default: 'X' }),
    };
    const fields = [
      lockedByRule,
      {
        name: 'payments',
        type: 'group-array',
        inputType: 'group-array',
        fields: [lockedByRule],
      },
    ];

    const [topLevel, payments] = toFieldNodes(() => fields);
    const [rowField] = payments.array?.itemFields ?? [];

    expect(topLevel.meta({}).disabled).toBe(true);
    expect(topLevel.lockedDefault({})).toBe('X');
    expect(rowField.meta({}).disabled).toBe(false);
    expect(rowField.lockedDefault({})).toBeUndefined();
  });
});
