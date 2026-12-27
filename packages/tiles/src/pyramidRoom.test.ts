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

describe('TilePyramid prefetch after a pan fills the cache', () => {
  it('evicts tiles nothing uses to bake the new ring, then settles with no more bakes', () => {
    let made = 0;
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, maxBytes: 4, minCount: 1, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0,
    });
    const at = (x: number): PlaneTileView => ({ box: [x, 10, x + 20, 30], pxPerUnit: 1, ring: 1 });
    const all = { ...budget, tiles: 100 };
    let f = 0;
    for (const x of [10, 266, 522, 778, 1034]) pyramid.run(at(x), f++, () => ++made, all);
    const v = at(1034);
    for (let i = 0; i < 5; i++) pyramid.run(v, f++, () => ++made, all);
    const near = new Set([...scheme.wanted(v, -1), ...scheme.wanted(v, 0)].map((w) => scheme.idOf(w.key)));
    const held = [...pyramid.cache.tiles()].map((t) => t.id);
    expect(held.every((id) => near.has(id))).toBe(true);
    expect(held.length).toBeGreaterThan(1);
    expect(pyramid.cache.bytes).toBeLessThanOrEqual(4);
    const before = made;
    const last = pyramid.run(v, f++, () => ++made, all);
    expect(made).toBe(before);
    expect(last.pending).toBe(0);
  });
});

describe('TilePyramid prefetch held back a frame for room', () => {
  it('asks for the frame in which old tiles become reclaimable and the prefetch fits', () => {
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, maxBytes: 2, minCount: 1, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0,
    });
    const all = { ...budget, tiles: 100 };
    const two: PlaneTileView = { box: [10, 10, 300, 100], pxPerUnit: 1, ring: 0 };
    let f = 0;
    for (; f < 3; f++) pyramid.run(two, f, () => 1, all);
    const jumped: PlaneTileView = { box: [5000, 5000, 5010, 5010], pxPerUnit: 1, ring: 0 };
    const parent = scheme.idOf(scheme.parentOf({ z: 0, x: 19, y: 19 })!);
    const first = pyramid.run(jumped, f++, () => 1, all);
    expect(pyramid.cache.get('0/19/19')).toBeDefined();
    expect(pyramid.cache.get(parent)).toBeUndefined();
    expect(first.pending).toBe(1);
    const second = pyramid.run(jumped, f++, () => 1, all);
    expect(pyramid.cache.get(parent)).toBeDefined();
    expect(second.pending).toBe(0);
    expect(pyramid.run(jumped, f++, () => 1, all).pending).toBe(0);
  });
});

describe('TilePyramid prefetch of tiles that take no bytes', () => {
  const view: PlaneTileView = { box: [300, 300, 310, 310], pxPerUnit: 1, ring: 1 };
  const setup = (bytesOf: (p: number) => number, bytesPerTile?: number) => new TilePyramid<PlaneTileKey, PlaneTileView, number>({
    scheme, maxBytes: 0, bytesOf, release: () => {}, floor: () => [], fadeMs: 0, ...(bytesPerTile === undefined ? {} : { bytesPerTile }),
  });

  it.each([undefined, 0])('bakes the ring under a bound of no bytes, with bytesPerTile %s', (per) => {
    const pyramid = setup(() => 0, per);
    pyramid.run(view, 0, () => 1, { ...budget, tiles: 1 });
    const frame = pyramid.run(view, 1, () => 1, { ...budget, tiles: 100 });
    for (const w of scheme.wanted(view, 0)) expect(pyramid.cache.get(scheme.idOf(w.key))).toBeDefined();
    expect(frame.pending).toBe(0);
  });

  it('settles where a ring tile that takes bytes does not fit', () => {
    const pyramid = setup((p) => p);
    const big = scheme.idOf(scheme.wanted(view, 0)[2]!.key);
    const bake = (k: PlaneTileKey) => (scheme.idOf(k) === big ? 1 : 0);
    const frames = Array.from({ length: 4 }, (_, i) => pyramid.run(view, i, bake, { ...budget, tiles: 100 }));
    expect(frames.at(-1)!.pending).toBe(0);
    expect(pyramid.cache.get(big)).toBeUndefined();
  });
});
