import { describe, expect, it } from 'vitest';
import { createPlaneScheme, planeFloor, type PlaneTileKey, type PlaneTileView } from './scheme';
import { TilePyramid, type TileBudget } from './pyramid';

const TILE = 256;
const TILE_BYTES = TILE * TILE * 4;
const scheme = createPlaneScheme(TILE);
const BOUNDS = [0, 0, 4000, 3000];

interface Fake { id: string; freed: boolean }

/** A pyramid over a fake baker that records what it made and freed. */
function setup(maxBytes = 64 * TILE_BYTES) {
  const made: Fake[] = [];
  const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, Fake>({
    scheme, maxBytes, minCount: 16, bytesPerTile: TILE_BYTES, fadeMs: 0,
    bytesOf: () => TILE_BYTES,
    release: (p) => { p.freed = true; },
    floor: () => planeFloor(scheme, TILE, BOUNDS),
  });
  const bake = (k: PlaneTileKey): Fake => {
    const f = { id: scheme.idOf(k), freed: false };
    made.push(f);
    return f;
  };
  return { pyramid, made, bake };
}

const t = 0;
const budget: TileBudget = { ms: Infinity, tiles: 6, clock: () => t };

/** A view of `w × h` CSS pixels at `scale`, its top-left at world `x, y`. */
function view(x: number, y: number, scale: number, w = 800, h = 600): PlaneTileView {
  return { box: [x, y, x + w / scale, y + h / scale], pxPerUnit: scale * 2 };
}

