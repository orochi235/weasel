import { describe, expect, it } from 'vitest';
import { createPlaneScheme, type PlaneTileKey, type PlaneTileView } from './scheme';
import { TilePyramid, type TileBudget } from './pyramid';

const scheme = createPlaneScheme(256);
const none: TileBudget = { ms: Infinity, tiles: 0, clock: () => 0 };
const view = (scale: number, w = 800, h = 600): PlaneTileView => ({ box: [0, 0, w / scale, h / scale], pxPerUnit: scale * 2 });
const drawn = (draws: readonly { tile: { key: PlaneTileKey } }[]) => draws.map((d) => scheme.idOf(d.tile.key));

describe('TilePyramid finer stand-ins, searched from what is held', () => {
  it('descends only toward held tiles, however many levels it may search', () => {
    let calls = 0;
    const counted = { ...scheme, childrenOf: (k: PlaneTileKey) => (calls++, scheme.childrenOf(k)) };
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme: counted, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0, finerLevels: Infinity,
    });
    pyramid.cache.put({ z: 8, x: 0, y: 0 }, 1, 0, 0);
    const frame = pyramid.run(view(0.5), 0, () => null, none);
    expect(frame.level).toBe(0);
    expect(drawn(frame.draws)).toContain('8/0/0');
    expect(calls).toBeLessThanOrEqual(8);
  });

  it('finds a floor tile deeper than the coarsest floor tile, past the levels searched', () => {
    const floor: PlaneTileKey[] = [{ z: 0, x: 0, y: 0 }, { z: 3, x: 16, y: 0 }];
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, bytesOf: () => 1, release: () => {}, floor: () => floor, fadeMs: 0, finerLevels: 0,
    });
    for (const k of floor) pyramid.cache.put(k, 1, 0, 0);
    const frame = pyramid.run(view(0.2), 0, () => null, none);
    expect(frame.level).toBe(-1);
    expect(drawn(frame.draws)).toEqual(expect.arrayContaining(['0/0/0', '3/16/0']));
  });
});
