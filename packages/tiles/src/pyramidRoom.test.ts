import { describe, expect, it } from 'vitest';
import { createPlaneScheme, type PlaneTileKey, type PlaneTileView } from './scheme';
import { TilePyramid, type TileBudget } from './pyramid';

const scheme = createPlaneScheme(256);
const budget: TileBudget = { ms: Infinity, tiles: 10, clock: () => 0 };

describe('TilePyramid prefetch with no room', () => {
  it('still rebakes a stale tile of the level above, which takes no more room', () => {
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, bytesPerTile: 1, maxBytes: 2, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0,
    });
    const parent = scheme.idOf({ z: 0, x: 0, y: 0 });
    pyramid.run({ box: [10, 10, 20, 20], pxPerUnit: 1, ring: 0 }, 0, () => 1, budget);
    expect(pyramid.cache.get(parent)).toBeDefined();
    const zoomed: PlaneTileView = { box: [10, 10, 20, 20], pxPerUnit: 2, ring: 0 };
    pyramid.run(zoomed, 1, () => null, budget);
    pyramid.dirtyAll();
    const asked: string[] = [];
    for (let f = 2; f < 5; f++) pyramid.run(zoomed, f, (k) => { asked.push(scheme.idOf(k)); return null; }, budget);
    expect(asked).toContain(parent);
  });
});

describe('TilePyramid prefetch on a cold cache', () => {
  it('bakes no more of the ring than its byte bound holds when it has no tile size to go by', () => {
    let made = 0;
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, maxBytes: 4, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0,
    });
    const frame = pyramid.run({ box: [10, 10, 20, 20], pxPerUnit: 1, ring: 1 }, 0, () => ++made, { ...budget, tiles: 100 });
    expect(made).toBe(4);
    expect(pyramid.cache.bytes).toBeLessThanOrEqual(4);
    expect(frame.pending).toBe(0);
  });
});