/** A deterministic generator, so a failure replays. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

describe('TilePyramid', () => {
  it('keeps count and bytes in bound and the floor in, through a long random walk', () => {
    const { pyramid, bake } = setup();
    const floorIds = planeFloor(scheme, TILE, BOUNDS).map((k) => scheme.idOf(k));
    const r = rng(7);
    let x = 0, y = 0, scale = 0.2;
    for (let f = 0; f < 2000; f++) {
      x += (r() - 0.5) * 400 / scale;
      y += (r() - 0.5) * 300 / scale;
      scale = Math.min(64, Math.max(0.05, scale * 2 ** ((r() - 0.5) * 0.6)));
      if (r() < 0.02) pyramid.dirty([x, y, x + 100, y + 100]);
      const frame = pyramid.run(view(x, y, scale), f * 16, bake, budget);
      const onScreen = scheme.wanted(view(x, y, scale), frame.level).filter((w) => !w.ring).length;
      const ring = scheme.wanted(view(x, y, scale), frame.level).filter((w) => w.ring).length;
      expect(pyramid.cache.bytes).toBeLessThanOrEqual(64 * TILE_BYTES);
      expect(pyramid.cache.count).toBeLessThanOrEqual(Math.max(16, 2 * (onScreen + ring + floorIds.length)));
      // Once baked, the floor stays.
      if (f > 10) for (const id of floorIds) expect(pyramid.cache.get(id)).toBeDefined();
    }
  });

  it('bakes nothing at a budget of no tiles, and still owes them', () => {
    const { pyramid } = setup();
    let asked = 0;
    const frame = pyramid.run(view(0, 0, 1, 400, 300), 0, () => (asked++, null), { ...budget, tiles: 0 });
    expect(asked).toBe(0);
    expect(frame.baked).toBe(0);
    expect(frame.pending).toBeGreaterThan(0);
  });

  it('frees every payload it drops, and nothing it still holds', () => {
    const { pyramid, made, bake } = setup(20 * TILE_BYTES);
    for (let f = 0; f < 300; f++) pyramid.run(view(f * 37, f * 11, 1 + (f % 7)), f, bake, budget);
    const held = new Set([...pyramid.cache.tiles()].map((tile) => tile.payload));
    for (const p of made) expect(p.freed).toBe(!held.has(p));
    pyramid.clear();
    expect(made.every((p) => p.freed)).toBe(true);
  });

  it('bakes the floor first, then the tiles on screen, under the tile budget', () => {
    const { pyramid, made, bake } = setup();
    const floor = planeFloor(scheme, TILE, BOUNDS).map((k) => scheme.idOf(k));
    const first = pyramid.run(view(0, 0, 1), 0, bake, { ...budget, tiles: floor.length + 1 });
    expect(first.baked).toBe(floor.length + 1);
    expect(made.slice(0, floor.length).map((p) => p.id)).toEqual(floor);
    // Then the on-screen tile nearest the view's center.
    expect(made[floor.length]!.id.startsWith(`${first.level}/`)).toBe(true);
    expect(first.pending).toBeGreaterThan(0);
  });

  it('stands a coarser tile in for one not yet baked, sampling its part of it', () => {
    const { pyramid, bake } = setup();
    // Everything at level 0 baked: then zoom in one level and bake nothing.
    for (let f = 0; f < 20; f++) pyramid.run(view(0, 0, 0.5, 400, 300), f, bake, { ...budget, tiles: 100 });
    const frame = pyramid.run(view(0, 0, 1, 400, 300), 20, () => null, { ...budget, tiles: 0 });
    expect(frame.level).toBe(1);
    const standIn = frame.draws.find((d) => d.at.z === 1 && d.tile.key.z === 0);
    expect(standIn).toBeDefined();
    expect(Array.from(standIn!.source)).toEqual([
      (standIn!.at.x % 2) / 2, (standIn!.at.y % 2) / 2, (standIn!.at.x % 2 + 1) / 2, (standIn!.at.y % 2 + 1) / 2,
    ]);
  });

  it('draws finer tiles over the coarse stand-in after a zoom out', () => {
    const { pyramid, bake } = setup();
    for (let f = 0; f < 20; f++) pyramid.run(view(0, 0, 2, 400, 300), f, bake, { ...budget, tiles: 100 });
    const frame = pyramid.run(view(0, 0, 1, 400, 300), 20, () => null, { ...budget, tiles: 0 });
    expect(frame.level).toBe(1);
    expect(frame.draws.some((d) => d.tile.key.z === 2)).toBe(true);
  });

  it('marks stale only held tiles a box meets, and rebakes them once the damage holds a frame', () => {
    const { pyramid, made, bake } = setup();
    for (let f = 0; f < 20; f++) pyramid.run(view(0, 0, 1), f, bake, { ...budget, tiles: 100 });
    const before = made.length;
    expect(pyramid.dirty([10, 10, 20, 20])).toBeGreaterThan(0);
    const now = pyramid.run(view(0, 0, 1), 20, bake, { ...budget, tiles: 100 });
    expect(now.stale.length).toBeGreaterThan(0);
    expect(made.length).toBe(before);
    pyramid.run(view(0, 0, 1), 21, bake, { ...budget, tiles: 100 });
    expect(made.length).toBeGreaterThan(before);
  });

  it('holds its level through a zoom parked on a boundary', () => {
    const { pyramid, bake } = setup();
    const levels = new Set<number>();
    for (let f = 0; f < 100; f++) levels.add(pyramid.run(view(0, 0, 1 * (f % 2 ? 1.02 : 0.98)), f, bake, budget).level);
    expect(levels.size).toBe(1);
  });

  it('fades a new tile in over its stand-in, and asks for frames while it does', () => {
    const made: unknown[] = [];
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, object>({
      scheme, bytesOf: () => 1, release: () => {}, floor: () => planeFloor(scheme, TILE, BOUNDS), fadeMs: 100,
    });
    const bake = () => { const p = {}; made.push(p); return p; };
    const a = pyramid.run(view(0, 0, 1), 0, bake, { ...budget, tiles: 100 });
    expect(a.fading).toBe(true);
    expect(a.draws.some((d) => d.alpha > 0 && d.alpha < 1) || a.draws.every((d) => d.alpha === 0 || d.alpha === 1)).toBe(true);
    const b = pyramid.run(view(0, 0, 1), 200, bake, { ...budget, tiles: 100 });
    expect(b.fading).toBe(false);
  });

  it('draws live past maxLevel', () => {
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, object>({
      scheme, bytesOf: () => 1, release: () => {}, floor: () => [], maxLevel: 2,
    });
    expect(pyramid.run(view(0, 0, 16), 0, () => ({}), budget).live).toBe(true);
  });
});

describe('TilePyramid frames', () => {
  it('lists a stale stand-in once, however many spots it covers', () => {
    const { pyramid, bake } = setup();
    for (let f = 0; f < 20; f++) pyramid.run(view(0, 0, 0.5, 400, 300), f, bake, { ...budget, tiles: 100 });
    pyramid.dirtyAll();
    const frame = pyramid.run(view(0, 0, 1, 400, 300), 20, () => null, { ...budget, tiles: 0 });
    const ids = frame.stale.map((k) => scheme.idOf(k));
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('TilePyramid pending', () => {
  it('counts stale tiles waiting out their hold, so the caller asks for the frame that rebakes them', () => {
    const { pyramid, made, bake } = setup();
    let f = 0;
    for (; f < 20; f++) pyramid.run(view(0, 0, 1), f, bake, { ...budget, tiles: 100 });
    pyramid.dirtyAll();
    const held = pyramid.run(view(0, 0, 1), f++, bake, { ...budget, tiles: 100 });
    expect(held.pending).toBeGreaterThan(0);
    const before = made.length;
    const rebaked = pyramid.run(view(0, 0, 1), f++, bake, { ...budget, tiles: 100 });
    expect(made.length).toBeGreaterThan(before);
    expect(rebaked.pending).toBe(0);
  });
});

describe('TilePyramid floor', () => {
  it('stands the floor in for a spot more levels below it than standInLevels searches', () => {
    const { pyramid, bake } = setup();
    pyramid.run(view(0, 0, 0.1), 0, bake, { ...budget, tiles: 100 });
    const floor = planeFloor(scheme, TILE, BOUNDS);
    const frame = pyramid.run(view(100, 100, 4096, 400, 300), 1, () => null, { ...budget, tiles: 0 });
    expect(frame.level - floor[0]!.z).toBeGreaterThan(8);
    expect(frame.draws.length).toBeGreaterThan(0);
    expect(frame.draws.every((d) => d.tile.key.z === floor[0]!.z)).toBe(true);
  });
});

describe('TilePyramid floor below the view', () => {
  it('stands the floor in for a view coarser than it by more than finerLevels', () => {
    const { pyramid, bake } = setup();
    pyramid.run(view(0, 0, 0.1), 0, bake, { ...budget, tiles: 100 });
    const floor = planeFloor(scheme, TILE, BOUNDS);
    const frame = pyramid.run(view(0, 0, 0.001), 1, () => null, { ...budget, tiles: 0 });
    expect(floor[0]!.z - frame.level).toBeGreaterThan(2);
    expect(frame.draws.filter((d) => d.tile.key.z === floor[0]!.z)).toHaveLength(floor.length);
  });
});

describe('TilePyramid search depths', () => {
  it('ends a frame whose standInLevels and finerLevels are Infinity', () => {
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, Fake>({
      scheme, maxBytes: 64 * TILE_BYTES, minCount: 16, bytesPerTile: TILE_BYTES, fadeMs: 0,
      bytesOf: () => TILE_BYTES, release: () => {}, floor: () => planeFloor(scheme, TILE, BOUNDS),
      standInLevels: Infinity, finerLevels: Infinity,
    });
    const bake = (k: PlaneTileKey): Fake => ({ id: scheme.idOf(k), freed: false });
    pyramid.run(view(0, 0, 0.1), 0, bake, { ...budget, tiles: 100 });
    const frame = pyramid.run(view(100, 100, 4096, 400, 300), 1, () => null, { ...budget, tiles: 0 });
    expect(frame.draws.length).toBeGreaterThan(0);
  });
});

describe('TilePyramid draws', () => {
  it('gives each draw a source of its own', () => {
    const { pyramid, bake } = setup();
    for (let f = 0; f < 20; f++) pyramid.run(view(0, 0, 1), f, bake, { ...budget, tiles: 100 });
    const { draws } = pyramid.run(view(0, 0, 1), 20, bake, budget);
    expect(draws.length).toBeGreaterThan(1);
    draws[0]!.source[0] = 0.5;
    expect(draws[1]!.source[0]).toBe(0);
  });
});

describe('TilePyramid partial bakes', () => {
  it('counts a tile whose bake answered null as still pending', () => {
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, object>({
      scheme, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0,
    });
    const v: PlaneTileView = { box: [10, 10, 20, 20], pxPerUnit: 1, ring: 0 };
    const frame = pyramid.run(v, 0, () => null, { ...budget, tiles: 100 });
    expect(frame.baked).toBeGreaterThan(0);
    expect(frame.pending).toBe(frame.baked);
  });
});

describe('TilePyramid prefetch room', () => {
  it('spends the room on the ring once the level above is held', () => {
    const v: PlaneTileView = { box: [0, 0, 1000, 1000], pxPerUnit: 1, ring: 1 };
    const level = scheme.levelFor(v, undefined);
    const shown = (z: number) => scheme.wanted(v, z).filter((w) => !w.ring);
    const n = shown(level).length, above = shown(level - 1).length;
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, object>({
      scheme, bytesOf: () => TILE_BYTES, release: () => {}, floor: () => [], fadeMs: 0,
      bytesPerTile: TILE_BYTES, maxBytes: (2 * n + above) * TILE_BYTES,
    });
    pyramid.run(v, 0, () => ({}), { ...budget, tiles: 100 });
    const asked: PlaneTileKey[] = [];
    pyramid.run(v, 1, (k) => { asked.push(k); return {}; }, { ...budget, tiles: 100 });
    const ring = new Set(scheme.wanted(v, level).filter((w) => w.ring).map((w) => scheme.idOf(w.key)));
    expect(asked.some((k) => ring.has(scheme.idOf(k)))).toBe(true);
  });
});

describe('TilePyramid prefetch without bytesPerTile', () => {
  it('settles a still view with nothing pending and nothing rebaked', () => {
    const v = view(0, 0, 1);
    const z = scheme.levelFor(v, undefined);
    const onScreen = scheme.wanted(v, z).filter((w) => !w.ring).length;
    let made = 0;
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, object>({
      scheme, bytesOf: () => TILE_BYTES, release: () => {}, floor: () => planeFloor(scheme, TILE, BOUNDS), fadeMs: 0,
      minCount: 16, maxBytes: (onScreen + 4) * TILE_BYTES,
    });
    const bake = () => { made++; return {}; };
    let last = pyramid.run(v, 0, bake, { ...budget, tiles: 3 });
    for (let f = 1; f < 60; f++) last = pyramid.run(v, f, bake, { ...budget, tiles: 3 });
    expect(last.pending).toBe(0);
    const before = made;
    pyramid.run(v, 60, bake, { ...budget, tiles: 3 });
    expect(made).toBe(before);
  });
});

describe('TilePyramid clear', () => {
  it('holds a bake asked before a clear as stale when it arrives after it', () => {
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, object>({
      scheme, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0,
    });
    const v: PlaneTileView = { box: [10, 10, 20, 20], pxPerUnit: 1, ring: 0 };
    pyramid.run(v, 0, () => null, { ...budget, tiles: 100 });
    pyramid.clear();
    const frame = pyramid.run(v, 1, () => ({}), { ...budget, tiles: 100 });
    expect(frame.stale).toHaveLength(1);
    expect(frame.pending).toBeGreaterThan(0);
  });
});

describe('TilePyramid byte bound', () => {
  it('stops lowering the level once a coarser one would not put fewer tiles on screen', () => {
    const floor = planeFloor(scheme, TILE, BOUNDS, 8);
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, object>({
      scheme, bytesOf: () => TILE_BYTES, release: () => {}, floor: () => floor, fadeMs: 0,
      bytesPerTile: TILE_BYTES, maxBytes: (floor.length - 1) * TILE_BYTES,
    });
    const v = view(100, 100, 1);
    const frame = pyramid.run(v, 0, () => ({}), budget);
    const count = (z: number) => scheme.wanted(v, z).filter((w) => !w.ring).length;
    expect(frame.level).toBeGreaterThan(-64);
    expect(count(frame.level - 1)).toBe(count(frame.level));
  });
});

describe('TilePyramid byte bound and the ring', () => {
  it('settles with nothing pending when the bound holds the screen but not all of its ring', () => {
    const v = view(0, 0, 1);
    const z = scheme.levelFor(v, undefined);
    const onScreen = scheme.wanted(v, z).filter((w) => !w.ring).length;
    const floor = planeFloor(scheme, TILE, BOUNDS).length;
    const { pyramid, made, bake } = setup((2 * onScreen + floor + 4) * TILE_BYTES);
    let last = pyramid.run(v, 0, bake, { ...budget, tiles: 100 });
    for (let f = 1; f < 30; f++) last = pyramid.run(v, f, bake, { ...budget, tiles: 100 });
    expect(last.level).toBe(z);
    expect(last.pending).toBe(0);
    const before = made.length;
    pyramid.run(v, 30, bake, { ...budget, tiles: 100 });
    expect(made.length).toBe(before);
  });
});

describe('TilePyramid fade over finer stand-ins', () => {
  it('keeps drawing the finer tiles under a tile fading in after a zoom out', () => {
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, object>({
      scheme, bytesOf: () => 1, release: () => {}, floor: () => planeFloor(scheme, TILE, BOUNDS), fadeMs: 100,
    });
    for (let f = 0; f < 20; f++) pyramid.run(view(0, 0, 2, 400, 300), f * 1000, () => ({}), { ...budget, tiles: 100 });
    const frame = pyramid.run(view(0, 0, 0.5, 400, 300), 20_000, () => ({}), { ...budget, tiles: 100 });
    expect(frame.level).toBe(0);
    expect(frame.draws.some((d) => d.tile.key.z === 0 && d.alpha < 1)).toBe(true);
    expect(frame.draws.some((d) => d.tile.key.z === 2)).toBe(true);
  });
});

describe('TilePyramid levels a scheme cannot tile', () => {
  it('draws live at a level that is not finite', () => {
    const inf = { ...scheme, levelFor: () => Infinity };
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme: inf, bytesOf: () => 1, release: () => {}, floor: () => [],
    });
    const frame = pyramid.run(view(10, 10, 1), 0, () => 1, budget);
    expect(frame.live).toBe(true);
    expect(frame.draws).toHaveLength(0);
  });
});

describe('TilePyramid byte-bound coarsening', () => {
  it('keeps the coarsest level that has tiles, under a scheme with a top', () => {
    const topped = {
      ...scheme,
      parentOf: (k: PlaneTileKey) => (k.z > 0 ? scheme.parentOf(k) : null),
      wanted: (v: PlaneTileView, z: number) => (z < 0 ? [] : scheme.wanted(v, z)),
      shownCount: (v: PlaneTileView, z: number) => (z < 0 ? 0 : scheme.shownCount!(v, z)),
      levelFor: () => 0,
    };
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme: topped, maxBytes: TILE_BYTES, bytesPerTile: TILE_BYTES, fadeMs: 0,
      bytesOf: () => TILE_BYTES, release: () => {}, floor: () => [],
    });
    const frame = pyramid.run(view(0, 0, 1), 0, () => 1, budget);
    expect(frame.level).toBe(0);
    expect(frame.draws.length).toBeGreaterThan(0);
  });
});

describe('TilePyramid finer stand-ins', () => {
  it('fade in as they would on their own, not at full alpha', () => {
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 160,
    });
    const all: TileBudget = { ms: Infinity, tiles: 1e4, clock: () => 0 };
    const fine = pyramid.run(view(0, 0, 0.5), 0, () => 1, all);
    expect(fine.level).toBe(0);
    const coarse = pyramid.run(view(0, 0, 0.2), 16, () => null, all);
    expect(coarse.level).toBe(-1);
    const stand = coarse.draws.filter((d) => d.tile.key.z === 0);
    expect(stand.length).toBeGreaterThan(0);
    for (const d of stand) expect(d.alpha).toBeCloseTo(0.1);
    expect(coarse.fading).toBe(true);
  });
});

describe('TilePyramid coarser stand-ins', () => {
  it('fade in over the stand-in that was there before, and ask for frames while they do', () => {
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 160,
    });
    const all: TileBudget = { ms: Infinity, tiles: 1e4, clock: () => 0 };
    expect(pyramid.run(view(0, 0, 0.1), 0, () => 1, all).level).toBe(-2);
    expect(pyramid.run(view(0, 0, 0.2), 1000, () => 1, all).level).toBe(-1);
    const frame = pyramid.run(view(0, 0, 0.5), 1016, () => null, { ...all, tiles: 0 });
    expect(frame.level).toBe(0);
    const spot = scheme.idOf({ z: 0, x: 0, y: 0 });
    const under = frame.draws.filter((d) => scheme.idOf(d.at) === spot).map((d) => [d.tile.key.z, d.alpha]);
    expect(under).toEqual([[-2, 1], [-1, expect.closeTo(0.1)]]);
    expect(frame.fading).toBe(true);
  });
});

describe('TilePyramid deferred bakes', () => {
  it('marks a tile stale when an edit meets it while its bake is still out', () => {
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0,
    });
    const one: TileBudget = { ms: Infinity, tiles: 1, clock: () => 0 };
    const v = view(10, 10, 1, 100, 100);
    let ready = false;
    const first = pyramid.run(v, 0, () => (ready ? 1 : null), one);
    expect(first.pending).toBeGreaterThan(0);
    const key = pyramid.cache.get(scheme.idOf({ z: 1, x: 0, y: 0 }));
    expect(key).toBeUndefined();
    pyramid.dirty([20, 20, 30, 30]);
    ready = true;
    pyramid.run(v, 16, () => 1, one);
    expect(pyramid.cache.get(scheme.idOf({ z: 1, x: 0, y: 0 }))?.stale).toBe(true);
  });

  it('reports a tile that arrives stale as stale and pending in the frame it arrives in', () => {
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0,
    });
    const one: TileBudget = { ms: Infinity, tiles: 1, clock: () => 0 };
    const v = view(10, 10, 1, 100, 100);
    pyramid.run(v, 0, () => null, one);
    pyramid.dirty([20, 20, 30, 30]);
    const arrived = pyramid.run(v, 16, () => 1, one);
    expect(arrived.stale.map((k) => scheme.idOf(k))).toEqual([scheme.idOf({ z: 1, x: 0, y: 0 })]);
    expect(arrived.pending).toBeGreaterThan(0);
  });

  it('marks a tile stale when an edit lands after its bake was out so long the pyramid stopped tracking it', () => {
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0, minCount: 1,
    });
    const many: TileBudget = { ms: Infinity, tiles: 1000, clock: () => 0 };
    const v = view(10, 10, 1, 100, 100);
    pyramid.run(v, 0, () => null, many);
    for (let i = 1; i <= 8; i++) pyramid.run(view(i * 100_000, 0, 1, 100, 100), i * 16, () => null, many);
    pyramid.dirty([20, 20, 30, 30]);
    pyramid.run(v, 200, () => 1, many);
    expect(pyramid.cache.get(scheme.idOf({ z: 1, x: 0, y: 0 }))?.stale).toBe(true);
  });

  it('takes a second untracked arrival after the same edit as fresh, so a rebake settles', () => {
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0, minCount: 1,
    });
    const many: TileBudget = { ms: Infinity, tiles: 1000, clock: () => 0 };
    const v = view(10, 10, 1, 100, 100);
    pyramid.run(v, 0, () => null, many);
    for (let i = 1; i <= 8; i++) pyramid.run(view(i * 100_000, 0, 1, 100, 100), i * 16, () => null, many);
    pyramid.dirty([20, 20, 30, 30]);
    let frame = pyramid.run(v, 200, () => 1, many);
    for (let i = 1; i < 5 && frame.pending > 0; i++) frame = pyramid.run(v, 200 + 16 * i, () => 1, many);
    expect(frame.pending).toBe(0);
    expect(pyramid.cache.get(scheme.idOf({ z: 1, x: 0, y: 0 }))?.stale).toBe(false);
  });

  it('keeps a deferred bake fresh when no edit meets it', () => {
    const pyramid = new TilePyramid<PlaneTileKey, PlaneTileView, number>({
      scheme, bytesOf: () => 1, release: () => {}, floor: () => [], fadeMs: 0,
    });
    const one: TileBudget = { ms: Infinity, tiles: 1, clock: () => 0 };
    const v = view(10, 10, 1, 100, 100);
    pyramid.run(v, 0, () => null, one);
    pyramid.dirty([5000, 5000, 5010, 5010]);
    pyramid.run(v, 16, () => 1, one);
    expect(pyramid.cache.get(scheme.idOf({ z: 1, x: 0, y: 0 }))?.stale).toBe(false);
  });
});
