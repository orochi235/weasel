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

  it('clears the corner the closing line also names when the first anchor of a closed contour is cleared', () => {
    const closed = pathFromD('M 0 0 L 100 0 L 100 100 L 0 100 L 0 0 Z') as PolygonPath;
    const onTwin = withCorner(closed, 4, { shape: 'round', radius: 20 });
    expect(cornerFrameAt(withCorner(onTwin, 0, null), 0)?.trim).toBe(0);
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
    expect(lerpCorners({ ...square(), corners: [{ shape: 'round', radius: 10 }] }, { ...square(), corners: [{ shape: 1, radius: 30 }] }, 0.5)?.[0]?.radius).toBeCloseTo(20);
  });

  it('grows a corner from a spec of no radius as from a sharp one', () => {
    const mid = lerpCorners({ ...square(), corners: [{ shape: 'round', radius: 0 }] }, { ...square(), corners: [{ shape: 'bevel', radius: 20 }] }, 0.25)?.[0];
    expect(mid).toEqual({ shape: 'bevel', radius: 5 });
  });
});

it('interpolates one corner across both names of a closing line', () => {
  const path = pathFromD('M0 0 L100 0 L100 100 L0 100 L0 0 Z');
  const spec = { shape: 'round', radius: 20 } as const;
  const a = withCorner(path, 0, spec);
  const b = withCorner(a, 4, spec);
  expect(b.corners?.[0]).toBeNull();
  expect(lerpCorners(a, b, 0.5)).toEqual([spec]);
});

it('retains the sharp endpoint shape when a corner has no positive radius', () => {
  const a = withCorner(square(), 0, { shape: 'bevel', radius: 0 });
  const b = withCorner(square(), 0, { shape: 'round', radius: 20 });
  for (const t of [0, -0.1]) expect(lerpCorners(a, b, t)).toEqual(a.corners);
});
