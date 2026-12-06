import { describe, expect, it } from 'vitest';
import { createPlaneScheme, type PlaneTileKey, type PlaneTileView } from './scheme';
import { TilePyramid, type TileBudget } from './pyramid';

const all: TileBudget = { ms: Infinity, tiles: 0, clock: () => 0 };

describe('TilePyramid level under a byte bound', () => {
  it('passes over coarser levels with as many tiles on screen to one with fewer that fits', () => {
    const scheme = createPlaneScheme(512);
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, bytesPerTile: 1, maxBytes: 3, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0,
    });
    const frame = pyramid.run({ box: [500, 0, 520, 10], pxPerUnit: 2, ring: 0 }, 0, () => 1, all);
    expect(frame.level).toBe(-1);
  });

  it('lists no level finer than the one it settles on, however many tiles the view would want there', () => {
    const plane = createPlaneScheme(512);
    const listed: number[] = [];
    const scheme = { ...plane, wanted: (v: PlaneTileView, z: number) => { listed.push(z); return plane.wanted(v, z); } };
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, bytesPerTile: 1, maxBytes: 128, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0,
    });
    const frame = pyramid.run({ box: [0, 0, 1e6, 1e6], pxPerUnit: 1 }, 0, () => 1, all);
    expect(frame.level).toBeLessThan(0);
    expect(Math.max(...listed)).toBe(frame.level);
  });
});
