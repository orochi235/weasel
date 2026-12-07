import { describe, expect, it } from 'vitest';
import { polygonFromPoints } from './builder';
import { withCorner } from './cornerSpec';

const square = () => polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]);

describe('withCorner', () => {
  it('refuses an index that numbers no anchor', () => {
    for (const index of [Infinity, NaN, -1, 1.5, 4]) {
      expect(() => withCorner(square(), index, { shape: 'round', radius: 5 })).toThrow(RangeError);
    }
    expect(withCorner(square(), 3, { shape: 'round', radius: 5 }).corners?.[3]).toEqual({ shape: 'round', radius: 5 });
  });
});
