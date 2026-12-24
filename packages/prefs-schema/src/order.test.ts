import { describe, expect, it } from 'vitest';
import { resolveOrder } from './order';

describe('resolveOrder', () => {
  it('keeps stored keys that still exist, in stored order', () =>
    expect(resolveOrder(['a', 'b', 'c'], ['c', 'x', 'a'], 'schema')).toEqual(['c', 'b', 'a']));
  it('puts a key the store lacks at its schema index', () =>
    expect(resolveOrder(['a', 'n', 'b', 'c'], ['c', 'b', 'a'], 'schema')).toEqual(['c', 'n', 'b', 'a']));
  it("'end' puts a key the store lacks last", () =>
    expect(resolveOrder(['a', 'n', 'b'], ['b', 'a'], 'end')).toEqual(['b', 'a', 'n']));
  it('is the schema order with nothing stored', () =>
    expect(resolveOrder(['a', 'b'], undefined, 'schema')).toEqual(['a', 'b']));
  it('reads a key stored twice where it is first', () =>
    expect(resolveOrder(['a', 'b', 'c'], ['c', 'a', 'c'], 'end')).toEqual(['c', 'a', 'b']));
});

describe('resolveOrder over items sharing a key', () => {
  const items = ['a1', 'b1', 'a2', 'c1', 'b2'];
  const keyOf = (item: string): string => item[0]!;

  it('keeps every copy, together where the stored order names its key', () =>
    expect(resolveOrder(items, ['c', 'a'], 'end', keyOf)).toEqual(['c1', 'a1', 'a2', 'b1', 'b2']));
  it('leaves the copies of a key the store lacks where they stand among the rest', () => {
    expect(resolveOrder(items, ['c'], 'end', keyOf)).toEqual(['c1', 'a1', 'b1', 'a2', 'b2']);
    expect(resolveOrder(items, undefined, 'end', keyOf)).toEqual(items);
  });
  it('keeps every copy of a bare key', () =>
    expect(resolveOrder(['a', 'b', 'a'], ['b', 'a'], 'schema')).toEqual(['b', 'a', 'a']));
});

it('keeps stored buckets intact and missing items in schema order', () => {
  expect(resolveOrder(['a', 'b', 'c', 'a', 'a'], ['a'], 'schema')).toEqual(['a', 'a', 'a', 'b', 'c']);
});
