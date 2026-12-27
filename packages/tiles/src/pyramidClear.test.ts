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

describe('TilePyramid frames whose trim runs a release that changes what is drawn', () => {
  const all = { ms: Infinity, tiles: 100, clock: () => 0 };
  const near: PlaneTileView = { box: [10, 10, 20, 20], pxPerUnit: 1, ring: 0 };
  const far: PlaneTileView = { box: [5000, 10, 5010, 20], pxPerUnit: 1, ring: 0 };

  it('draws nothing freed when a release during trim clears the pyramid', () => {
    let armed = false;
    const pyramid: TilePyramid<PlaneTileKey, PlaneTileView, number> = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, maxBytes: 2, minCount: 1, bytesOf: () => 1, floor: () => [], fadeMs: 0,
      release: () => { if (armed) { armed = false; pyramid.clear(); } },
    });
    let n = 0;
    pyramid.run(far, 0, () => ++n, all);
    pyramid.run(far, 1, () => ++n, all);
    armed = true;
    const frame = pyramid.run(near, 2, () => ++n, all);
    expect(pyramid.cache.count).toBe(0);
    expect(frame.draws).toEqual([]);
  });

  it('draws the tile held now when a release during trim replaces a drawn one', () => {
    let armed = false;
    const spot = { z: 0, x: 0, y: 0 };
    const pyramid: TilePyramid<PlaneTileKey, PlaneTileView, number> = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, maxBytes: 2, minCount: 1, bytesOf: () => 1, floor: () => [], fadeMs: 0,
      release: () => { if (armed) { armed = false; pyramid.cache.put(spot, 99, pyramid.frame, 0); } },
    });
    let n = 0;
    pyramid.run(far, 0, () => ++n, all);
    pyramid.run(far, 1, () => ++n, all);
    armed = true;
    const frame = pyramid.run(near, 2, () => ++n, all);
    expect(frame.draws.length).toBeGreaterThan(0);
    for (const d of frame.draws) expect(pyramid.cache.get(d.tile.id)).toBe(d.tile);
    expect(frame.draws.some((d) => d.tile.payload === 99)).toBe(true);
  });

  /** Two views of a full cache, then a frame at `near` under `budget` whose trim's first release runs `act`. */
  const runInRelease = (act: (p: TilePyramid<PlaneTileKey, PlaneTileView, number>) => void, view = near, budget = all) => {
    let armed = false;
    const pyramid: TilePyramid<PlaneTileKey, PlaneTileView, number> = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, maxBytes: 2, minCount: 1, bytesOf: () => 1, floor: () => [], fadeMs: 0,
      release: () => { if (armed) { armed = false; act(pyramid); } },
    });
    pyramid.run(far, 0, () => 1, all);
    pyramid.run(far, 1, () => 1, all);
    armed = true;
    const frame = pyramid.run(view, 2, () => 1, budget);
    expect(armed).toBe(false);
    return { pyramid, frame };
  };

  it('asks for another frame when a release during trim clears the pyramid, and settles after it', () => {
    const { pyramid, frame } = runInRelease((p) => p.clear());
    expect(frame.pending).toBeGreaterThan(0);
    let last = frame;
    for (let i = 3; i < 6; i++) last = pyramid.run(near, i, () => 1, all);
    expect(last.draws).toHaveLength(1);
    expect(last.pending).toBe(0);
  });

  it('lists as stale each tile it draws that a release during trim made so', () => {
    const { frame } = runInRelease((p) => p.dirtyAll());
    expect(frame.draws).toHaveLength(1);
    expect(frame.stale).toEqual(frame.draws.map((d) => d.tile.key));
    expect(frame.pending).toBeGreaterThan(0);
  });

  it('draws a missing tile on screen that a release during trim put', () => {
    const two: PlaneTileView = { box: [10, 10, 300, 100], pxPerUnit: 1, ring: 0 };
    const { frame } = runInRelease((p) => {
      for (const x of [0, 1]) if (!p.cache.get(`0/${x}/0`)) p.cache.put({ z: 0, x, y: 0 }, 99, p.frame, 0);
    }, two, { ...all, tiles: 1 });
    expect(frame.draws.map((d) => d.at.x).sort()).toEqual([0, 1]);
  });
});
