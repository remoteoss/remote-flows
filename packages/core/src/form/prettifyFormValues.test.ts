import { prettifyFormValues } from './prettifyFormValues';

describe('prettifyFormValues', () => {
  it('returns an empty object when fields are undefined', () => {
    expect(prettifyFormValues({ name: 'Ada' }, undefined)).toEqual({});
  });

  it('drops invisible and deprecated fields', () => {
    const fields = [
      { name: 'visible', type: 'text', label: 'Visible', isVisible: true },
      { name: 'hidden', type: 'text', label: 'Hidden', isVisible: false },
      { name: 'old', type: 'text', label: 'Old', deprecated: true },
    ];

    expect(
      prettifyFormValues({ visible: 'ok', hidden: 'no', old: 'no' }, fields),
    ).toEqual({
      visible: { prettyValue: 'ok', label: 'Visible', inputType: 'text' },
      hidden: undefined,
      old: undefined,
    });
  });

  it('maps radio and select options and uses the provided stripHtml hook', () => {
    const stripHtml = (html: string | undefined | null) =>
      html?.replace(/<[^>]+>/g, '');
    const fields = [
      {
        name: 'plan',
        type: 'select',
        label: '<b>Plan</b>',
        options: [{ value: 'pro', label: '<i>Pro</i>' }],
      },
    ];

    expect(prettifyFormValues({ plan: 'pro' }, fields, { stripHtml })).toEqual({
      plan: { prettyValue: 'Pro', label: 'Plan', inputType: 'select' },
    });
  });

  it('converts money values from cents unless skipMoneyConversion is set', () => {
    const fields = [
      { name: 'salary', type: 'money', label: 'Salary', currency: 'EUR' },
    ];

    expect(prettifyFormValues({ salary: 5000000 }, fields)).toEqual({
      salary: {
        prettyValue: 50000,
        label: 'Salary',
        inputType: 'money',
        currency: 'EUR',
      },
    });

    expect(
      prettifyFormValues({ salary: 50000 }, fields, {
        skipMoneyConversion: true,
      }),
    ).toEqual({
      salary: {
        prettyValue: 50000,
        label: 'Salary',
        inputType: 'money',
        currency: 'EUR',
      },
    });
  });

  it('prettifies nested fieldsets and group-arrays', () => {
    const fields = [
      {
        name: 'benefit',
        type: 'fieldset',
        label: 'Health',
        fields: [
          {
            name: 'value',
            type: 'select',
            label: 'Choice',
            options: [{ value: 'yes', label: 'Yes' }],
          },
        ],
      },
      {
        name: 'items',
        type: 'group-array',
        label: 'Items',
        fields: () => [
          {
            name: 'items[0].title',
            nameKey: 'title',
            type: 'text',
            label: 'Title',
          },
        ],
      },
    ];

    expect(
      prettifyFormValues(
        { benefit: { value: 'yes' }, items: [{ title: 'One' }] },
        fields,
      ),
    ).toEqual({
      benefit: {
        prettyValue: 'Yes',
        label: 'Health',
        inputType: 'fieldset',
      },
      items: {
        '0': {
          title: { prettyValue: 'One', label: 'Title', inputType: 'text' },
        },
      },
    });
  });
});
