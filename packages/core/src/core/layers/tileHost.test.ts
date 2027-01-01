import { pathFromD } from '@weasel-js/geom';
import { describe, expect, it, vi } from 'vitest';
import type { DrawCommand, TileTexture } from '@weasel-js/renderer';
import type { View } from 'core/viewport/view';
import { drawLayers, drawOneLayer, type RenderLayer } from './render';
import { createTileHost, type TileBaker } from './tileHost';
import { GUTTER } from './tileSplit';
import type { LayerDims } from './dims';
import type { TileOptions } from './tiles';

const DIMS = { width: 400, height: 300, dpr: 1 };
const RECT: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 10, y: 10, width: 100, height: 100 }, fill: { paint: { color: 'red' } } };

/** A baker that hands out fake textures, counting what it holds. */
function fakeBaker(): TileBaker & { held: Set<TileTexture>; baked: number } {
  const held = new Set<TileTexture>();
  const b = {
    held, baked: 0, generation: 0,
    get bytes() { return held.size; },
    bake: (_cmds: readonly DrawCommand[], size: number) => {
      const t: TileTexture = { kind: 'tile-texture', size };
      held.add(t);
      b.baked++;
      return t;
    },
    begin: (size: number) => ({
      size, draw: () => true, finish: () => b.bake([], size), cancel: () => {},
    }),
    release: (t: TileTexture) => { held.delete(t); },
    idle: () => {},
  };
  return b;
}

function tiledLayer(tiles: TileOptions, draws: string[], deps?: () => readonly unknown[]): RenderLayer<null> {
  return {
    id: 'bg', label: 'bg', tiles,
    ...(deps ? { deps } : {}),
    draw: (_d, _v, dims) => {
      draws.push(dims.bake ? 'bake' : 'live');
      return [RECT];
    },
  };
}

const frame = (layer: RenderLayer<null>, host: ReturnType<typeof createTileHost>, view: View) =>
  drawLayers([layer], null, {}, undefined, view, DIMS, undefined, undefined, undefined, undefined, false, host);

const kinds = (cmds: DrawCommand[]): string[] => JSON.stringify(cmds).match(/"kind":"(tile|path)"/g) ?? [];

