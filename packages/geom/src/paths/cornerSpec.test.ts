import { describe, expect, it } from 'vitest';
import { polygonFromPoints } from './builder';
import { cornerFrameAt } from './corners';
import { pathFromD } from './pathFromD';
import { lerpCorners, withCorner, withCorners } from './cornerSpec';
import type { PolygonPath } from '../path';

const square = () => polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]);

describe('withCorner', () => {
  it('refuses an index that numbers no anchor', () => {
    for (const index of [Infinity, NaN, -1, 1.5, 4]) {
      expect(() => withCorner(square(), index, { shape: 'round', radius: 5 })).toThrow(RangeError);
    }
    expect(withCorner(square(), 3, { shape: 'round', radius: 5 }).corners?.[3]).toEqual({ shape: 'round', radius: 5 });
  });

  it('lets a spec written on the first anchor of a closed contour govern the corner its closing line also names', () => {
    const closed = pathFromD('M 0 0 L 100 0 L 100 100 L 0 100 L 0 0 Z') as PolygonPath;
    const onTwin = withCorner(closed, 4, { shape: 'round', radius: 20 });
    expect(cornerFrameAt(withCorner(onTwin, 0, { shape: 'round', radius: 0 }), 0)?.trim).toBe(0);
  });
});

describe('withCorners', () => {
  it('sets every entry in order', () => {
    const out = withCorners(square(), [
      { index: 1, spec: { shape: 'round', radius: 5 } },
      { index: 2, spec: { shape: 'bevel', radius: 7 } },
      { index: 1, spec: null },
    ]);
    expect(out.corners).toEqual([null, null, { shape: 'bevel', radius: 7 }]);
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
