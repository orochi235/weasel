import { describe, expect, it } from 'vitest';
import { TileCache } from './cache';
import type { LevelMix } from './levelFade';
import { pictureOf, type PictureInput } from './pyramidPicture';
import { createPlaneScheme, type PlaneTileKey, type TileScheme } from './scheme';

const plane = createPlaneScheme(256);

function input(
  scheme: TileScheme<PlaneTileKey, unknown>, cache: TileCache<PlaneTileKey, object>, onScreen: PlaneTileKey[],
  level: number, shows: LevelMix,
): PictureInput<PlaneTileKey, object> {
  return { scheme, cache, onScreen, level, shows, frame: 10, now: 1000, fadeMs: 100, upTo: 8, downTo: 2, floorLevel: Infinity };
}

describe('pictureOf', () => {
  it('lists no stale tile it draws at no share, such as a fade destination at mix 0', () => {
    const cache = new TileCache<PlaneTileKey, object>(plane, { bytesOf: () => 1, release: () => {} });
    const spot = { z: 1, x: 0, y: 0 };
    cache.put({ z: 0, x: 0, y: 0 }, {}, 1, 0);
    cache.put(spot, {}, 9, 1000)!.stale = true;
    const pic = pictureOf(input(plane, cache, [spot], 1, { from: 0, to: 1, mix: 0, fromSince: -Infinity, toSince: 1000 }));
    expect(pic.draws.map((d) => plane.idOf(d.tile.key))).toEqual(['0/0/0']);
    expect(pic.stale).toEqual([]);
  });

  it('keeps apart two areas and tiles whose ids join to the same text', () => {
    const names = new Map([['1/0/0', 'west'], ['1/2/0', 'west upper'], ['0/0/0', 'upper sheet'], ['-1/0/0', 'sheet']]);
    const scheme = { ...plane, idOf: (k: PlaneTileKey) => { const id = plane.idOf(k); return names.get(id) ?? id; } };
    const cache = new TileCache<PlaneTileKey, object>(scheme, { bytesOf: () => 1, release: () => {} });
    cache.put({ z: 0, x: 0, y: 0 }, {}, 1, 0);
    cache.put({ z: -1, x: 0, y: 0 }, {}, 1, 0);
    const pic = pictureOf(input(scheme, cache, [{ z: 1, x: 0, y: 0 }, { z: 1, x: 2, y: 0 }], 1,
      { from: 1, to: 1, mix: 1, fromSince: -Infinity, toSince: -Infinity }));
    expect(pic.draws.map((d) => `${scheme.idOf(d.at)} | ${scheme.idOf(d.tile.key)}`).sort())
      .toEqual(['west upper | sheet', 'west | upper sheet']);
  });

  it('shows a fresh tile whole over a stale stand-in when the old level\'s tile is missing', () => {
    const cache = new TileCache<PlaneTileKey, object>(plane, { bytesOf: () => 1, release: () => {} });
    const spot = { z: 1, x: 0, y: 0 };
    cache.put({ z: -1, x: 0, y: 0 }, {}, 1, 0)!.stale = true;
    cache.put(spot, {}, 10, 1000);
    const pic = pictureOf(input(plane, cache, [spot], 1, { from: 0, to: 1, mix: 0, fromSince: 0, toSince: 1000 }));
    expect(pic.draws.map((d) => [plane.idOf(d.tile.key), d.alpha])).toEqual([['1/0/0', 1]]);
  });
});

