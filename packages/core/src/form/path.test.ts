import { getIn, setIn } from './path';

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

describe('setIn', () => {
  it('sets a nested key without mutating the source', () => {
    const source = { a: { b: 1, keep: true }, sibling: 'ok' };

    const updated = setIn(source, ['a', 'b'], 2);

    expect(updated).toEqual({ a: { b: 2, keep: true }, sibling: 'ok' });
    expect(source).toEqual({ a: { b: 1, keep: true }, sibling: 'ok' });
  });

  it('sets an array row field without mutating the source array or row', () => {
    const row0 = { label: 'Q1', amount: '100' };
    const row1 = { label: 'Q2', amount: '200' };
    const source = { bonuses: [row0, row1] };

    const updated = setIn(source, ['bonuses', 0, 'amount'], '500');

    expect(updated).toEqual({
      bonuses: [
        { label: 'Q1', amount: '500' },
        { label: 'Q2', amount: '200' },
      ],
    });
    expect(source.bonuses[0]).toBe(row0);
    expect(row0.amount).toBe('100');
    expect((updated.bonuses as unknown[])[1]).toBe(row1);
  });

  it('creates missing intermediate objects along the path', () => {
    const source = {};

    expect(setIn(source, ['details', 'currency'], 'EUR')).toEqual({
      details: { currency: 'EUR' },
    });
    expect(source).toEqual({});
  });

  it('returns the source itself for an empty path', () => {
    const source = { a: 1 };

    expect(setIn(source, [], 2)).toBe(source);
  });
});
