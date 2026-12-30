import { describe, expect, it } from 'vitest';
import type { DrawCommand, TileTexture } from '@weasel-js/renderer';
import { createPlaneScheme, type PlaneTileKey } from '@weasel-js/tiles';
import type { View } from 'core/viewport/view';
import type { LayerDims } from './dims';
import { createTileBakes, type TileBaker } from './tileSplit';

const TILE_PX = 254;
const SIZE = TILE_PX + 2;

/** A clock the draws move: each costs `msPerTexel` for every texel it covers, and `fixedMs` whatever it covers. */
function rig(msPerTexel: number, fixedMs = 0, dropped?: (key: PlaneTileKey) => void) {
  let now = 0;
  const parts: number[][] = [];
  const whole: number[] = [];
  let cancels = 0;
  let failFinish = false;
  const baker: TileBaker = {
    generation: 0, bytes: 0, idle: () => {}, release: () => {},
    bake: (_c, size) => {
      whole.push(size);
      return { kind: 'tile-texture', size };
    },
    begin: (size) => ({
      size, draw: () => true, cancel: () => { cancels++; },
      finish: (): TileTexture => {
        if (failFinish) throw new Error('failed finish');
        return { kind: 'tile-texture', size };
      },
    }),
  };
  const draw = (_v: View, dims: LayerDims): DrawCommand[] => {
    now += fixedMs + msPerTexel * dims.width * dims.height;
    parts.push([dims.width, dims.height]);
    return [];
  };
  const scheme = createPlaneScheme(TILE_PX);
  const bakes = createTileBakes(baker, scheme, TILE_PX, () => now, dropped);
  return { bakes, draw, parts, whole, failFinish: () => { failFinish = true; }, cancels: () => cancels, at: () => now, step: (ms: number) => { now += ms; } };
}

