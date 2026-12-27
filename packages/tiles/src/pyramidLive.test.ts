/** Frames drawn live: past `maxLevel`, or at a level that is not finite. */
import { describe, expect, it } from 'vitest';
import { createPlaneScheme, type PlaneTileKey, type PlaneTileView } from './scheme';
import { TilePyramid, type TileBudget } from './pyramid';

const scheme = { ...createPlaneScheme(256), levelFor: (v: PlaneTileView) => Math.ceil(Math.log2(v.pxPerUnit)) };
const all: TileBudget = { ms: Infinity, tiles: 1000, clock: () => 0 };
const box = [10, 10, 1000, 1000];

describe.each([['past maxLevel', 64], ['at a level that is not finite', Infinity]])('TilePyramid drawing live %s', (_why, pxPerUnit) => {
  const setup = (minCount: number) => {
    const bounds = { maxBytes: 1000 };
    let floor: PlaneTileKey[] = [{ z: -3, x: 0, y: 0 }];
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, get maxBytes() { return bounds.maxBytes; }, minCount, maxLevel: 2, bytesOf: () => 1, release: () => {}, floor: () => floor, fadeMs: 0,
    });
    pyramid.run({ box, pxPerUnit: 1 }, 0, () => 1, all);
    return { pyramid, bounds, setFloor: (keys: PlaneTileKey[]) => { floor = keys; } };
  };

  it('trims to a byte bound that shrank, keeping the floor of now', () => {
    const { pyramid, bounds, setFloor } = setup(1);
    expect(pyramid.cache.bytes).toBeGreaterThan(20);
    setFloor([{ z: 0, x: 1, y: 1 }]);
    bounds.maxBytes = 1;
    const frame = pyramid.run({ box, pxPerUnit }, 1, () => { throw new Error('baked'); }, all);
    expect(frame).toMatchObject({ live: true, baked: 0, pending: 0, draws: [] });
    expect([...pyramid.cache.tiles()].map((t) => t.id)).toEqual(['0/1/1']);
  });

  it('keeps what a zoom back would draw while the bounds have not changed', () => {
    const { pyramid } = setup(1);
    const held = pyramid.cache.count;
    for (let f = 1; f < 5; f++) pyramid.run({ box, pxPerUnit }, f, () => 1, all);
    expect(pyramid.cache.count).toBe(held);
  });
});
