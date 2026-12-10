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
    expect(node.meta().inputType).toBe('statement');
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
    expect(node.meta()).toMatchObject({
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

    expect(nodes.map((node) => node.meta().disabled)).toEqual([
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

    expect(nodes.map((node) => node.isVisible())).toEqual([true, false]);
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
});
