import { describe, expect, it } from 'vitest';
import { pressableSquares } from './hitSquares';

type Points = { x: number; y: number }[];
const shown = (points: Points, half: number, above?: Points) =>
  [...pressableSquares({ points, half }, above && { points: above, half: 8 })].sort((a, b) => a - b);

describe('pressableSquares', () => {
  it('leaves out squares that overlap, measured along each axis', () => {
    // 14.14 apart on the diagonal, and 10 along each axis: the squares overlap though the circles do not.
    expect(shown([{ x: 0, y: 0 }, { x: 10, y: 10 }], 6)).toEqual([]);
    expect(shown([{ x: 0, y: 0 }, { x: 13, y: 10 }], 6)).toEqual([0, 1]);
  });

  it('leaves out every one of a chain of overlapping squares, and keeps one clear of them', () => {
    expect(shown([{ x: -5, y: 0 }, { x: 4, y: 0 }, { x: 13, y: 0 }, { x: 40, y: 0 }], 6)).toEqual([3]);
  });

  it('compares no pairs among thousands of points in one cell', () => {
    let reads = 0;
    const point = (x: number) => ({ get x() { reads++; return x; }, y: 1 });
    const points = Array.from({ length: 5000 }, (_v, i) => point(1 + i / 5000));
    expect(shown([...points, point(100)], 6)).toEqual([5000]);
    expect(reads).toBeLessThan(points.length * 4);
  });

  it('leaves out a square wholly under the ones above it, one of them or several together', () => {
    expect(shown([{ x: 0, y: 0 }], 7, [{ x: 1, y: -1 }])).toEqual([]);
    expect(shown([{ x: 0, y: 0 }], 7, [{ x: 2, y: 0 }])).toEqual([0]);
    expect(shown([{ x: 0, y: 0 }], 7, [{ x: 5, y: 0 }, { x: -5, y: 0 }])).toEqual([]);
    expect(shown([{ x: 0, y: 0 }], 7, [{ x: 5, y: 5 }, { x: -5, y: 0 }])).toEqual([0]);
  });

  it('keeps one that only a covered square overlaps', () => {
    expect(shown([{ x: 0, y: 0 }, { x: 12, y: 0 }], 7, [{ x: 0, y: 0 }])).toEqual([1]);
    // The same with both in one cell of the grid.
    expect(shown([{ x: 1, y: 1 }, { x: 12, y: 1 }], 7, [{ x: 1, y: 1 }])).toEqual([1]);
  });
});
