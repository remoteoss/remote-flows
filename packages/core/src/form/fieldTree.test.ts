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

  it('keeps a hidden control and its forced default without showing it', () => {
    const fields = [
      {
        name: 'work_schedule',
        type: 'hidden',
        inputType: 'hidden',
        const: 'full_time',
        default: 'full_time',
      },
    ];

    const [node] = toFieldNodes(() => fields);

    expect(node.kind).toBe('control');
    expect(node.isVisible({})).toBe(true);
    expect(node.meta({}).type).toBe('hidden');
    expect(node.meta({}).forcedValue).toBeNull();
    expect(node.lockedDefault({})).toBe('full_time');
  });

  it.each(['disabled', 'readOnly'])(
    'does not force a hidden schema default when %s without a const',
    (lockedFlag) => {
      const fields = [
        {
          name: 'ledger_source',
          type: 'hidden',
          inputType: 'hidden',
          default: 'schema_default',
          [lockedFlag]: true,
        },
      ];

      const [node] = toFieldNodes(() => fields);

      expect(node.kind).toBe('control');
      expect(node.lockedDefault({})).toBeUndefined();
    },
  );

  it('keeps a control when its resolved type changes from hidden to text and back', () => {
    const fields = [
      {
        name: 'note',
        type: 'hidden',
        inputType: 'hidden',
        calculateDynamicProperties: (values: Record<string, unknown>) => ({
          type: values.add_note === 'yes' ? 'text' : 'hidden',
          isVisible: values.available !== false,
        }),
      },
    ];

    const [node] = toFieldNodes(() => fields);

    expect(node.isVisible({})).toBe(true);
    expect(node.meta({}).type).toBe('hidden');
    expect(node.isVisible({ add_note: 'yes' })).toBe(true);
    expect(node.meta({ add_note: 'yes' }).type).toBe('text');
    expect(node.isVisible({ add_note: 'yes', available: false })).toBe(false);
    expect(node.isVisible({ add_note: 'no' })).toBe(true);
    expect(node.meta({ add_note: 'no' }).type).toBe('hidden');
  });

  it('gives a statement node for a hidden field with a statement', () => {
    const fields = [
      {
        name: 'notice',
        type: 'hidden',
        inputType: 'hidden',
        const: 'read',
        default: 'read',
        statement: { title: 'Heads up', description: 'Read this' },
      },
    ];

    const [node] = toFieldNodes(() => fields);

    expect(node.kind).toBe('statement');
    expect(node.meta({}).type).toBe('statement');
    expect(node.isVisible({})).toBe(true);
    expect(node.lockedDefault({})).toBeUndefined();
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

  it('gives the field name in its meta', () => {
    const fields = [textField('email')];

    const [node] = toFieldNodes(() => fields);

    expect(node.meta({}).name).toBe('email');
  });

  it('gives the field type, not its input type', () => {
    const fields = [{ name: 'salary', type: 'text', inputType: 'money' }];

    const [node] = toFieldNodes(() => fields);

    expect(node.meta({}).type).toBe('text');
  });

  it('exposes money currency unless the field defines an explicit currency prop', () => {
    const money = { type: 'money', inputType: 'money' };
    const fields = [
      { ...money, name: 'salary', currency: 'USD' },
      {
        ...money,
        name: 'bonus',
        currency: 'USD',
        additionalProps: { currency: 'EUR' },
      },
      { ...money, name: 'deduction' },
    ];

    const nodes = toFieldNodes(() => fields);

    expect(nodes.map((node) => node.meta({}).additionalProps)).toEqual([
      { currency: 'USD' },
      { currency: 'EUR' },
      {},
    ]);
  });

  it('gives the forced-value type and the forced value for a field whose value is fixed', () => {
    const fields = [{ ...textField('currency'), const: 'EUR', default: 'EUR' }];

    const [node] = toFieldNodes(() => fields);

    expect(node.meta({}).type).toBe('forced-value');
    expect(node.meta({}).forcedValue).toBe('EUR');
  });

  it('keeps the checkbox type for a checkbox whose value is fixed', () => {
    const fields = [
      {
        name: 'accept_terms',
        type: 'checkbox',
        inputType: 'checkbox',
        const: true,
        default: true,
      },
    ];

    const [node] = toFieldNodes(() => fields);

    expect(node.meta({}).type).toBe('checkbox');
    expect(node.meta({}).forcedValue).toBeNull();
  });

  it('keeps the field type when the default differs from the only allowed value', () => {
    const fields = [{ ...textField('currency'), const: 'EUR', default: 'USD' }];

    const [node] = toFieldNodes(() => fields);

    expect(node.meta({}).type).toBe('text');
    expect(node.meta({}).forcedValue).toBeNull();
  });

  it('gives the forced-value type for a field whose only allowed value is null', () => {
    const fields = [{ ...textField('note'), const: null, default: null }];

    const [node] = toFieldNodes(() => fields);

    expect(node.meta({}).type).toBe('forced-value');
    expect(node.lockedDefault({})).toBeNull();
  });

  it('keeps field types and only forces hidden fixed values in array rows', () => {
    const fields = [
      {
        name: 'payments',
        type: 'group-array',
        inputType: 'group-array',
        fields: [
          { ...textField('currency'), const: 'EUR', default: 'EUR' },
          {
            name: 'payment_method',
            type: 'hidden',
            inputType: 'hidden',
            const: 'bank_transfer',
            default: 'bank_transfer',
          },
        ],
      },
    ];

    const [payments] = toFieldNodes(() => fields);
    const [currency, paymentMethod] = payments.array?.itemFields ?? [];

    expect(currency.meta({}).type).toBe('text');
    expect(currency.meta({}).forcedValue).toBeNull();
    expect(currency.lockedDefault({})).toBeUndefined();
    expect(paymentMethod.meta({}).type).toBe('hidden');
    expect(paymentMethod.meta({}).forcedValue).toBeNull();
    expect(paymentMethod.lockedDefault({})).toBe('bank_transfer');
  });

  it('gives the forced-value type for a fieldset child whose value is fixed', () => {
    const fields = [
      {
        name: 'salary',
        type: 'fieldset',
        inputType: 'fieldset',
        fields: [
          { ...textField('currency'), const: 'EUR', default: 'EUR' },
          textField('amount'),
        ],
      },
    ];

    const [salary] = toFieldNodes(() => fields);
    const [currency, amount] = salary.children;

    expect(currency.meta({}).type).toBe('forced-value');
    expect(amount.meta({}).type).toBe('text');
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

  it('is not visible when none of a fieldset’s children is visible', () => {
    const fields = [
      {
        name: 'details',
        type: 'fieldset',
        inputType: 'fieldset',
        fields: [
          {
            ...textField('note'),
            calculateDynamicProperties: (values: Record<string, unknown>) => ({
              isVisible: values.has_bonus === 'yes',
            }),
          },
        ],
      },
    ];

    const [node] = toFieldNodes(() => fields);

    expect(node.isVisible({ has_bonus: 'no' })).toBe(false);
    expect(node.isVisible({ has_bonus: 'yes' })).toBe(true);
  });

  it('is visible when its only child is a statement node', () => {
    const fields = [
      {
        name: 'details',
        type: 'fieldset',
        inputType: 'fieldset',
        fields: [
          {
            name: 'notice',
            type: 'hidden',
            inputType: 'hidden',
            statement: { title: 'Heads up', description: 'Read this' },
          },
        ],
      },
    ];

    const [node] = toFieldNodes(() => fields);

    expect(node.isVisible({})).toBe(true);
    expect(node.children.map((child) => child.kind)).toEqual(['statement']);
  });

  it('is visible when the fieldset has its own content and no visible child', () => {
    const fields = [
      {
        name: 'details',
        type: 'fieldset',
        inputType: 'fieldset',
        description: 'Tell us more',
        fields: [{ ...textField('note'), isVisible: false }],
      },
    ];

    const [node] = toFieldNodes(() => fields);

    expect(node.isVisible({})).toBe(true);
  });

  it('is not visible when a nested fieldset has no visible children', () => {
    const fields = [
      {
        name: 'outer',
        type: 'fieldset',
        inputType: 'fieldset',
        fields: [
          {
            name: 'inner',
            type: 'fieldset',
            inputType: 'fieldset',
            fields: [
              {
                ...textField('note'),
                calculateDynamicProperties: (
                  values: Record<string, unknown>,
                ) => ({
                  isVisible: values.show_note === 'yes',
                }),
              },
            ],
          },
        ],
      },
    ];

    const [node] = toFieldNodes(() => fields);

    expect(node.isVisible({ show_note: 'no' })).toBe(false);
    expect(node.isVisible({ show_note: 'yes' })).toBe(true);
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

  it('keeps a control active for forcing when dynamic properties switch it to type hidden', () => {
    const fields = [
      {
        ...textField('internal_code'),
        calculateDynamicProperties: (values: Record<string, unknown>) =>
          values.hide
            ? { type: 'hidden', const: 'COMPUTED', default: 'COMPUTED' }
            : {},
      },
    ];

    const [node] = toFieldNodes(() => fields);

    expect(node.isVisible({ hide: false })).toBe(true);
    expect(node.isVisible({ hide: true })).toBe(true);
    expect(node.isSkipped({ hide: true })).toBe(false);
    expect(node.meta({ hide: true }).type).toBe('hidden');
    expect(node.meta({ hide: true }).forcedValue).toBeNull();
    expect(node.lockedDefault({ hide: true })).toBe('COMPUTED');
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

    expect(contact.isVisible({ has_phone: 'no' })).toBe(true);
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

  it('gives the forced value as the locked default of a field whose value is fixed', () => {
    const fields = [{ ...textField('currency'), const: 'EUR', default: 'EUR' }];

    const [node] = toFieldNodes(() => fields);

    expect(node.lockedDefault({})).toBe('EUR');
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

  it('resolves group-array itemFields and blankRow when fields is a function', () => {
    const fields = [
      {
        name: 'dependants',
        type: 'group-array',
        inputType: 'group-array',
        fields: () => [
          { ...textField('dependants.full_name'), nameKey: 'full_name' },
          { name: 'tags', type: 'select', inputType: 'select', multiple: true },
        ],
      },
    ];

    const [node] = toFieldNodes(() => fields);

    expect(node.kind).toBe('array');
    expect(node.array?.itemFields.map((field) => field.name)).toEqual([
      'full_name',
      'tags',
    ]);
    expect(node.array?.blankRow()).toEqual({ full_name: '', tags: [] });
  });

  it('groups fields from fieldsets into a fieldset-flat node at the first grouped field', () => {
    const fields = [
      textField('first_name'),
      textField('annual_salary'),
      textField('job_title'),
      textField('bonus_amount'),
    ];
    const fieldsets = {
      compensation: {
        title: 'Compensation',
        description: 'Base pay and bonus.',
        propertiesByName: ['annual_salary', 'bonus_amount'],
      },
    };

    const nodes = toFieldNodes(() => fields, fieldsets);

    expect(nodes.map((node) => [node.name, node.kind])).toEqual([
      ['first_name', 'control'],
      ['compensation', 'fieldset-flat'],
      ['job_title', 'control'],
    ]);
    const compensation = nodes[1];
    expect(compensation.meta({})).toMatchObject({
      type: 'fieldset-flat',
      label: 'Compensation',
      description: 'Base pay and bonus.',
    });
    expect(compensation.lockedDefault({})).toBeUndefined();
    expect(compensation.children.map((child) => child.name)).toEqual([
      'annual_salary',
      'bonus_amount',
    ]);
  });

  it('shows a fieldset-flat node only while at least one visible non-hidden child exists', () => {
    const fields = [
      {
        ...textField('bonus_amount'),
        calculateDynamicProperties: (values: Record<string, unknown>) => ({
          isVisible: values.has_bonus === 'yes',
        }),
      },
      {
        ...textField('internal_token'),
        calculateDynamicProperties: () => ({ type: 'hidden' }),
      },
      { name: 'slug', type: 'hidden', inputType: 'hidden' },
    ];
    const fieldsets = {
      compensation: {
        title: 'Compensation',
        propertiesByName: ['bonus_amount', 'internal_token', 'slug'],
      },
    };

    const [compensation] = toFieldNodes(() => fields, fieldsets);

    expect(compensation.isVisible({ has_bonus: 'no' })).toBe(false);
    expect(compensation.isVisible({ has_bonus: 'yes' })).toBe(true);
  });

  it('reads live mutations on flat fieldset children even when the group shares a child name', () => {
    const fields = [
      { ...textField('seniority_date'), isVisible: true, required: false },
      { ...textField('seniority_note'), isVisible: true, required: false },
    ];
    const fieldsets = {
      seniority_date: {
        title: 'Seniority date',
        propertiesByName: ['seniority_date', 'seniority_note'],
      },
    };

    const [group] = toFieldNodes(() => fields, fieldsets);

    expect(group.meta({}).type).toBe('fieldset-flat');
    expect(group.meta({}).label).toBe('Seniority date');
    expect(group.children[0].meta({}).required).toBe(false);

    fields[0].required = true;
    fields[0].isVisible = false;
    fields[1].isVisible = false;

    expect(group.children[0].meta({}).required).toBe(true);
    expect(group.isVisible({})).toBe(false);
  });

  it('hides a fieldset-flat node when its only visible child is a silent forced-value field', () => {
    const fields = [{ ...textField('currency'), const: 'EUR', default: 'EUR' }];
    const fieldsets = {
      compensation: {
        title: 'Compensation',
        propertiesByName: ['currency'],
      },
    };

    const [compensation] = toFieldNodes(() => fields, fieldsets);

    expect(compensation.isVisible({})).toBe(false);
  });

  it('keeps a fieldset-flat node visible when its forced-value child has a description or statement', () => {
    const fields = [
      {
        ...textField('currency'),
        const: 'EUR',
        default: 'EUR',
        description: 'Paid in EUR',
      },
      {
        ...textField('pay_frequency'),
        const: 'monthly',
        default: 'monthly',
        statement: { title: 'Monthly payroll' },
      },
      {
        ...textField('tax_regime'),
        const: 'standard',
        default: 'standard',
        statement: { description: 'Standard tax regime applies' },
      },
    ];
    const fieldsets = {
      by_description: {
        title: 'Currency',
        propertiesByName: ['currency'],
      },
      by_statement_title: {
        title: 'Pay frequency',
        propertiesByName: ['pay_frequency'],
      },
      by_statement_description: {
        title: 'Tax regime',
        propertiesByName: ['tax_regime'],
      },
    };

    const nodes = toFieldNodes(() => fields, fieldsets);

    expect(nodes.map((node) => node.isVisible({}))).toEqual([true, true, true]);
  });

  it('hides a fieldset-flat node when its only child is a nested fieldset with no visible content', () => {
    const fields = [
      {
        name: 'details',
        type: 'fieldset',
        inputType: 'fieldset',
        fields: [
          {
            ...textField('note'),
            calculateDynamicProperties: (values: Record<string, unknown>) => ({
              isVisible: values.show_note === 'yes',
            }),
          },
        ],
      },
    ];
    const fieldsets = {
      section: {
        title: 'Section',
        propertiesByName: ['details'],
      },
    };

    const [section] = toFieldNodes(() => fields, fieldsets);

    expect(section.isVisible({ show_note: 'no' })).toBe(false);
    expect(section.isVisible({ show_note: 'yes' })).toBe(true);
  });

  it('keeps a fieldset-flat node visible when it has its own description even if all children are hidden', () => {
    const fields = [
      {
        ...textField('bonus_amount'),
        calculateDynamicProperties: () => ({ isVisible: false }),
      },
    ];
    const fieldsets = {
      compensation: {
        title: 'Compensation',
        description: 'Explained by your payroll admin.',
        propertiesByName: ['bonus_amount'],
      },
    };

    const [compensation] = toFieldNodes(() => fields, fieldsets);

    expect(compensation.isVisible({})).toBe(true);
    expect(compensation.children[0].isVisible({})).toBe(false);
  });

  it('keeps a fieldset-flat node visible when its only child is a hidden field with a statement', () => {
    const fields = [
      {
        name: 'notice',
        type: 'hidden',
        inputType: 'hidden',
        statement: { title: 'Heads up', description: 'Read this' },
      },
    ];
    const fieldsets = {
      notices: {
        title: 'Notices',
        propertiesByName: ['notice'],
      },
    };

    const [notices] = toFieldNodes(() => fields, fieldsets);

    expect(notices.isVisible({})).toBe(true);
    expect(notices.children[0].kind).toBe('statement');
  });

  it('does not invoke calculateDynamicProperties or visibilityCondition while building flat fieldset nodes', () => {
    const calculateDynamicProperties = vi.fn(
      (values: Record<string, unknown>) => ({
        isVisible: (values.nested as { prop: string }).prop === 'yes',
        required: (values.nested as { prop: string }).prop === 'yes',
      }),
    );
    const visibilityCondition = vi.fn(
      (values: Record<string, unknown>) =>
        (values.nested as { prop: string }).prop === 'yes',
    );
    const fields = [
      {
        ...textField('bonus_amount'),
        calculateDynamicProperties,
        visibilityCondition,
      },
    ];
    const fieldsets = {
      compensation: {
        title: 'Compensation',
        propertiesByName: ['bonus_amount'],
      },
    };

    const [compensation] = toFieldNodes(() => fields, fieldsets);

    expect(calculateDynamicProperties).not.toHaveBeenCalled();
    expect(visibilityCondition).not.toHaveBeenCalled();
    expect(compensation.isVisible({ nested: { prop: 'yes' } })).toBe(true);
    expect(compensation.isVisible({ nested: { prop: 'no' } })).toBe(false);
    expect(
      compensation.children[0].meta({ nested: { prop: 'yes' } }).required,
    ).toBe(true);
  });

  it('keeps a flat fieldset and an unrelated top-level sibling field with the same name distinct', () => {
    const fields = [
      { ...textField('compensation'), required: false },
      { ...textField('annual_salary'), required: false },
    ];
    const fieldsets = {
      compensation: {
        title: 'Compensation details',
        propertiesByName: ['annual_salary'],
      },
    };

    const nodes = toFieldNodes(() => fields, fieldsets);

    expect(nodes.map((node) => [node.name, node.kind])).toEqual([
      ['compensation', 'control'],
      ['compensation', 'fieldset-flat'],
    ]);
    fields[0].required = true;
    fields[1].required = true;
    expect(nodes[0].meta({}).required).toBe(true);
    expect(nodes[1].meta({}).label).toBe('Compensation details');
    expect(nodes[1].children[0].meta({}).required).toBe(true);
  });

  it('reflects elements replaced in place inside the same fields array', () => {
    const fields = [
      { ...textField('job_title'), isVisible: true, required: false },
      { ...textField('annual_salary'), isVisible: true, required: false },
    ];
    const fieldsets = {
      compensation: {
        title: 'Compensation',
        propertiesByName: ['annual_salary'],
      },
    };

    const [jobTitle, compensation] = toFieldNodes(() => fields, fieldsets);

    expect(jobTitle.isVisible({})).toBe(true);
    expect(jobTitle.meta({}).required).toBe(false);
    expect(compensation.isVisible({})).toBe(true);
    expect(compensation.children[0].isVisible({})).toBe(true);
    expect(compensation.children[0].meta({}).required).toBe(false);

    fields[0] = { ...fields[0], isVisible: false, required: true };
    fields[1] = { ...fields[1], isVisible: false, required: true };

    expect(jobTitle.isVisible({})).toBe(false);
    expect(jobTitle.meta({}).required).toBe(true);
    expect(compensation.isVisible({})).toBe(false);
    expect(compensation.children[0].isVisible({})).toBe(false);
    expect(compensation.children[0].meta({}).required).toBe(true);
  });

  it('assigns a duplicated field name only to the first flat fieldset that lists it', () => {
    const fields = [
      textField('annual_salary'),
      textField('bonus_amount'),
      textField('equity'),
    ];
    const fieldsets = {
      compensation: {
        title: 'Compensation',
        propertiesByName: ['annual_salary', 'annual_salary', 'bonus_amount'],
      },
      extra_pay: {
        title: 'Extra pay',
        propertiesByName: ['bonus_amount', 'equity'],
      },
    };

    const nodes = toFieldNodes(() => fields, fieldsets);

    expect(nodes.map((node) => [node.name, node.kind])).toEqual([
      ['compensation', 'fieldset-flat'],
      ['extra_pay', 'fieldset-flat'],
    ]);
    expect(nodes[0].children.map((child) => child.name)).toEqual([
      'annual_salary',
      'bonus_amount',
    ]);
    expect(nodes[1].children.map((child) => child.name)).toEqual(['equity']);
  });
});
