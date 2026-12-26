import { describe, expect, it } from 'vitest';
import { createPlaneScheme, planeFloor, type PlaneTileKey, type PlaneTileView } from './scheme';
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

  it('passes over more than eight coarser levels with as many tiles to reach one that fits', () => {
    const scheme = createPlaneScheme(512);
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, bytesPerTile: 1, maxBytes: 3, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0,
    });
    // 2^29 is a tile edge at every level down to -20, so the view straddles two tiles until -21.
    const edge = 2 ** 29;
    const frame = pyramid.run({ box: [edge - 10, 100, edge + 10, 110], pxPerUnit: 2, ring: 0 }, 0, () => 1, all);
    expect(frame.level).toBe(-21);
  });

  it('goes back to the level the scale chose once a pan at the same scale lets it fit the bound', () => {
    const scheme = createPlaneScheme(256);
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, bytesPerTile: 1, maxBytes: 3, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0,
    });
    // Level 1's tiles are 128 units: this view straddles four of them, and one of level 0's.
    expect(pyramid.run({ box: [100, 100, 200, 200], pxPerUnit: 1.02, ring: 0 }, 0, () => 1, all).level).toBe(0);
    expect(pyramid.run({ box: [10, 10, 110, 110], pxPerUnit: 1.02, ring: 0 }, 1, () => 1, all).level).toBe(1);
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

describe('TilePyramid level under a byte bound, its screen tiles the floor', () => {
  it('counts a screen tile that is a floor tile once, keeping a level that fits only so', () => {
    const scheme = createPlaneScheme(256);
    const bounds = [10, 10, 400, 100];
    const floor = planeFloor(scheme, 256, bounds);
    expect(floor.map((k) => scheme.idOf(k))).toEqual(['0/0/0', '0/1/0']);
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, bytesPerTile: 1, maxBytes: 4, bytesOf: () => 1, release: () => {}, floor: () => floor, fadeMs: 0,
    });
    const frame = pyramid.run({ box: bounds, pxPerUnit: 1, ring: 0 }, 0, () => 1, all);
    expect(frame.level).toBe(0);
  });

  it('still coarsens where the screen tiles are not the floor', () => {
    const scheme = createPlaneScheme(256);
    const floor = planeFloor(scheme, 256, [10, 10, 400, 100]);
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, bytesPerTile: 1, maxBytes: 4, bytesOf: () => 1, release: () => {}, floor: () => floor, fadeMs: 0,
    });
    const frame = pyramid.run({ box: [1010, 10, 1400, 100], pxPerUnit: 1, ring: 0 }, 0, () => 1, all);
    expect(frame.level).toBeLessThan(0);
  });
});

describe('TilePyramid under a scheme with a top', () => {
  it('bakes at the top level without asking for the level above it', () => {
    const plane = createPlaneScheme(512);
    const topped = {
      ...plane,
      parentOf: (k: PlaneTileKey) => (k.z > 0 ? plane.parentOf(k) : null),
      wanted: (v: PlaneTileView, z: number) => {
        if (z < 0) throw new RangeError(`no level ${z}`);
        return plane.wanted(v, z);
      },
      levelFor: () => 0,
    };
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme: topped, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0,
    });
    const frame = pyramid.run({ box: [10, 10, 20, 20], pxPerUnit: 1, ring: 0 }, 0, () => 1, { ...all, tiles: 10 });
    expect(frame.baked).toBe(1);
    expect(frame.draws).toHaveLength(1);
  });
});