describe('tile bakes under a frame budget', () => {
  it('bake a tile costing four frames in parts, none of them past the budget by much', () => {
    // 40 ms for the whole tile against 10 a frame.
    const r = rig(40 / (SIZE * SIZE));
    const key = { z: 0, x: 0, y: 0 };
    let tile: TileTexture | null = null;
    let frames = 0;
    while (!tile && frames < 20) {
      const t0 = r.at();
      tile = r.bakes.bake(key, r.draw, t0 + 10, frames);
      expect(r.at() - t0).toBeLessThan(10 + 40 / 4);
      if (!tile) expect(r.bakes.inFlight).toBe(true);
      frames++;
    }
    expect(tile).not.toBeNull();
    expect(frames).toBeGreaterThanOrEqual(4);
    expect(r.bakes.inFlight).toBe(false);
    // Every texel was drawn once.
    expect(r.parts.reduce((a, [w, h]) => a + w! * h!, 0)).toBe(SIZE * SIZE);
    expect(r.whole).toEqual([]);
  });

  it('stop cutting a tile whose parts each cost the same whatever they cover', () => {
    // Every draw takes two frames, and its texels next to nothing: cutting finer only adds draws.
    const r = rig(1 / (SIZE * SIZE), 20);
    for (let x = 0, f = 0; x < 4; x++) {
      let tile: TileTexture | null = null;
      while (!tile && f < 40) tile = r.bakes.bake({ z: 0, x, y: 0 }, r.draw, r.at() + 10, f++);
      expect(tile).not.toBeNull();
    }
    // The first tile finds the cost out; the other three go whole.
    expect(r.whole).toEqual([SIZE, SIZE, SIZE]);
  });

  it('bake a tile whole once its level is known to fit', () => {
    const r = rig(1 / (SIZE * SIZE));
    expect(r.bakes.bake({ z: 0, x: 0, y: 0 }, r.draw, 10, 0)).not.toBeNull();
    expect(r.bakes.bake({ z: 0, x: 1, y: 0 }, r.draw, r.at() + 10, 1)).not.toBeNull();
    expect(r.whole).toEqual([SIZE]);
  });

  it('throw a part-baked tile away when damage falls on it, and start it over', () => {
    const r = rig(40 / (SIZE * SIZE));
    const key = { z: 0, x: 0, y: 0 };
    expect(r.bakes.bake(key, r.draw, 10, 0)).toBeNull();
    expect(r.bakes.damaged([[1000, 1000, 1010, 1010]])).toBeNull();
    expect(r.cancels()).toBe(0);
    expect(r.bakes.damaged([[10, 10, 20, 20]])).toEqual(key);
    expect(r.cancels()).toBe(1);
    expect(r.bakes.inFlight).toBe(false);
  });

  it('throw a part-baked tile away when its draw throws, so it never finishes with a square missing', () => {
    const r = rig(40 / (SIZE * SIZE));
    const key = { z: 0, x: 0, y: 0 };
    expect(r.bakes.bake(key, r.draw, 10, 0)).toBeNull();
    const boom = () => { throw new Error('boom'); };
    expect(() => r.bakes.bake(key, boom, r.at() + 10, 1)).toThrow('boom');
    expect(r.cancels()).toBe(1);
    expect(r.bakes.inFlight).toBe(false);
  });

  it('throw a part-baked tile away when damage falls only on its gutter', () => {
    const r = rig(40 / (SIZE * SIZE));
    const key = { z: 0, x: 0, y: 0 };
    expect(r.bakes.bake(key, r.draw, 10, 0)).toBeNull();
    // Ends exactly at the tile's left edge, inside the texel of gutter past it.
    r.bakes.damaged([[-5, 10, 0, 20]]);
    expect(r.cancels()).toBe(1);
  });

  it('give up a part-baked tile for another once it goes a whole frame unasked', () => {
    const r = rig(40 / (SIZE * SIZE));
    expect(r.bakes.bake({ z: 0, x: 0, y: 0 }, r.draw, 10, 0)).toBeNull();
    r.step(1);
    expect(r.bakes.bake({ z: 0, x: 1, y: 0 }, r.draw, r.at() + 10, 2)).toBeNull();
    expect(r.cancels()).toBe(1);
  });

  it('finish a costly tile though another is asked for first in every frame, as a pan uncovers it', () => {
    const r = rig(40 / (SIZE * SIZE));
    const a = { z: 0, x: 0, y: 0 };
    let tile = r.bakes.bake(a, r.draw, 10, 0);
    for (let f = 1; f < 40 && !tile; f++) {
      const deadline = r.at() + 10;
      expect(r.bakes.bake({ z: 0, x: f, y: 0 }, r.draw, deadline, f)).toBeNull();
      tile = r.bakes.bake(a, r.draw, deadline, f);
    }
    expect(tile).not.toBeNull();
    expect(r.cancels()).toBe(0);
  });

  it('throw a part-baked tile away at the close of a frame once it goes a whole frame unasked', () => {
    const r = rig(40 / (SIZE * SIZE));
    expect(r.bakes.bake({ z: 0, x: 0, y: 0 }, r.draw, 10, 0)).toBeNull();
    r.bakes.prune(0);
    r.bakes.prune(1);
    expect(r.bakes.inFlight).toBe(true);
    r.bakes.prune(2);
    expect(r.bakes.inFlight).toBe(false);
    expect(r.cancels()).toBe(1);
  });

  it('keep a part-baked tile when another is asked for after it in the same frame, and finish it', () => {
    // Each tile takes 40 ms against 20 a frame; the first stops with a part's worth of time left.
    const r = rig(40 / (SIZE * SIZE));
    const a = { z: 0, x: 0, y: 0 }, b = { z: 0, x: 1, y: 0 };
    let tile: TileTexture | null = null;
    for (let f = 0; f < 20 && !tile; f++) {
      const deadline = r.at() + 20;
      tile = r.bakes.bake(a, r.draw, deadline, f);
      if (!tile) expect(r.bakes.bake(b, r.draw, deadline, f)).toBeNull();
    }
    expect(tile).not.toBeNull();
    expect(r.cancels()).toBe(0);
  });

  it('guess a level it has not baked from the nearest one it has, four times the cost a level coarser', () => {
    // 40 ms a tile at level 1 is 160 at level 0: a level-0 tile goes in parts from its first call.
    const r = rig(40 / (SIZE * SIZE));
    let t: TileTexture | null = null;
    for (let f = 0; f < 20 && !t; f++) t = r.bakes.bake({ z: 1, x: 0, y: 0 }, r.draw, r.at() + 50, f);
    expect(t).not.toBeNull();
    r.parts.length = 0;
    const t0 = r.at();
    expect(r.bakes.bake({ z: 0, x: 0, y: 0 }, r.draw, t0 + 10, 20)).toBeNull();
    expect(r.parts.length).toBeGreaterThan(0);
  });

  it('never cut a part of a small tile below a texel a side, however costly', () => {
    let now = 0;
    const parts: number[][] = [];
    const baker: TileBaker = {
      generation: 0, bytes: 0, idle: () => {}, release: () => {},
      bake: (_c, size) => ({ kind: 'tile-texture', size }),
      begin: (size) => ({ size, draw: () => true, cancel: () => {}, finish: (): TileTexture => ({ kind: 'tile-texture', size }) }),
    };
    const draw = (_v: View, dims: LayerDims): DrawCommand[] => {
      now += 100 * dims.width * dims.height;
      parts.push([dims.width, dims.height]);
      return [];
    };
    const bakes = createTileBakes(baker, createPlaneScheme(2), 2, () => now);
    let tile: TileTexture | null = null;
    for (let f = 0; f < 40 && !tile; f++) tile = bakes.bake({ z: 0, x: 0, y: 0 }, draw, now + 1, f);
    expect(tile).not.toBeNull();
    expect(parts.every(([w, h]) => w! >= 1 && h! >= 1)).toBe(true);
    expect(parts.reduce((a, [w, h]) => a + w! * h!, 0)).toBe(16);
  });
});

