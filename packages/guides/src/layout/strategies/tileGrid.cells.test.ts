import { describe, it, expect } from 'vitest';
import { tileGrid } from './tileGrid';

type P = { x: number; y: number; width: number; height: number };

const at = (id: string, x: number, y = 0, width = 0, height = 0) => ({ id, pose: { x, y, width, height } });

describe('tileGrid cells', () => {
  it('narrows its gaps rather than give a child a negative size when the container shrinks past them', () => {
    const layout = tileGrid<P>({ cols: 2, rows: 1, gap: 20 });
    const small = { id: 'C', bounds: { x: 0, y: 0, width: 10, height: 10 } };
    const got = layout.childPoses(small, [at('a', 0), at('b', 50)]);
    expect(got.get('a')).toEqual({ x: 0, y: 0, width: 0, height: 10 });
    expect(got.get('b')).toEqual({ x: 10, y: 0, width: 0, height: 10 });
    // Each keeps the cell it was placed in on the next pass.
    const again = layout.childPoses(small, [{ id: 'a', pose: got.get('a')! }, { id: 'b', pose: got.get('b')! }]);
    expect(again).toEqual(got);
  });

  it('keeps a child on the corner of the cell that placed it, at fractional pitches', () => {
    const layout = tileGrid<{ x: number; y: number }>({ cols: 10, rows: 1, cellToPose: (cell) => ({ x: cell.x, y: cell.y }) });
    const strip = { id: 'C', bounds: { x: 1, y: 0, width: 1, height: 1 } };
    const children = [2, 4, 9].map((i) => ({ id: `c${i}`, pose: { x: 1 + i * 0.1, y: 0 } }));
    const got = layout.childPoses(strip, children);
    for (const c of children) expect(got.get(c.id)).toEqual(c.pose);
  });
});
