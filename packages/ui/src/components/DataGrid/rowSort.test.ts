import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { sortedRows } from './rowSort';

interface Row { id: string; v: string | number | null }
const rows = (vs: readonly (string | number | null)[]): Row[] => vs.map((v, i) => ({ id: `r${i}`, v }));
const order = (vs: readonly (string | number | null)[], direction: 'asc' | 'desc' = 'asc', locale = 'en-US') =>
  sortedRows(rows(vs), [{ id: 'v', header: 'V' }], { columnId: 'v', direction }, locale).map((r) => r.v);

describe('sortedRows', () => {
  it('sorts text the way a reader does: by letter regardless of case, and digit runs as numbers', () => {
    expect(order(['cherry', 'Banana', 'apple'])).toEqual(['apple', 'Banana', 'cherry']);
    expect(order(['item10', 'item2'])).toEqual(['item2', 'item10']);
    expect(order(['zebra', 'été'])).toEqual(['été', 'zebra']);
  });

  it('puts numbers before text, whatever order the rows come in', () => {
    expect(order([5, '—', 3, null, 1])).toEqual([1, 3, 5, '—', null]);
    expect(order(['—', 1, 5, 3])).toEqual([1, 3, 5, '—']);
    expect(order([3, '—', 1], 'desc')).toEqual(['—', 3, 1]);
  });

  it('places an empty string last either way, as it does a null', () => {
    expect(order(['b', '', 'a', null])).toEqual(['a', 'b', '', null]);
    expect(order(['b', '', 'a'], 'desc')).toEqual(['b', 'a', '']);
  });

  it('orders text holding one number by that number: decimals, signs, and the same prefix or suffix', () => {
    expect(order(['1.5', '1.25', '1.3'])).toEqual(['1.25', '1.3', '1.5']);
    expect(order(['-5', '-10', '3'])).toEqual(['-10', '-5', '3']);
    expect(order(['$1.50', '$10', '$1.25', '-$2'])).toEqual(['-$2', '$1.25', '$1.50', '$10']);
    expect(order(['12.5%', '9%', '−1%'])).toEqual(['−1%', '9%', '12.5%']);
    expect(order(['1,200', '950'])).toEqual(['950', '1,200']);
  });
});

describe('a column with no accessor', () => {
  class Player {
    readonly id: string;
    readonly #points: number;
    constructor(id: string, points: number) {
      this.id = id;
      this.#points = points;
    }
    get score() { return this.#points * 10; }
  }

  it('reads a getter the row inherits from its class', () => {
    const players = [new Player('a', 3), new Player('b', 1), new Player('c', 2)];
    const sorted = sortedRows(players, [{ id: 'score', header: 'Score' }], { columnId: 'score', direction: 'asc' });
    expect(sorted.map((p) => p.id)).toEqual(['b', 'c', 'a']);
  });
});

it('orders mixed number and version strings independently of input order', () => {
  for (const [a, b, c] of [['1.9', '1.10', '1.9.0'], ['item 10', 'Item 2', 'item 2.0.0'], ['−1%', '4%', 'about 2%']]) {
    const expected = order([a!, b!, c!]);
    for (const permutation of [[a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]]) {
      expect(order(permutation as string[])).toEqual(expected);
    }
  }
});

it('keeps a transitive ordering across numbers and text', async () => {
  const affix = fc.constantFrom('', 'item ', '$', 'kg', '%');
  const value = fc.oneof(
    fc.constantFrom('item', 'Item 2.9.0', '1.9.0', '1.10', '1.9', 'item-2', 'item-10', '1.2K', '.5'),
    fc.tuple(affix, fc.integer({ min: -20, max: 20 }), fc.integer({ min: 0, max: 99 }), affix)
      .map(([prefix, whole, fraction, suffix]) => `${prefix}${whole}.${fraction}${suffix}`),
  );
  const compare = (a: string, b: string) => {
    if (a === b) return 0;
    const [forward] = order([a, b], 'asc', 'de-DE');
    const [backward] = order([b, a], 'asc', 'de-DE');
    return forward !== backward ? 0 : forward === a ? -1 : 1;
  };
  await fc.assert(fc.property(value, value, value, (a, b, c) => {
    const ab = compare(a, b);
    expect(ab + compare(b, a)).toBe(0);
    if (ab <= 0 && compare(b, c) <= 0) expect(compare(a, c)).toBeLessThanOrEqual(0);
  }));
});

it('reads decimals and grouped numbers in the grid locale', () => {
  expect(order(['1,9', '1.234,50', '1,10'], 'asc', 'de-DE')).toEqual(['1,10', '1,9', '1.234,50']);
  expect(order(['1.9', '1,234.50', '1.10'])).toEqual(['1.10', '1.9', '1,234.50']);
});

it('sorts default properties by their displayed text when they are neither numbers nor strings', () => {
  const input = [{ id: 'first', active: true, kind: { toString: () => 'Beta' } },
    { id: 'second', active: false, kind: { toString: () => 'Alpha' } }];
  for (const id of ['active', 'kind']) {
    expect(sortedRows(input, [{ id, header: id }], { columnId: id, direction: 'asc' })).toEqual([input[1], input[0]]);
  }
});

it('sorts identifier digits, compact magnitudes, and imported decimals by value', () => {
  expect(order(['item-10', 'item-2'])).toEqual(['item-2', 'item-10']);
  expect(order(['1.2K', '950'])).toEqual(['950', '1.2K']);
  expect(order(['1', '.5'], 'asc', 'de-DE')).toEqual(['.5', '1']);
});