it('drops a deferred request while retaining the active partial bake', () => {
  const dropped: PlaneTileKey[] = [];
  const r = rig(40 / (SIZE * SIZE), 0, (key) => dropped.push(key));
  expect(r.bakes.bake({ z: 0, x: 0, y: 0 }, r.draw, 2, 0)).toBeNull();
  const deferred = { z: 0, x: 1, y: 0 };
  expect(r.bakes.bake(deferred, r.draw, r.at() + 2, 1)).toBeNull();
  expect(dropped).toEqual([deferred]);
  expect(r.bakes.inFlight).toBe(true);
});

it('keeps a partial bake in place when the next part cannot fit the remaining time', () => {
  const r = rig(40 / (SIZE * SIZE), 1.8);
  const key = { z: 0, x: 0, y: 0 };
  expect(r.bakes.bake(key, r.draw, 2, 0)).toBeNull();
  expect(r.bakes.bake(key, r.draw, r.at() + 0.5, 1)).toBeNull();
  const before = r.parts.length;
  expect(r.bakes.bake(key, r.draw, r.at() + 0.5, 2, false)).toBeNull();
  expect(r.parts).toHaveLength(before);
  expect(r.bakes.inFlight).toBe(true);
});

it('drops the outstanding key if a split bake fails while finishing', () => {
  const dropped: PlaneTileKey[] = [];
  const r = rig(40 / (SIZE * SIZE), 0, (key) => dropped.push(key));
  const key = { z: 0, x: 0, y: 0 };
  expect(r.bakes.bake(key, r.draw, 10, 0)).toBeNull();
  r.failFinish();
  expect(() => r.bakes.bake(key, r.draw, Infinity, 1)).toThrow('failed finish');
  expect(dropped).toEqual([key]);
  expect(r.bakes.inFlight).toBe(false);
});
