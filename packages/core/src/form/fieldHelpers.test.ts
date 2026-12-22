import {
  fieldsetHasVisibleContent,
  shouldForceLockedDefault,
} from './fieldHelpers';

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