describe('a tiled layer', () => {
  it('zooms from fit-all to 64x and back without drawing the layer live once the floor is in', () => {
    const baker = fakeBaker();
    const host = createTileHost(baker, { ms: Infinity, tiles: 8 }, () => 0);
    const draws: string[] = [];
    const layer = tiledLayer({ tilePx: 64, fadeMs: 0, bounds: () => [0, 0, 2000, 2000] }, draws);
    for (let f = 0; f < 120; f++) {
      const s = 0.2 * 2 ** (6 * (f < 60 ? f / 59 : (119 - f) / 59));
      const out = frame(layer, host, { x: 900 - 200 / s, y: 900 - 150 / s, scale: { x: s, y: s } });
      expect(kinds(out).every((k) => k === '"kind":"tile"')).toBe(true);
      expect(host.stats().liveDraws).toBe(0);
    }
    expect(draws.every((d) => d === 'bake')).toBe(true);
    expect(baker.baked).toBeGreaterThan(0);
  });

  it('draws live past maxLevel', () => {
    const host = createTileHost(fakeBaker(), {}, () => 0);
    const draws: string[] = [];
    const out = frame(tiledLayer({ tilePx: 64, maxLevel: 1, bounds: () => [0, 0, 100, 100] }, draws), host, { x: 0, y: 0, scale: { x: 8, y: 8 } });
    expect(draws).toEqual(['live']);
    expect(kinds(out)).toEqual(['"kind":"path"']);
  });

  it('reads its options on every frame, not only the first', () => {
    const host = createTileHost(fakeBaker(), { ms: Infinity, tiles: 100 }, () => 0);
    const draws: string[] = [];
    const view = { x: 0, y: 0, scale: { x: 8, y: 8 } };
    frame(tiledLayer({ tilePx: 64, maxLevel: 1, bounds: () => [0, 0, 100, 100] }, draws), host, view);
    expect(draws).toEqual(['live']);
    let asked = 0;
    const out = frame(tiledLayer({ tilePx: 64, fadeMs: 0, maxLevel: 10, bounds: () => (asked++, [0, 0, 100, 100]) }, draws), host, view);
    expect(kinds(out)).toContain('"kind":"tile"');
    expect(asked).toBeGreaterThan(0);
  });

  it('shares one tile budget across its layers, so a later layer bakes nothing once it is spent', () => {
    const baker = fakeBaker();
    const host = createTileHost(baker, { ms: Infinity, tiles: 4 }, () => 0);
    const layers = Array.from({ length: 6 }, (_, i) => ({ ...tiledLayer({ tilePx: 64, bounds: () => [0, 0, 2000, 2000] }, []), id: `l${i}` }));
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    for (let f = 0; f < 3; f++) {
      const before = baker.baked;
      drawLayers(layers, null, {}, undefined, view, DIMS, undefined, undefined, undefined, undefined, false, host);
      expect(baker.baked - before).toBeLessThanOrEqual(4);
      expect(host.stats().baked).toBeLessThanOrEqual(4);
    }
  });

  it('bakes nothing, and owes no frame for it, under a budget of no tiles or no time', () => {
    for (const budget of [{ tiles: 0 }, { ms: 0 }]) {
      const baker = fakeBaker();
      const host = createTileHost(baker, budget, () => 0);
      const layer = tiledLayer({ tilePx: 64, bounds: () => [0, 0, 2000, 2000] }, []);
      for (let f = 0; f < 3; f++) frame(layer, host, { x: 0, y: 0, scale: { x: 1, y: 1 } });
      expect(baker.baked).toBe(0);
      expect(host.owesFrame()).toBe(false);
    }
  });

  it('draws an edit through its stale tile in place of that tile, so what moved does not show twice', () => {
    const host = createTileHost(fakeBaker(), { ms: Infinity, tiles: 100 }, () => 0);
    let pending: 'all' | [number, number, number, number][] = [];
    const layer = tiledLayer({ tilePx: 64, fadeMs: 0, bounds: () => [0, 0, 2000, 2000], damage: { since: () => { const d = pending; pending = []; return d; } } }, []);
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    for (let f = 0; f < 5; f++) frame(layer, host, view);
    const tilesBefore = kinds(frame(layer, host, view)).filter((k) => k === '"kind":"tile"').length;
    pending = [[10, 10, 20, 20]];
    const out = frame(layer, host, view);
    expect(host.stats().liveDraws).toBe(1);
    expect(kinds(out).filter((k) => k === '"kind":"tile"').length).toBe(tilesBefore - 1);
  });

  it('hands a damage feed shared by two layers to both, though reading it drains it', () => {
    const host = createTileHost(fakeBaker(), { ms: Infinity, tiles: 100 }, () => 0);
    let pending: 'all' | [number, number, number, number][] = [];
    const damage = { since: () => { const d = pending; pending = []; return d; } };
    const layers = ['a', 'b'].map((id) => ({ ...tiledLayer({ tilePx: 64, fadeMs: 0, bounds: () => [0, 0, 2000, 2000], damage }, []), id }));
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const both = () => drawLayers(layers, null, {}, undefined, view, DIMS, undefined, undefined, undefined, undefined, false, host);
    for (let f = 0; f < 5; f++) both();
    pending = [[10, 10, 20, 20]];
    both();
    expect(host.stats().liveDraws).toBe(2);
  });

  it('stales every tile when its deps move, and bakes them again', () => {
    const baker = fakeBaker();
    const host = createTileHost(baker, { ms: Infinity, tiles: 100 }, () => 0);
    let version = 0;
    const layer = tiledLayer({ tilePx: 64, fadeMs: 0, bounds: () => [0, 0, 500, 500] }, [], () => [version]);
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    for (let f = 0; f < 5; f++) frame(layer, host, view);
    const before = baker.baked;
    frame(layer, host, view);
    expect(baker.baked).toBe(before);
    version++;
    frame(layer, host, view);
    frame(layer, host, view);
    frame(layer, host, view);
    expect(baker.baked).toBeGreaterThan(before);
  });

  it('stales every tile when its deps move across a frame drawn without deps', () => {
    const baker = fakeBaker();
    const host = createTileHost(baker, { ms: Infinity, tiles: 100 }, () => 0);
    const tiles: TileOptions = { tilePx: 64, fadeMs: 0, bounds: () => [0, 0, 500, 500] };
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    for (let f = 0; f < 5; f++) frame(tiledLayer(tiles, [], () => ['a']), host, view);
    frame(tiledLayer(tiles, []), host, view);
    const before = baker.baked;
    for (let f = 0; f < 3; f++) frame(tiledLayer(tiles, [], () => ['b']), host, view);
    expect(baker.baked).toBeGreaterThan(before);
  });

  it('stales every tile when its damage source is another, as for another scene with the same layers', () => {
    const baker = fakeBaker();
    const host = createTileHost(baker, { ms: Infinity, tiles: 100 }, () => 0);
    const quiet = () => ({ since: () => [] as const });
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const first = quiet();
    for (let f = 0; f < 5; f++) frame(tiledLayer({ tilePx: 64, fadeMs: 0, bounds: () => [0, 0, 500, 500], damage: first }, []), host, view);
    const before = baker.baked;
    const next = quiet();
    for (let f = 0; f < 3; f++) frame(tiledLayer({ tilePx: 64, fadeMs: 0, bounds: () => [0, 0, 500, 500], damage: next }, []), host, view);
    expect(baker.baked).toBeGreaterThan(before);
  });

  it('frees its tiles once it is no longer drawn tiled', () => {
    const baker = fakeBaker();
    const host = createTileHost(baker, { ms: Infinity, tiles: 100 }, () => 0);
    frame(tiledLayer({ tilePx: 64, bounds: () => [0, 0, 500, 500] }, []), host, { x: 0, y: 0, scale: { x: 1, y: 1 } });
    expect(baker.held.size).toBeGreaterThan(0);
    drawLayers([], null, {}, undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS, undefined, undefined, undefined, undefined, false, host);
    expect(baker.held.size).toBe(0);
  });

  it('draws a screen-space layer live, warning once and reporting no error, with a tile host or without', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errors: string[] = [];
    const draws: string[] = [];
    const layer: RenderLayer<null> = { ...tiledLayer({}, draws), id: 'screen-tiled', space: 'screen' };
    const host = createTileHost(fakeBaker());
    for (const h of [host, host, undefined]) {
      const out = drawLayers([layer], null, {}, undefined, undefined, DIMS, undefined, (f) => errors.push(f.layerId), undefined, undefined, false, h);
      expect(kinds(out)).toEqual(['"kind":"path"']);
    }
    expect(errors).toEqual([]);
    expect(draws).toEqual(['live', 'live', 'live']);
    expect(warn.mock.calls.filter((c) => String(c[0]).includes('screen-tiled'))).toHaveLength(1);
    warn.mockRestore();
  });
});