describe('pictureOf: a fresh wanted tile over a stale fallback of another level', () => {
  const cacheOf = () => new TileCache<PlaneTileKey, object>(plane, { bytesOf: () => 1, release: () => {} });
  /** Each level's share of (x, y), and whether any two quads of one pass both cover it. */
  const at = (draws: readonly { at: PlaneTileKey; tile: { key: PlaneTileKey }; alpha: number; pass: number }[], x: number, y: number) => {
    const shares = new Map<string, number>();
    const passes = new Set<number>();
    let overlap = false;
    for (const d of draws) {
      const b = plane.boundsOf(d.at);
      if (!(x >= b[0]! && x < b[2]! && y >= b[1]! && y < b[3]!)) continue;
      if (passes.has(d.pass)) overlap = true;
      passes.add(d.pass);
      const id = plane.idOf(d.tile.key);
      shares.set(id, (shares.get(id) ?? 0) + d.alpha);
    }
    return { shares: Object.fromEntries([...shares].map(([k, v]) => [k, +v.toFixed(6)])), overlap };
  };

  it('shows the fresh tile whole on a zoom out whose finer picture falls back to a stale ancestor', () => {
    const cache = cacheOf();
    const spot = { z: 0, x: 0, y: 0 };
    cache.put({ z: -1, x: 0, y: 0 }, {}, 1, 0)!.stale = true;
    cache.put(spot, {}, 10, 1000);
    const pic = pictureOf(input(plane, cache, [spot], 0, { from: 1, to: 0, mix: 0, fromSince: 0, toSince: 1000 }));
    expect(at(pic.draws, 100, 100)).toEqual({ shares: { '0/0/0': 1 }, overlap: false });
    expect(pic.stale).toEqual([]);
  });

  it('shows the fresh tile whole in the quadrants a held finer tile does not cover, and the finer tile in its own', () => {
    const cache = cacheOf();
    const spot = { z: 1, x: 0, y: 0 };
    cache.put({ z: -1, x: 0, y: 0 }, {}, 1, 0)!.stale = true;
    cache.put({ z: 2, x: 0, y: 0 }, {}, 1, 0);
    cache.put(spot, {}, 10, 1000);
    const pic = pictureOf(input(plane, cache, [spot], 1, { from: 0, to: 1, mix: 0, fromSince: 0, toSince: 1000 }));
    expect(at(pic.draws, 10, 10)).toEqual({ shares: { '2/0/0': 1 }, overlap: false });
    for (const [x, y] of [[100, 10], [10, 100], [100, 100]] as const) {
      expect(at(pic.draws, x, y)).toEqual({ shares: { '1/0/0': 1 }, overlap: false });
    }
    expect(pic.stale).toEqual([]);
  });

  it('draws a stale finer quadrant under the fresh tile too, beside a fresh finer one', () => {
    const cache = cacheOf();
    const spot = { z: 1, x: 0, y: 0 };
    cache.put({ z: -1, x: 0, y: 0 }, {}, 1, 0)!.stale = true;
    cache.put({ z: 2, x: 0, y: 0 }, {}, 1, 0);
    cache.put({ z: 2, x: 1, y: 0 }, {}, 1, 0)!.stale = true;
    cache.put(spot, {}, 10, 1000);
    const pic = pictureOf(input(plane, cache, [spot], 1, { from: 0, to: 1, mix: 0.5, fromSince: 0, toSince: 1000 }));
    expect(at(pic.draws, 10, 10).shares['2/0/0']).toBeCloseTo(0.5);
    for (const [x, y] of [[10, 10], [100, 10], [10, 100], [100, 100]] as const) {
      const { shares, overlap } = at(pic.draws, x, y);
      expect(overlap).toBe(false);
      expect(Object.values(shares).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
      expect(shares['-1/0/0'] ?? 0).toBe(0);
      expect(shares['2/1/0'] ?? 0).toBe(0);
    }
  });

  it('leaves a fade at the wanted level alone: a stale tile there still fades out under the fresh one', () => {
    const cache = cacheOf();
    const spot = { z: 1, x: 0, y: 0 };
    cache.put({ z: 0, x: 0, y: 0 }, {}, 1, 0)!.stale = true;
    cache.put(spot, {}, 10, 950);
    const pic = pictureOf(input(plane, cache, [spot], 1, { from: 1, to: 1, mix: 1, fromSince: -Infinity, toSince: -Infinity }));
    expect(at(pic.draws, 10, 10).shares).toEqual({ '1/0/0': 0.5, '0/0/0': 0.5 });
  });
});

describe('pictureOf: a tile\'s own fade', () => {
  const spot = { z: 0, x: 0, y: 0 };
  const steady = { from: 0, to: 0, mix: 1, fromSince: -Infinity, toSince: -Infinity };
  /** The alpha a tile that arrived at 0 draws at, at each `[now, fadeMs]` in turn. */
  const alphas = (steps: readonly (readonly [number, number])[], shows: LevelMix = steady) => {
    const cache = new TileCache<PlaneTileKey, object>(plane, { bytesOf: () => 1, release: () => {} });
    cache.put(spot, {}, 1, 0);
    return steps.map(([now, fadeMs], i) =>
      pictureOf({ ...input(plane, cache, [spot], 0, i === 0 ? shows : steady), now, fadeMs }).draws[0]?.alpha ?? 0);
  };

  it('stays whole once fades were turned off partway, whatever fade time follows', () => {
    expect(alphas([[10, 100], [25, 0], [50, 100]])).toEqual([0.1, 1, 1]);
  });

  it('stays whole when first drawn after its fade time, which then grows', () => {
    expect(alphas([[50, 20], [60, 100]])).toEqual([1, 1]);
  });

  it('stays whole when it turned with its level, whose fade is then forgotten', () => {
    expect(alphas([[10, 100], [20, 100]], { ...steady, fromSince: 5, toSince: 5 })).toEqual([1, 1]);
  });

  it('runs in a stand-in from another level while the view fades to the wanted one', () => {
    const cache = new TileCache<PlaneTileKey, object>(plane, { bytesOf: () => 1, release: () => {} });
    cache.put({ z: 1, x: 0, y: 0 }, {}, 9, 950);
    const pic = pictureOf(input(plane, cache, [spot], 0, { from: 1, to: 0, mix: 0.5, fromSince: -Infinity, toSince: 960 }));
    expect(pic.draws.reduce((sum, d) => sum + d.alpha, 0)).toBeCloseTo(0.5);
    expect(pic.fading).toBe(true);
  });
});
