import { describe, expect, it } from 'vitest';
import { createStamps, createTableMoves } from './tableMoves';

describe('createTableMoves', () => {
  it('adds every move on a row, however many passes the table has run', () => {
    const moves = createTableMoves(1);
    const a = moves.move(0, [1]);
    const b = moves.move(0, [1]);
    const columns = { cols: Float64Array.of(1, 2), tags: Int32Array.of(a.place.tag, b.place.tag), count: 2 };
    const shown = new Float64Array(1);
    const stamp = createStamps(1);
    for (const pass of [1, 2 ** 31, 2 ** 32 + 1]) {
      moves.add(shown, Float64Array.of(10), null, null, columns, stamp, pass, () => true);
      expect(shown[0]).toBe(13);
    }
  });
});