describe('the byte budget', () => {
  it('bounds every tiled layer of the canvas together, not each one alone', () => {
    const baker = fakeBaker();
    const tileBytes = (t: TileTexture) => t.size * t.size * 4;
    const side = 64 + 2 * GUTTER;
    const bytes = 40 * side * side * 4;
    const host = createTileHost(baker, { ms: Infinity, tiles: 100, bytes }, () => 0);
    const opts: TileOptions = { tilePx: 64, fadeMs: 0 };
    const draw = () => [RECT];
    for (let f = 0; f < 30; f++) {
      const view = { x: f * 400, y: 0, scale: { x: 1, y: 1 } };
      host.layerFrame('a', opts, view, DIMS, draw, undefined);
      host.layerFrame('b', opts, view, DIMS, draw, undefined);
      host.layerFrame('c', opts, view, DIMS, draw, undefined);
      host.endFrame();
    }
    const held = [...baker.held].reduce((n, t) => n + tileBytes(t), 0);
    expect(held).toBeGreaterThan(0);
    expect(held).toBeLessThanOrEqual(bytes);
  });
});

describe('its stats', () => {
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const draw = () => [RECT];

  it('time only bakes, so a frame that bakes nothing spent no bake time', () => {
    let now = 0;
    const host = createTileHost(fakeBaker(), { ms: Infinity, tiles: 100 }, () => now++);
    const opts: TileOptions = { tilePx: 64, fadeMs: 0, bounds: () => [0, 0, 500, 500] };
    for (let f = 0; f < 5; f++) {
      host.layerFrame('a', opts, view, DIMS, draw, undefined);
      host.endFrame();
    }
    expect(host.stats().baked).toBe(0);
    expect(host.stats().bakeMs).toBe(0);
  });

  it('count a tile baked in parts only in the frame it is whole', () => {
    let now = 0;
    const finished: number[] = [];
    const baker = { ...fakeBaker(), bake: (_c: readonly DrawCommand[], size: number): TileTexture => ({ kind: 'tile-texture', size }) };
    const host = createTileHost(baker, { ms: 10, tiles: 100 }, () => now);
    // A tile costs 40 ms against 10 a frame.
    const slow = (_v: View, dims: { width: number; height: number; bake?: boolean }) => {
      if (dims.bake) now += (40 * dims.width * dims.height) / (66 * 66);
      return [RECT];
    };
    for (let f = 0; f < 6; f++) {
      host.layerFrame('a', { tilePx: 64 }, view, { width: 64, height: 64, dpr: 1 }, slow, undefined);
      host.endFrame();
      finished.push(host.stats().baked);
    }
    expect(finished[0]).toBe(0);
    expect(finished.reduce((a, b) => a + b, 0)).toBeLessThan(6);
    expect(finished.some((n) => n > 0)).toBe(true);
  });

  it('report the bytes held once a frame that baked nothing frees the scratch buffer', () => {
    const inner = fakeBaker();
    let scratch = 0;
    const baker = {
      ...inner,
      get bytes() { return inner.held.size + scratch; },
      bake: (c: readonly DrawCommand[], size: number) => { scratch = 1; return inner.bake(c, size); },
      idle: () => { scratch = 0; },
    };
    const host = createTileHost(baker, { ms: Infinity, tiles: 100 }, () => 0);
    const opts: TileOptions = { tilePx: 64, fadeMs: 0, bounds: () => [0, 0, 500, 500] };
    let baked = 0;
    // The first frame to bake nothing after one that baked: the last the canvas may draw.
    for (let f = 0; f < 10 && !(baked > 0 && host.stats().baked === 0); f++) {
      baked = host.stats().baked;
      host.layerFrame('a', opts, view, DIMS, draw, undefined);
      host.endFrame();
    }
    expect(baked).toBeGreaterThan(0);
    expect(host.stats().baked).toBe(0);
    expect(host.stats().bytes).toBe(inner.held.size);
  });
});

