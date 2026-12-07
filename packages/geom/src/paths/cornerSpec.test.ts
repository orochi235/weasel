import { describe, expect, it } from 'vitest';
import { polygonFromPoints } from './builder';
import { lerpCorners, withCorner } from './cornerSpec';

const square = () => polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]);

describe('withCorner', () => {
  it('refuses an index that numbers no anchor', () => {
    for (const index of [Infinity, NaN, -1, 1.5, 4]) {
      expect(() => withCorner(square(), index, { shape: 'round', radius: 5 })).toThrow(RangeError);
    }
    expect(withCorner(square(), 3, { shape: 'round', radius: 5 }).corners?.[3]).toEqual({ shape: 'round', radius: 5 });
  });
});

describe('lerpCorners', () => {
  it('grows the radius between a keyword and the number that spells the same shape', () => {
    expect(lerpCorners([{ shape: 'round', radius: 10 }], [{ shape: 1, radius: 30 }], 0.5)?.[0]?.radius).toBeCloseTo(20);
  });

  it('grows a corner from a spec of no radius as from a sharp one', () => {
    const mid = lerpCorners([{ shape: 'round', radius: 0 }], [{ shape: 'bevel', radius: 20 }], 0.25)?.[0];
    expect(mid).toEqual({ shape: 'bevel', radius: 5 });
  });
});
