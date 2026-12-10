import { getIn } from './path';

describe('getIn', () => {
  it('reads a nested key', () => {
    expect(getIn({ a: { b: 1 } }, ['a', 'b'])).toBe(1);
  });

  it('reads an array index', () => {
    expect(getIn({ a: [{ b: 2 }] }, ['a', 0, 'b'])).toBe(2);
  });

  it('gives undefined for a missing key', () => {
    expect(getIn({ a: { b: 1 } }, ['a', 'c'])).toBeUndefined();
  });

  it('gives undefined when a value in the middle of the path is null', () => {
    expect(getIn({ a: null }, ['a', 'b', 'c'])).toBeUndefined();
  });

  it('gives the source itself for an empty path', () => {
    const source = { a: 1 };

    expect(getIn(source, [])).toBe(source);
  });
});