it('draws backdrop composites live until the layer changes, then tries tiling again', () => {
  const baker = fakeBaker();
  const host = createTileHost(baker, { ms: Infinity, tiles: 100 }, () => 0);
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  let mode = 'backdrop';
  const draws: string[] = [];
  const layer: RenderLayer<null> = {
    ...tiledLayer({ tilePx: 64, fadeMs: 0, bounds: () => [0, 0, 100, 100] }, draws, () => [mode]),
    draw: (_data, _view, dims) => {
      draws.push(dims.bake ? 'bake' : 'live');
      const erase: DrawCommand = { kind: 'group', composite: 'destination-out', children: [RECT] };
      return mode === 'backdrop' ? [erase] : [{ kind: 'group', isolate: true, children: [RECT, erase] }];
    },
  };
  expect(kinds(frame(layer, host, view))).toEqual(['"kind":"path"']);
  expect(baker.held.size).toBe(0);
  expect(draws).toEqual(['bake', 'live']);
  frame(layer, host, view);
  expect(draws).toEqual(['bake', 'live', 'live']);
  host.setBudget({ tiles: 0 });
  mode = 'isolated';
  expect(kinds(frame(layer, host, view))).toEqual(['"kind":"path"', '"kind":"path"']);
  host.setBudget({ ms: Infinity, tiles: 100 });
  expect(kinds(frame(layer, host, view))).toContain('"kind":"tile"');
});

