import { describe, expect, it } from 'vitest';
import { rectRegion, regionTakes } from './regionHit';

describe('regionTakes', () => {
  it('takes a rect with no height that a marquee partly crosses', () => {
    const region = rectRegion({ x: 0, y: 0, width: 10, height: 10 });
    const across = { x: 5, y: 5, width: 20, height: 0 };
    const along = { x: 5, y: 10, width: 20, height: 0 };
    expect(regionTakes(region, 'intersect', across, across, () => ({ kind: 'rect', ...across }))).toBe(true);
    expect(regionTakes(region, 'intersect', along, along, () => ({ kind: 'rect', ...along }))).toBe(false);
  });
});
