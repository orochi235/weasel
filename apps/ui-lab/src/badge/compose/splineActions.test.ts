import { describe, expect, it } from 'vitest';
import { anchorAt } from './splineActions';
import type { SplineAnchor } from './splineAnchors';
import { polarPoint } from './splineGeometry';

describe('anchorAt', () => {
  it('takes the nearest dot under the press', () => {
    const anchors: SplineAnchor[] = [{ s: 0, r: 48, w: 1 }, { s: 0.5, r: 30, w: 1 }, { s: 1, r: 40, w: 1 }];
    const mid = polarPoint('octant', 0.5, 30);
    expect(anchorAt({ mode: 'octant', anchors }, mid)).toBe(1);
    expect(anchorAt({ mode: 'octant', anchors }, { x: 10, y: -5 })).toBe(-1);
  });

  it('reaches each of several dots at the center by pressing on its side', () => {
    const anchors: SplineAnchor[] = [
      { s: 0, r: 48, w: 1 }, { s: 0.1, r: 0, w: 1 }, { s: 0.9, r: 0, w: 1 }, { s: 1, r: 40, w: 1 },
    ];
    const input = { mode: 'quadrant' as const, anchors };
    expect(anchorAt(input, { x: 1, y: -0.1 })).toBe(1);
    expect(anchorAt(input, { x: 0.1, y: -1 })).toBe(2);
  });
});