it('uses the default count when the tile count is explicitly undefined', () => {
  const baker = fakeBaker();
  const options = Object.assign({}, { tiles: undefined });
  const host = createTileHost(baker, options as Parameters<typeof createTileHost>[1], () => 0);
  frame(tiledLayer({ tilePx: 64 }, []), host, { x: 0, y: 0, scale: { x: 1, y: 1 } });
  expect(baker.baked).toBe(4);
});

it.each([2, 3])('shares a single bake slot across %i busy layers', (count) => {
  const host = createTileHost(fakeBaker(), { tiles: 1 }, () => 0);
  const layers = Array.from({ length: count }, () => [] as string[]);
  for (let f = 0; f < count; f++) {
    layers.forEach((draws, i) => {
      const layer = tiledLayer({ tilePx: 64, fadeMs: 0 }, draws);
      host.layerFrame(String(i), layer.tiles!, { x: 0, y: 0, scale: { x: 1, y: 1 } }, DIMS,
        (view, dims) => layer.draw(null, view, dims), undefined);
    });
    host.endFrame();
    expect(host.stats().baked).toBe(1);
  }
  expect(layers.every((draws) => draws.includes('bake'))).toBe(true);
});

it('excludes planning and live drawing from the shared bake allowance', () => {
  let now = 0;
  const host = createTileHost(fakeBaker(), { ms: 10, tiles: 2 }, () => now);
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  host.layerFrame('first', { tilePx: 64, maxLevel: -1 }, view, DIMS, () => { now += 12; return []; }, undefined);
  host.layerFrame('second', { tilePx: 64, bounds: () => { now += 12; return [0, 0, 64, 64]; } },
    view, DIMS, () => [], undefined);
  host.endFrame();
  expect(host.stats().baked).toBe(2);
  expect(host.stats().bakeMs).toBe(0);
});

it('passes the plane flag to split and whole bakes', () => {
  const baker = fakeBaker();
  const begin = vi.spyOn(baker, 'begin');
  const whole = vi.spyOn(baker, 'bake');
  const host = createTileHost(baker, { ms: Infinity, tiles: 4 }, () => 0);
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  for (const inPlane of [true, undefined] as const) {
    const draws = vi.fn((_view: View, _dims: LayerDims): DrawCommand[] => []);
    const dims = inPlane ? { ...DIMS, inPlane } : DIMS;
    host.layerFrame('layer', { tilePx: 64 }, view, dims, draws, [inPlane]);
    host.endFrame();
    expect(draws).toHaveBeenCalled();
    for (const [, bakeDims] of draws.mock.calls) {
      expect(bakeDims).toMatchObject({ bake: true });
      expect('inPlane' in bakeDims ? bakeDims.inPlane : undefined).toBe(inPlane);
    }
  }
  expect(begin).toHaveBeenCalled();
  expect(whole).toHaveBeenCalled();
});

it('finishes split bakes in three layers sharing a single tile slot', () => {
  let now = 0;
  const baker = fakeBaker();
  const host = createTileHost(baker, { ms: 2, tiles: 1 }, () => now);
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const finished = new Set<string>();
  for (let frame = 0; frame < 150 && finished.size < 3; frame++) {
    for (const layer of ['first', 'second', 'third']) {
      const before = baker.baked;
      host.layerFrame(layer, { tilePx: 64, fadeMs: 0 }, view, DIMS, (_view, dims) => {
        now += 40 * dims.width * dims.height / (64 + 2 * GUTTER) ** 2;
        return [];
      }, undefined);
      if (baker.baked > before) finished.add(layer);
    }
    host.endFrame();
    expect(host.stats().baked).toBeLessThanOrEqual(1);
  }
  expect(finished.size).toBe(3);
});

