import { describe, expect, it } from 'vitest';
import type { DrawCommand, TileTexture } from '@weasel-js/renderer';
import type { TileBox } from '@weasel-js/tiles';
import type { View } from 'core/viewport/view';
import type { LayerDims } from './dims';
import { createTileHost, type TileBaker } from './tileHost';
import { GUTTER } from './tileSplit';
import type { TileOptions } from './tiles';

const TILE_PX = 64;
const SIZE = TILE_PX + 2 * GUTTER;

/** A host whose bakes move a clock: a tile costs `tileMs` whole, so one past the budget bakes in parts, and every
 *  draw costs `fixedMs` past that, whatever it covers. */
function rig(tileMs: number, budget = { ms: 10, tiles: 100 }, more: TileOptions = {}, fixedMs = 0) {
  let now = 0;
  const starts: View[] = [];
  const baker: TileBaker = {
    generation: 0, bytes: 0, idle: () => {}, release: () => {},
    bake: (_c, size) => ({ kind: 'tile-texture', size }),
    begin: (size) => ({ size, draw: () => true, cancel: () => {}, finish: (): TileTexture => ({ kind: 'tile-texture', size }) }),
  };
  const draw = (view: View, dims: LayerDims): DrawCommand[] => {
    if (!dims.bake) return [];
    now += fixedMs + (tileMs / (SIZE * SIZE)) * dims.width * dims.height;
    starts.push(view);
    return [];
  };
  const host = createTileHost(baker, budget, () => now);
  const pending: TileBox[] = [];
  const opts: TileOptions = { tilePx: TILE_PX, fadeMs: 0, damage: { since: () => pending.splice(0) }, ...more };
  const dims = { width: TILE_PX, height: TILE_PX, dpr: 1 };
  const frame = (view: View = { x: 0, y: 0, scale: { x: 1, y: 1 } }) => {
    host.layerFrame('bg', opts, view, dims, draw, undefined);
    host.endFrame();
  };
  /** Bakes begun of the level-0 tile at the origin: each first part (or whole bake) draws from its corner. */
  const begunAtOrigin = () => starts.filter((v) => v.scale.x === 1 && v.x === -GUTTER && v.y === -GUTTER).length;
  return { host, frame, begunAtOrigin, partsDrawn: () => starts.length, damage: (box: TileBox) => { pending.push(box); } };
}

describe('a tiled layer baking in parts', () => {
  it('bakes a tile damaged mid-bake once more, not twice, since its restart already holds the edit', () => {
    const r = rig(40);
    for (let f = 0; f < 100; f++) r.frame();
    expect(r.host.owesFrame()).toBe(false);
    r.damage([20, 20, 30, 30]);
    const before = r.begunAtOrigin();
    for (let f = 0; f < 10 && r.begunAtOrigin() === before; f++) r.frame();
    expect(r.begunAtOrigin()).toBe(before + 1);
    r.damage([20, 20, 30, 30]);
    const mid = r.begunAtOrigin();
    for (let f = 0; f < 100; f++) r.frame();
    expect(r.host.owesFrame()).toBe(false);
    expect(r.begunAtOrigin() - mid).toBe(1);
  });

  it('bakes a tile once on its return when an edit met it after its part bake was dropped', () => {
    const r = rig(40);
    r.frame();
    const far = { x: 100_000, y: 0, scale: { x: 1, y: 1 } };
    for (let f = 0; f < 3; f++) r.frame(far);
    r.damage([20, 20, 30, 30]);
    r.frame(far);
    const before = r.begunAtOrigin();
    for (let f = 0; f < 100; f++) r.frame();
    expect(r.host.owesFrame()).toBe(false);
    expect(r.begunAtOrigin() - before).toBe(1);
  });

  it('stops owing frames once a part-baked tile is no longer asked for, as past maxLevel', () => {
    const r = rig(40, undefined, { maxLevel: 0 });
    r.frame();
    expect(r.host.owesFrame()).toBe(true);
    const deep = { x: 0, y: 0, scale: { x: 8, y: 8 } };
    for (let f = 0; f < 3; f++) r.frame(deep);
    expect(r.host.owesFrame()).toBe(false);
  });
});

it.each([0, 5, 12, 30])('bakes an edited tile though another is part-baked, when a draw costs %i ms at least', (fixedMs) => {
  for (let editAt = 1; editAt < 30; editAt++) {
    const r = rig(40, { ms: 10, tiles: 4 }, {}, fixedMs);
    for (let f = 0; f < editAt; f++) r.frame();
    r.damage([20, 20, 30, 30]);
    let frames = 0;
    do r.frame(); while (r.host.owesFrame() && ++frames < 400);
    expect(r.host.owesFrame(), `edited at frame ${editAt}`).toBe(false);
  }
});

it('leaves a paused partial bake off the redraw schedule', () => {
  const r = rig(40);
  r.frame();
  expect(r.host.owesFrame()).toBe(true);
  r.host.setBudget({ tiles: 0 });
  r.frame();
  expect(r.host.owesFrame()).toBe(false);
});

it('spends a single slot on a visible partial bake when the new center tile yields', () => {
  const r = rig(40, { ms: 10, tiles: 1 });
  r.frame();
  const parts = r.partsDrawn();
  const panned = { x: 40, y: 0, scale: { x: 1, y: 1 } };
  r.frame(panned);
  expect(r.partsDrawn()).toBeGreaterThan(parts);
  for (let i = 0; i < 4; i++) r.frame(panned);
  expect(r.host.stats().held).toBeGreaterThan(0);
  expect(r.begunAtOrigin()).toBe(1);
});

it('gives a bake turn to a layer with work while another layer keeps receiving damage', () => {
  const baker: TileBaker = {
    generation: 0, bytes: 0, idle: () => {}, release: () => {},
    bake: (_c, size) => ({ kind: 'tile-texture', size }),
    begin: (size) => ({ size, draw: () => true, cancel: () => {}, finish: () => ({ kind: 'tile-texture', size }) }),
  };
  const host = createTileHost(baker, { ms: 10, tiles: 100 }, () => 0);
  const dims = { width: TILE_PX, height: TILE_PX, dpr: 1 };
  let editing = false;
  const damage = { since: () => editing ? 'all' as const : [] };
  const frame = (x: number) => {
    const opts = { tilePx: TILE_PX, fadeMs: 0 };
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    host.layerFrame('still', opts, { ...view, x }, dims, () => [], undefined);
    host.layerFrame('editing', { ...opts, damage }, view, dims, () => [], undefined);
    host.endFrame();
  };
  frame(0);
  frame(0);
  editing = true;
  frame(0);
  frame(TILE_PX * 4);
  expect(host.stats().baked).toBeGreaterThan(0);
});
