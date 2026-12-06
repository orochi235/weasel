import { describe, expect, it } from 'vitest';
import { createPlaneScheme, type PlaneTileKey, type PlaneTileView } from './scheme';
import { TilePyramid } from './pyramid';

const scheme = createPlaneScheme(256);

describe('TilePyramid.clear with a throwing release', () => {
  it('still forgets its level and holds a bake out before the clear as stale', () => {
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, { bad: boolean }>({
      scheme, bytesOf: () => 1, release: (p) => { if (p.bad) throw new Error('release'); }, floor: () => [], fadeMs: 0,
    });
    const all = { ms: Infinity, tiles: 100, clock: () => 0 };
    const near: PlaneTileView = { box: [10, 10, 20, 20], pxPerUnit: 1, ring: 0 };
    const far: PlaneTileView = { box: [5000, 10, 5010, 20], pxPerUnit: 1, ring: 0 };
    pyramid.run(far, 0, () => ({ bad: true }), all);
    pyramid.run(near, 1, () => null, all);
    expect(() => pyramid.clear()).toThrow('release');
    expect(pyramid.cache.count).toBe(0);
    const frame = pyramid.run(near, 2, () => ({ bad: false }), all);
    expect(frame.stale).toHaveLength(1);
  });
});