describe('a frame whose build threw', () => {
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const opts = (damage?: TileOptions['damage']): TileOptions => ({ tilePx: 64, fadeMs: 0, bounds: () => [0, 0, 2000, 2000], ...(damage ? { damage } : {}) });
  const draw = () => [RECT];

  it('leaves the frame after it a whole bake budget once abandoned', () => {
    const baker = fakeBaker();
    const host = createTileHost(baker, { ms: Infinity, tiles: 1 }, () => 0);
    host.layerFrame('a', opts(), view, DIMS, draw, undefined);
    expect(baker.baked).toBe(1);
    host.abandonFrame!();
    host.layerFrame('a', opts(), view, DIMS, draw, undefined);
    expect(baker.baked).toBe(2);
    host.endFrame();
  });

  it('keeps the tiles of the layers it never reached', () => {
    const baker = fakeBaker();
    const host = createTileHost(baker, { ms: Infinity, tiles: 100 }, () => 0);
    for (let f = 0; f < 3; f++) {
      host.layerFrame('a', opts(), view, DIMS, draw, undefined);
      host.layerFrame('b', opts(), view, DIMS, draw, undefined);
      host.endFrame();
    }
    const held = baker.held.size;
    const baked = baker.baked;
    host.layerFrame('a', opts(), view, DIMS, draw, undefined);
    host.abandonFrame!();
    expect(baker.held.size).toBe(held);
    host.layerFrame('a', opts(), view, DIMS, draw, undefined);
    host.layerFrame('b', opts(), view, DIMS, draw, undefined);
    host.endFrame();
    expect(baker.baked).toBe(baked);
    expect(host.stats().held).toBe(held);
  });

  it('applies a shared feed’s reach before any later read can replace it', () => {
    const host = createTileHost(fakeBaker(), { ms: Infinity, tiles: 100 }, () => 0);
    let pending: [number, number, number, number][] = [];
    let reach = 0;
    const damage = {
      since: () => {
        const hit = pending;
        pending = [];
        reach = hit.length ? 4 : 0;
        return hit;
      },
      reachPx: () => reach,
    };
    const first = () => host.layerFrame('a', opts(damage), view, DIMS, draw, undefined);
    const second = () => host.layerFrame('b', opts(damage), view, DIMS, draw, undefined);
    for (let f = 0; f < 5; f++) {
      first();
      second();
      host.endFrame();
    }
    const before = kinds(second()).length;
    first();
    host.endFrame();
    for (let f = 0; f < 3; f++) {
      pending = [[60, 10, 62, 20]];
      first();
      host.abandonFrame!();
    }
    const out = second();
    host.endFrame();
    expect(kinds(out).filter((kind) => kind === '"kind":"tile"')).toHaveLength(before - 2);
  });

  it('does not replay damage after the layer that used its feed is removed', () => {
    const host = createTileHost(fakeBaker(), { ms: Infinity, tiles: 100 }, () => 0);
    let pending: [number, number, number, number][] = [];
    const reachPx = vi.fn(() => 4);
    const damage = { since: () => pending.splice(0), reachPx };
    host.layerFrame('a', opts(damage), view, DIMS, draw, undefined);
    host.endFrame();
    pending = [[10, 10, 20, 20]];
    host.layerFrame('a', opts(damage), view, DIMS, draw, undefined);
    host.abandonFrame!();
    host.endFrame();

    reachPx.mockClear();
    host.layerFrame('new-layer', opts(damage), view, DIMS, draw, undefined);
    host.endFrame();
    expect(reachPx).not.toHaveBeenCalled();
  });

  it('is abandoned by drawLayers when its walk throws', () => {
    const baker = fakeBaker();
    const host = createTileHost(baker, { ms: Infinity, tiles: 1 }, () => 0);
    const tiled = tiledLayer(opts(), []);
    const bad: RenderLayer<null> = { id: 'bad', label: 'bad', draw: () => { throw new Error('bad layer'); } };
    const report = () => { throw new Error('report'); };
    expect(() => drawLayers([tiled, bad], null, {}, undefined, view, DIMS, undefined, report, undefined, undefined, false, host)).toThrow('report');
    expect(baker.baked).toBe(1);
    frame(tiled, host, view);
    expect(baker.baked).toBe(2);
  });
});
it('rereads a resubmitted budget', () => {
  const budget = { tiles: 1 };
  const baker = fakeBaker();
  const host = createTileHost(baker, budget, () => 0);
  budget.tiles = 0;
  host.setBudget(budget);
  frame(tiledLayer({ tilePx: 64 }, []), host, { x: 0, y: 0, scale: { x: 1, y: 1 } });
  expect(baker.baked).toBe(0);
});

