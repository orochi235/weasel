import { describe, expect, it } from 'vitest';
import { sortedRows, valueOf } from './rowSort';

interface Row { id: string; v: string | number | null }
const rows = (vs: readonly (string | number | null)[]): Row[] => vs.map((v, i) => ({ id: `r${i}`, v }));
const order = (vs: readonly (string | number | null)[], direction: 'asc' | 'desc' = 'asc') =>
  sortedRows(rows(vs), [{ id: 'v', header: 'V' }], { columnId: 'v', direction }).map((r) => r.v);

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

  it('reads nothing every object inherits', () => {
    expect(valueOf<object>({ id: 'constructor', header: 'C' })({})).toBeUndefined();
  });
});
