import {
  fieldsetHasVisibleContent,
  getBlankRowValues,
  isForcedHiddenValue,
  resolveGroupArrayFields,
  shouldForceLockedDefault,
} from './fieldHelpers';

describe('resolveGroupArrayFields', () => {
  it('returns the array when fields is already an array', () => {
    const fields = [{ name: 'title', type: 'text' }];

    expect(resolveGroupArrayFields(fields)).toEqual(fields);
  });

  it('calls fields when it is a function and normalizes name from nameKey', () => {
    const fields = () => [
      { name: 'items.title', nameKey: 'title', type: 'text' },
      { name: 'notes', type: 'text' },
    ];

    expect(resolveGroupArrayFields(fields)).toEqual([
      { name: 'title', nameKey: 'title', type: 'text' },
      { name: 'notes', type: 'text' },
    ]);
  });

  it('returns an empty array when fields is undefined', () => {
    expect(resolveGroupArrayFields(undefined)).toEqual([]);
  });
});

describe('getBlankRowValues', () => {
  it('builds a blank row when fields is a function', () => {
    const fields = () => [
      { name: 'items.title', nameKey: 'title', type: 'text' },
      { name: 'tags', type: 'select', multiple: true },
    ];

    expect(getBlankRowValues(fields)).toEqual({ title: '', tags: [] });
  });
});

describe('isForcedHiddenValue', () => {
  it('only forces hidden fields whose const matches their default', () => {
    expect(
      isForcedHiddenValue({
        type: 'hidden',
        const: 'full_time',
        default: 'full_time',
      }),
    ).toBe(true);
    expect(
      isForcedHiddenValue({
        type: 'hidden',
        const: 'full_time',
        default: 'part_time',
      }),
    ).toBe(false);
    expect(
      isForcedHiddenValue({
        type: 'hidden',
        const: 'full_time',
      }),
    ).toBe(false);
    expect(
      isForcedHiddenValue({
        type: 'text',
        const: 'full_time',
        default: 'full_time',
      }),
    ).toBe(false);
  });

  it.each([false, 0, ''])(
    'forces a matching hidden falsy value %j',
    (value) => {
      expect(
        isForcedHiddenValue({ type: 'hidden', const: value, default: value }),
      ).toBe(true);
    },
  );
});

describe('shouldForceLockedDefault', () => {
  it('forces a locked default that differs from the current value', () => {
    expect(shouldForceLockedDefault('', 'EUR')).toBe(true);
  });

  it('does not force a locked default with the same content as the current value', () => {
    expect(shouldForceLockedDefault(['a', 'b'], ['a', 'b'])).toBe(false);
    expect(shouldForceLockedDefault({ code: 'EUR' }, { code: 'EUR' })).toBe(
      false,
    );
  });

  it('does not force a field without a locked default', () => {
    expect(shouldForceLockedDefault('USD', undefined)).toBe(false);
  });
});

describe('fieldsetHasVisibleContent', () => {
  it('counts a hidden field with a statement as visible content', () => {
    const fieldset = {
      fields: [
        {
          name: 'notice',
          type: 'hidden',
          inputType: 'hidden',
          statement: { title: 'Heads up', description: 'Read this' },
        },
      ],
    };

    expect(fieldsetHasVisibleContent(fieldset, {})).toBe(true);
  });

  it('ignores a hidden field without a statement', () => {
    const fieldset = {
      fields: [{ name: 'token', type: 'hidden', inputType: 'hidden' }],
    };

    expect(fieldsetHasVisibleContent(fieldset, {})).toBe(false);
  });

  it('uses the given resolver to resolve child visibility', () => {
    const fieldset = {
      fields: [
        {
          name: 'note',
          type: 'text',
          inputType: 'text',
          isVisible: false,
        },
      ],
    };
    const resolve = (field: Record<string, unknown>) => ({
      ...field,
      isVisible: true,
    });

    expect(fieldsetHasVisibleContent(fieldset, {}, resolve)).toBe(true);
  });
});