it('keeps warm tiles when a frame with a different tile size is abandoned', () => {
  const baker = fakeBaker();
  const host = createTileHost(baker, { ms: Infinity, tiles: 100 }, () => 0);
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const opts = { tilePx: 64, fadeMs: 0 };
  const draw = () => [RECT];
  host.layerFrame('a', opts, view, DIMS, draw, undefined);
  host.endFrame();
  host.layerFrame('a', { ...opts, tilePx: 128 }, view, DIMS, draw, undefined);
  host.abandonFrame!();
  const before = baker.baked;
  host.layerFrame('a', opts, view, DIMS, draw, undefined);
  host.endFrame();
  expect(baker.baked).toBe(before);
});

it.each([
  ['a backdrop composite', [{ kind: 'group', composite: 'copy', children: [RECT] }] satisfies DrawCommand[]],
  ['seven scene clips', Array.from({ length: 7 }).reduce<DrawCommand[]>((children) =>
    [{ kind: 'group', clip: pathFromD('M0 0H64V64H0Z'), children }], [RECT])],
])('draws the whole live preview for %s', (_reason, preview) => {
  const host = createTileHost(fakeBaker(), { ms: Infinity, tiles: 100 }, () => 0);
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const draw = (_view: View, dims: LayerDims) => dims.bake ? [RECT] : preview;
  host.layerFrame('layer', { tilePx: 64 }, view, DIMS, draw, undefined);
  host.endFrame();
  const out = host.layerFrame('layer', { tilePx: 64, over: () => [[10, 10, 20, 20]] }, view, DIMS, draw, undefined);
  host.endFrame();
  expect(out).toEqual(preview);
});

it('refreshes warm tiles when the coordinate mode changes at the same view', () => {
  const baker = fakeBaker();
  const host = createTileHost(baker, { ms: Infinity, tiles: 100 }, () => 0);
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const paint = (dims: LayerDims) => {
    host.layerFrame('a', { tilePx: 64, fadeMs: 0 }, view, dims, () => [RECT], undefined);
    host.endFrame();
    return host.stats().baked;
  };
  expect(paint(DIMS)).toBeGreaterThan(0);
  expect(paint(DIMS)).toBe(0);
  paint({ ...DIMS, inPlane: true });
  expect(paint({ ...DIMS, inPlane: true })).toBeGreaterThan(0);
});

it.each([false, true])('draws a tiled mask live until its coverage settles (nested: %s)', (nested) => {
  let now = 0;
  const host = createTileHost(fakeBaker(), { ms: 0 }, () => now);
  const draws: string[] = [];
  const tiled = tiledLayer({ tilePx: 64, fadeMs: 100 }, draws);
  const layer: RenderLayer<null> = nested ? {
    id: 'container', label: 'Container', tilesWithin: true,
    draw: (data, view, dims) => drawOneLayer(tiled, data, view, dims, undefined, undefined, dims.tiles),
  } : tiled;
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const paint = () => drawLayers([layer], null, {}, undefined, view, DIMS, undefined, undefined, [
    { id: 'mask', layers: [layer.id], composite: 'destination-in' },
  ], undefined, false, host);
  expect(JSON.stringify(paint())).toContain('"kind":"path"');
  host.setBudget({ ms: Infinity, tiles: 100 });
  expect(JSON.stringify(paint())).toContain('"kind":"path"');
  now = 50;
  expect(JSON.stringify(paint())).toContain('"kind":"path"');
  now = 150;
  expect(JSON.stringify(paint())).toContain('"kind":"tile"');
  host.dispose();
});
