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
