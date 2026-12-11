import { shouldForceLockedDefault } from './fieldHelpers';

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
