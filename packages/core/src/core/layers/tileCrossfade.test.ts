/** A tiled layer's level crossfade as draw commands, and when it is skipped. */
import { afterEach, describe, expect, it } from 'vitest';
import type { DrawCommand, GroupDrawCommand, TileTexture } from '@weasel-js/renderer';
import { stubReducedMotion } from '@weasel-js/react/testing/stubMatchMedia';
import { createScene } from 'core/scene/scene';
import type { Scene } from 'core/scene/types';
import { createFrameWriter } from '../../canvas/renderWorker/wire/frameWriter';
import { createTileHost, type TileBaker } from './tileHost';
import type { TileOptions } from './tiles';

const DIMS = { width: 400, height: 300, dpr: 1 };
const keep = (size: number): TileTexture => ({ kind: 'tile-texture', size });

function rig(opts: TileOptions = {}) {
  let now = 0;
  const baker: TileBaker = {
    generation: 0, bytes: 0, idle: () => {}, release: () => {}, bake: (_c, size) => keep(size),
    begin: (size) => ({ size, draw: () => true, cancel: () => {}, finish: () => keep(size) }),
  };
  const host = createTileHost(baker, { ms: Infinity, tiles: 1000 }, () => now);
  const frame = (scale: number, ms = 16): DrawCommand[] => {
    now += ms;
    const out = host.layerFrame('a', { tilePx: 64, ...opts }, { x: 0, y: 0, scale: { x: scale, y: scale } }, DIMS, () => [], undefined);
    host.endFrame();
    return out;
  };
  const settle = (scale: number) => { for (let i = 0; i < 5; i++) frame(scale, 1000); };
  return { host, frame, settle };
}
const opacities = (cmds: readonly DrawCommand[]) => new Set(cmds.map((c) => (c.kind === 'tile' ? +(c.opacity ?? 1).toFixed(4) : c.kind)));

afterEach(() => { stubReducedMotion(false); });

describe('a tiled layer changing level', () => {
  it('adds the two levels\' shares in a buffer of their own, then draws the new one alone and asks for no more', () => {
    const r = rig();
    r.settle(1);
    r.frame(2);
    const [mix, ...more] = r.frame(2, 40) as GroupDrawCommand[];
    expect(more).toEqual([]);
    expect(mix).toMatchObject({ kind: 'group', isolate: true });
    const added = mix!.children.at(-1) as GroupDrawCommand;
    expect(added).toMatchObject({ kind: 'group', composite: 'lighter' });
    expect(opacities(mix!.children.slice(0, -1))).toEqual(new Set([0.75]));
    expect(opacities(added.children)).toEqual(new Set([0.25]));
    expect(r.host.owesFrame()).toBe(true);
    const after = r.frame(2, 200);
    expect(opacities(after)).toEqual(new Set([1]));
    expect(r.host.owesFrame()).toBe(false);
  });

  it('turns at once under prefers-reduced-motion, as each tile does, unless the layer names a fade', () => {
    stubReducedMotion(true);
    const r = rig();
    expect(opacities(r.frame(1))).toEqual(new Set([1]));
    r.settle(1);
    expect(opacities(r.frame(2))).toEqual(new Set([1]));
    expect(r.host.owesFrame()).toBe(false);
    const named = rig({ fadeMs: 100 });
    named.settle(1);
    named.frame(2);
    expect(named.frame(2, 50)[0]).toMatchObject({ kind: 'group', isolate: true });
  });

  it('tells a render worker of the page\'s reduced motion, which it cannot ask for', () => {
    const scene = createScene({ systemLayers: [{ id: 'main' }] }) as unknown as Scene<unknown, string, unknown>;
    const tiles = { main: {}, other: { fadeMs: 50 } };
    const write = () => createFrameWriter().write({ scene, tiles, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, width: 1, height: 1, dpr: 1 }).tiles;
    expect(write()).toEqual({ main: { fadeMs: 160 }, other: { fadeMs: 50 } });
    stubReducedMotion(true);
    expect(write()).toEqual({ main: { fadeMs: 0 }, other: { fadeMs: 50 } });
  });
});

it('counts finer tiles drawn in place of missing tiles after zooming out', () => {
  const r = rig({ fadeMs: 0 });
  r.settle(2);
  r.host.setBudget({ tiles: 0 });
  r.frame(0.5);
  expect(r.host.stats().standIns).toBeGreaterThan(0);
});
