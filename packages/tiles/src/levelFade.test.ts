import { describe, expect, it } from 'vitest';
import { LevelFade } from './levelFade';
import { TileCache } from './cache';
import { pictureOf } from './pyramidPicture';
import { createPlaneScheme, type PlaneTileKey } from './scheme';

describe('LevelFade under a fade time changed mid-fade', () => {
  const at = (fade: LevelFade, level: number, now: number, fadeMs: number) =>
    fade.step({ level, onScreen: [], held: () => true, now, fadeMs, reaches: () => true });
  const fading = () => {
    const fade = new LevelFade();
    at(fade, 0, 0, 100);
    expect(at(fade, 1, 0, 100).mix).toBe(0);
    expect(at(fade, 1, 50, 100).mix).toBeCloseTo(0.5);
    return fade;
  };

  it('carries on from the mix it reached when the fade lengthens', () => {
    const fade = fading();
    expect(at(fade, 1, 50, 200).mix).toBeCloseTo(0.5);
    expect(at(fade, 1, 100, 200).mix).toBeCloseTo(0.75);
  });

  it('carries on from the mix it reached when the fade shortens', () => {
    const fade = fading();
    expect(at(fade, 1, 50, 50).mix).toBeCloseTo(0.5);
    expect(at(fade, 1, 60, 50).mix).toBeCloseTo(0.7);
  });

  it('turns round where it stands when the view goes back after the change', () => {
    const fade = fading();
    at(fade, 1, 50, 200);
    expect(at(fade, 1, 100, 200).mix).toBeCloseTo(0.75);
    const back = at(fade, 0, 100, 200);
    expect([back.from, back.to]).toEqual([1, 0]);
    expect(back.mix).toBeCloseTo(0.25);
    expect(at(fade, 0, 150, 200).mix).toBeCloseTo(0.5);
  });
});

describe('a tile\'s own fade under a fade time changed mid-fade', () => {
  const plane = createPlaneScheme(256);
  const spot: PlaneTileKey = { z: 0, x: 0, y: 0 };
  const alphaAt = (cache: TileCache<PlaneTileKey, object>, now: number, fadeMs: number) => {
    const pic = pictureOf({
      scheme: plane, cache, onScreen: [spot], level: 0, frame: now, now, fadeMs, upTo: 8, downTo: 2, floorLevel: Infinity,
      shows: { from: 0, to: 0, mix: 1, fromSince: -Infinity, toSince: -Infinity },
    });
    return pic.draws.find((d) => d.tile.id === '0/0/0')?.alpha ?? 0;
  };
  const arriving = () => {
    const cache = new TileCache<PlaneTileKey, object>(plane, { bytesOf: () => 1, release: () => {} });
    cache.put(spot, {}, 1, 1000);
    expect(alphaAt(cache, 1050, 100)).toBeCloseTo(0.5);
    return cache;
  };

  it('carries on from its share when the fade lengthens, and when it shortens', () => {
    const longer = arriving();
    expect(alphaAt(longer, 1050, 200)).toBeCloseTo(0.5);
    expect(alphaAt(longer, 1100, 200)).toBeCloseTo(0.75);
    const shorter = arriving();
    expect(alphaAt(shorter, 1050, 50)).toBeCloseTo(0.5);
    expect(alphaAt(shorter, 1060, 50)).toBeCloseTo(0.7);
  });

  it('keeps its arrival, so a rebake mid-fade carries the fade on', () => {
    const cache = arriving();
    expect(alphaAt(cache, 1050, 200)).toBeCloseTo(0.5);
    expect(cache.put(spot, {}, 2, 1060)?.bornAt).toBe(1000);
    expect(alphaAt(cache, 1100, 200)).toBeCloseTo(0.75);
  });
});
