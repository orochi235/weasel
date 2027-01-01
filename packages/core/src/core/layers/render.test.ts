import { describe, expect, it, vi } from 'vitest';
import { type LayerCommandCache, type LayerDrawSpan, type LayerGroup, type RenderLayer, drawLayers, drawOneLayer, isLayerVisible, paintedLayers } from './render';
import { warnLayersOnce } from './unknownOrderIds';
import { viewToMat3, type DrawCommand } from '@weasel-js/renderer';

describe('drawLayers', () => {
  it('returns concatenated DrawCommands from each visible layer in order', () => {
    // Use screen-space layers so commands pass through unwrapped — this
    // test exercises iteration order, not the world-space auto-wrap.
    const aCmd: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }, fill: { paint: { kind: 'solid', color: '#fff' } } };
    const bCmd: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 1, y: 1, width: 1, height: 1 }, fill: { paint: { kind: 'solid', color: '#000' } } };
    const a: RenderLayer<unknown> = { id: 'a', label: 'A', space: 'screen', draw: () => [aCmd] };
    const b: RenderLayer<unknown> = { id: 'b', label: 'B', space: 'screen', draw: () => [bCmd] };
    const out = drawLayers([a, b], null, {}, undefined, undefined, { width: 10, height: 10, dpr: 1 });
    expect(out).toEqual([aCmd, bCmd]);
  });

  it('reports each layer\'s slice of the output, and a group run as one slice', () => {
    const cmd = (): DrawCommand => ({ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }, fill: { paint: { kind: 'solid', color: '#fff' } } });
    const a: RenderLayer<unknown> = { id: 'a', label: 'A', space: 'screen', draw: () => [cmd(), cmd()] };
    const empty: RenderLayer<unknown> = { id: 'empty', label: 'E', space: 'screen', draw: () => [] };
    const b: RenderLayer<unknown> = { id: 'b', label: 'B', space: 'screen', draw: () => [cmd()] };
    const c: RenderLayer<unknown> = { id: 'c', label: 'C', space: 'screen', draw: () => [cmd()] };
    const spans: LayerDrawSpan[] = [];
    const out = drawLayers(
      [a, empty, b, c], null, {}, undefined, undefined, { width: 10, height: 10, dpr: 1 },
      undefined, undefined, [{ id: 'bc', layers: ['b', 'c'], effects: [] }], spans,
    );
    expect(spans.map(({ id, start, end }) => ({ id, start, end }))).toEqual([
      { id: 'a', start: 0, end: 2 },
      { id: 'empty', start: 2, end: 2 },
      { id: 'bc', start: 2, end: out.length },
    ]);
    for (const s of spans) expect(s.buildMs).toBeGreaterThanOrEqual(0);
  });

  it('honors the order array', () => {
    const a: RenderLayer<unknown> = { id: 'a', label: 'A', space: 'screen', draw: () => [{ kind: 'group', children: [] }] };
    const b: RenderLayer<unknown> = { id: 'b', label: 'B', space: 'screen', draw: () => [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }, fill: { paint: { kind: 'solid', color: '#fff' } } }] };
    const out = drawLayers([a, b], null, {}, ['b', 'a'], undefined, { width: 10, height: 10, dpr: 1 });
    expect(out[0].kind).toBe('path');
    expect(out[1].kind).toBe('group');
  });

  it('skips layers whose visibility is false', () => {
    const draw = vi.fn(() => [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }, fill: { paint: { kind: 'solid', color: '#fff' } } }] as DrawCommand[]);
    const a: RenderLayer<unknown> = { id: 'a', label: 'A', draw };
    const out = drawLayers([a], null, { a: false }, undefined, undefined, { width: 10, height: 10, dpr: 1 });
    expect(out).toEqual([]);
    expect(draw).not.toHaveBeenCalled();
  });

  it('respects defaultVisible: false', () => {
    const draw = vi.fn(() => [] as DrawCommand[]);
    const a: RenderLayer<unknown> = { id: 'a', label: 'A', draw, defaultVisible: false };
    drawLayers([a], null, {}, undefined, undefined, { width: 10, height: 10, dpr: 1 });
    expect(draw).not.toHaveBeenCalled();
  });

  it('explicit visibility overrides defaultVisible', () => {
    const hiddenDraw = vi.fn(() => [] as DrawCommand[]);
    const shownDraw = vi.fn(() => [] as DrawCommand[]);
    const hidden: RenderLayer<unknown> = { id: 'hidden', label: 'H', draw: hiddenDraw, defaultVisible: true };
    const shown: RenderLayer<unknown> = { id: 'shown', label: 'S', draw: shownDraw, defaultVisible: false };
    drawLayers([hidden, shown], null, { hidden: false, shown: true }, undefined, undefined, { width: 10, height: 10, dpr: 1 });
    expect(hiddenDraw).not.toHaveBeenCalled();
    expect(shownDraw).toHaveBeenCalled();
  });

  it('always draws alwaysOn layers regardless of visibility map', () => {
    const cmd: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }, fill: { paint: { kind: 'solid', color: '#fff' } } };
    const a: RenderLayer<unknown> = { id: 'a', label: 'A', space: 'screen', alwaysOn: true, draw: () => [cmd] };
    const out = drawLayers([a], null, { a: false }, undefined, undefined, { width: 10, height: 10, dpr: 1 });
    expect(out).toEqual([cmd]);
  });

  it('wraps world-space layer output in a group with viewToMat3 transform', () => {
    const cmd: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }, fill: { paint: { kind: 'solid', color: '#fff' } } };
    const a: RenderLayer<unknown> = { id: 'a', label: 'A', draw: () => [cmd] };
    const view = { x: 5, y: 7, scale: { x: 2, y: 2 } };
    const out = drawLayers([a], null, {}, undefined, view, { width: 10, height: 10, dpr: 1 });
    expect(out).toEqual([{ kind: 'group', transform: viewToMat3(view), children: [cmd] }]);
  });

  it('does not emit an empty group when a world-space layer returns no commands', () => {
    const a: RenderLayer<unknown> = { id: 'a', label: 'A', draw: () => [] };
    const out = drawLayers([a], null, {}, undefined, undefined, { width: 10, height: 10, dpr: 1 });
    expect(out).toEqual([]);
  });

  it('layers absent from order array are skipped', () => {
    const aDraw = vi.fn(() => [] as DrawCommand[]);
    const bDraw = vi.fn(() => [] as DrawCommand[]);
    const a: RenderLayer<unknown> = { id: 'a', label: 'A', draw: aDraw };
    const b: RenderLayer<unknown> = { id: 'b', label: 'B', draw: bDraw };
    drawLayers([a, b], null, {}, ['a'], undefined, { width: 10, height: 10, dpr: 1 });
    expect(aDraw).toHaveBeenCalled();
    expect(bDraw).not.toHaveBeenCalled();
  });

  it('repeated unknown ids in order are dropped, with one warning per id', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const draw = vi.fn(() => [] as DrawCommand[]);
      const a: RenderLayer<unknown> = { id: 'a', label: 'A', draw };
      drawLayers([a], null, {}, ['ghost', 'a', 'ghost'], undefined, { width: 10, height: 10, dpr: 1 });
      drawLayers([a], null, {}, ['ghost', 'a', 'ghost'], undefined, { width: 10, height: 10, dpr: 1 });
      expect(draw).toHaveBeenCalledTimes(2);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0]![0])).toContain('"ghost", which matches no layer');
    } finally {
      warn.mockRestore();
    }
  });

  it('passes view and dims through to draw', () => {
    const draw = vi.fn(() => [] as DrawCommand[]);
    const a: RenderLayer<unknown> = { id: 'a', label: 'A', draw };
    drawLayers([a], 'data', {}, undefined, { x: 5, y: 7, scale: { x: 2, y: 2 } }, { width: 320, height: 240, dpr: 1 });
    expect(draw).toHaveBeenCalledWith('data', { x: 5, y: 7, scale: { x: 2, y: 2 } }, { width: 320, height: 240, dpr: 1 });
  });

  it('uses identity view when view is undefined', () => {
    const draw = vi.fn(() => [] as DrawCommand[]);
    const a: RenderLayer<unknown> = { id: 'a', label: 'A', draw };
    drawLayers([a], null, {}, undefined, undefined, { width: 1, height: 1, dpr: 1 });
    expect(draw).toHaveBeenCalledWith(null, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 1, height: 1, dpr: 1 });
  });
});

function countingLayer(id: string, calls: { n: number }): RenderLayer<{ v: number }> {
  return {
    id,
    label: id,
    deps: (data) => [data.v],
    draw: (data) => {
      calls.n += 1;
      return [
        {
          kind: 'path',
          path: { kind: 'rect', x: data.v, y: 0, width: 1, height: 1 },
          fill: { paint: { kind: 'solid', color: '#fff' } },
        },
      ];
    },
  };
}

const DIMS = { width: 100, height: 100, dpr: 1 };

describe('drawLayers command caching', () => {
  it('reuses the tree when deps are unchanged', () => {
    const calls = { n: 0 };
    const layers = [countingLayer('a', calls)];
    const cache: LayerCommandCache = new Map();
    drawLayers(layers, { v: 1 }, {}, undefined, undefined, DIMS, cache);
    drawLayers(layers, { v: 1 }, {}, undefined, undefined, DIMS, cache);
    expect(calls.n).toBe(1);
  });

  it('rebuilds when deps change', () => {
    const calls = { n: 0 };
    const layers = [countingLayer('a', calls)];
    const cache: LayerCommandCache = new Map();
    drawLayers(layers, { v: 1 }, {}, undefined, undefined, DIMS, cache);
    drawLayers(layers, { v: 2 }, {}, undefined, undefined, DIMS, cache);
    expect(calls.n).toBe(2);
  });

  it('rebuilds when a layer refills its dependency array', () => {
    const calls = { n: 0 };
    const entries = [1];
    const layers = [{ ...countingLayer('a', calls), deps: () => entries }];
    const cache: LayerCommandCache = new Map();
    drawLayers(layers, { v: 1 }, {}, undefined, undefined, DIMS, cache);
    entries[0] = 2;
    drawLayers(layers, { v: 2 }, {}, undefined, undefined, DIMS, cache);
    drawLayers(layers, { v: 2 }, {}, undefined, undefined, DIMS, cache);
    expect(calls.n).toBe(2);
  });

  it('rebuilds every call for a layer with no deps', () => {
    const calls = { n: 0 };
    const layer = { ...countingLayer('a', calls) };
    delete (layer as { deps?: unknown }).deps;
    const cache: LayerCommandCache = new Map();
    drawLayers([layer], { v: 1 }, {}, undefined, undefined, DIMS, cache);
    drawLayers([layer], { v: 1 }, {}, undefined, undefined, DIMS, cache);
    expect(calls.n).toBe(2);
  });

  it('rebuilds every call for a tiled layer with damage drawn with no tiles to keep it', () => {
    const calls = { n: 0 };
    const layer: RenderLayer<{ v: number }> = { ...countingLayer('a', calls), tiles: { damage: { since: () => [] } } };
    const cache: LayerCommandCache = new Map();
    drawLayers([layer], { v: 1 }, {}, undefined, undefined, DIMS, cache);
    drawLayers([layer], { v: 1 }, {}, undefined, undefined, DIMS, cache);
    expect(calls.n).toBe(2);
  });

  it('rebuilds every call when no cache is supplied', () => {
    const calls = { n: 0 };
    const layers = [countingLayer('a', calls)];
    drawLayers(layers, { v: 1 }, {}, undefined, undefined, DIMS);
    drawLayers(layers, { v: 1 }, {}, undefined, undefined, DIMS);
    expect(calls.n).toBe(2);
  });

  it('returns the same array identity on a cache hit', () => {
    const calls = { n: 0 };
    const layers = [countingLayer('a', calls)];
    const cache: LayerCommandCache = new Map();
    const first = drawLayers(layers, { v: 1 }, {}, undefined, undefined, DIMS, cache);
    const second = drawLayers(layers, { v: 1 }, {}, undefined, undefined, DIMS, cache);
    const firstChildren = (first[0] as { children: unknown[] }).children;
    const secondChildren = (second[0] as { children: unknown[] }).children;
    expect(secondChildren).toBe(firstChildren);
  });

  it('drops entries for layers that are no longer present', () => {
    const calls = { n: 0 };
    const cache: LayerCommandCache = new Map();
    drawLayers([countingLayer('a', calls)], { v: 1 }, {}, undefined, undefined, DIMS, cache);
    expect(cache.has('a')).toBe(true);
    drawLayers([countingLayer('b', calls)], { v: 1 }, {}, undefined, undefined, DIMS, cache);
    expect(cache.has('a')).toBe(false);
  });

  it('does not serve a hidden layer from cache to a visible one', () => {
    const calls = { n: 0 };
    const layers = [countingLayer('a', calls)];
    const cache: LayerCommandCache = new Map();
    drawLayers(layers, { v: 1 }, { a: false }, undefined, undefined, DIMS, cache);
    expect(calls.n).toBe(0);
    drawLayers(layers, { v: 1 }, { a: true }, undefined, undefined, DIMS, cache);
    expect(calls.n).toBe(1);
  });

  it('keeps a hidden layer entry in cache and reuses it once shown again', () => {
    const calls = { n: 0 };
    const layers = [countingLayer('a', calls)];
    const cache: LayerCommandCache = new Map();
    drawLayers(layers, { v: 1 }, { a: true }, undefined, undefined, DIMS, cache);
    expect(calls.n).toBe(1);
    drawLayers(layers, { v: 1 }, { a: false }, undefined, undefined, DIMS, cache);
    expect(calls.n).toBe(1);
    expect(cache.has('a')).toBe(true);
    drawLayers(layers, { v: 1 }, { a: true }, undefined, undefined, DIMS, cache);
    expect(calls.n).toBe(1);
  });
});

describe('a layer that throws', () => {
  const PATH_CMD: DrawCommand = {
    kind: 'path',
    path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 },
    fill: { paint: { kind: 'solid', color: '#fff' } },
  };
  const boom = (): DrawCommand[] => {
    throw new Error('layer is broken');
  };

  it('drops its own commands and lets the rest of the frame paint', () => {
    const bad: RenderLayer<unknown> = { id: 'bad', label: 'Bad', space: 'screen', draw: boom };
    const good: RenderLayer<unknown> = {
      id: 'good', label: 'Good', space: 'screen', draw: () => [PATH_CMD],
    };
    const onLayerError = vi.fn();
    const out = drawLayers(
      [bad, good], null, {}, undefined, undefined, { width: 10, height: 10, dpr: 1 },
      undefined, onLayerError,
    );
    expect(out).toEqual([PATH_CMD]);
    expect(onLayerError).toHaveBeenCalledTimes(1);
    expect(onLayerError.mock.calls[0][0].layerId).toBe('bad');
    expect((onLayerError.mock.calls[0][0].error as Error).message).toBe('layer is broken');
  });

  // Otherwise the last good tree is served back under deps that have since
  // moved on, which is a stale layer wearing a working one's face.
  it('drops its cache entry, so the next frame is a real re-attempt', () => {
    let broken = true;
    const layer: RenderLayer<{ v: number }> = {
      id: 'a',
      label: 'A',
      space: 'screen',
      deps: (d) => [d.v],
      draw: () => {
        if (broken) throw new Error('layer is broken');
        return [PATH_CMD];
      },
    };
    const cache: LayerCommandCache = new Map();
    const onLayerError = vi.fn();
    const dims = { width: 10, height: 10, dpr: 1 };

    drawLayers([layer], { v: 1 }, {}, undefined, undefined, dims, cache, onLayerError);
    expect(cache.has('a')).toBe(false);

    broken = false;
    const out = drawLayers([layer], { v: 1 }, {}, undefined, undefined, dims, cache, onLayerError);
    expect(out).toEqual([PATH_CMD]);
    expect(onLayerError).toHaveBeenCalledTimes(1);
  });
});

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };

describe('RenderLayer.effects', () => {
  const cmds: DrawCommand[] = [
    { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }, fill: { paint: { color: '#f00' } } },
  ];
  const fx = [{ program: { id: 'test:fx', effect: true as const } }];

  it('rides on the group a world-space layer is already wrapped in', () => {
    const layer: RenderLayer<undefined> = {
      id: 'w', label: 'w', draw: () => cmds, effects: fx,
    };
    const out = drawOneLayer(layer, undefined, VIEW, DIMS);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ kind: 'group', effects: fx });
  });

  it('wraps a screen-space layer that would otherwise pass straight through', () => {
    const layer: RenderLayer<undefined> = {
      id: 's', label: 's', space: 'screen', draw: () => cmds, effects: fx,
    };
    const out = drawOneLayer(layer, undefined, VIEW, DIMS);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ kind: 'group', effects: fx });
    // No view transform: a screen-space layer's commands are already placed.
    expect((out[0] as { transform?: unknown }).transform).toBeUndefined();
  });

  it('leaves a screen-space layer unwrapped when the list is empty', () => {
    const layer: RenderLayer<undefined> = {
      id: 's', label: 's', space: 'screen', draw: () => cmds, effects: [],
    };
    expect(drawOneLayer(layer, undefined, VIEW, DIMS)).toEqual(cmds);
  });

  it('reads a function with the view and size drawn, on every frame whatever `deps` say', () => {
    const effects = vi.fn((view: typeof VIEW, dims: { dpr: number }) => (view.scale.x * dims.dpr > 1 ? fx : []));
    const layer: RenderLayer<undefined> = { id: 's', label: 's', space: 'screen', draw: () => cmds, deps: () => [], effects };
    const cache: LayerCommandCache = new Map();
    const frame = (scale: number, dpr: number) =>
      drawLayers([layer], undefined, {}, undefined, { x: 0, y: 0, scale: { x: scale, y: scale } }, { ...DIMS, dpr }, cache);
    expect(frame(1, 1)).toEqual(cmds);
    expect(frame(1, 2)).toEqual([{ kind: 'group', effects: fx, children: cmds }]);
    expect(frame(3, 1)).toEqual([{ kind: 'group', effects: fx, children: cmds }]);
    expect(frame(1, 1)).toEqual(cmds);
  });

  it.each([undefined, {}])('draws without effects when the function throws, and reports the layer once (tiles: %j)', (tiles) => {
    const layer: RenderLayer<undefined> = { id: 'w', label: 'w', draw: () => cmds, tiles, effects: () => { throw new Error('no blur yet'); } };
    const onLayerError = vi.fn();
    const host = { layerFrame: vi.fn(() => []) };
    const out = drawOneLayer(layer, undefined, VIEW, DIMS, undefined, onLayerError, host);
    expect(out).toMatchObject([{ kind: 'group', children: cmds }]);
    expect('effects' in out[0]!).toBe(false);
    expect(host.layerFrame).not.toHaveBeenCalled();
    expect(onLayerError.mock.calls.map(([f]) => f.layerId)).toEqual(['w']);
  });

  it('sets no `effects` key at all on a world layer that declares none', () => {
    const layer: RenderLayer<undefined> = { id: 'w', label: 'w', draw: () => cmds };
    const out = drawOneLayer(layer, undefined, VIEW, DIMS)[0] as unknown as Record<string, unknown>;
    expect('effects' in out).toBe(false);
  });
});

describe('layer groups', () => {
  const fx = [{ program: { id: 'test:fx', effect: true as const } }];
  const cmd = (color: string): DrawCommand =>
    ({ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }, fill: { paint: { color } } });

  /** Screen-space so a layer's own commands pass through unwrapped and the
   *  only group in the output is the one under test. */
  const screenLayer = (id: string, cmds: DrawCommand[] = [cmd('#f00')]): RenderLayer<unknown> =>
    ({ id, label: id, space: 'screen', draw: () => cmds });

  const run = (
    layers: RenderLayer<unknown>[],
    groups: LayerGroup[],
    visibility: Record<string, boolean> = {},
  ): DrawCommand[] =>
    drawLayers(layers, null, visibility, undefined, VIEW, DIMS, undefined, undefined, groups);

  it('renders consecutive members as one group carrying the shared chain', () => {
    const a = cmd('#a'), b = cmd('#b'), c = cmd('#c');
    const out = run(
      [screenLayer('a', [a]), screenLayer('b', [b]), screenLayer('c', [c])],
      [{ id: 'world', layers: ['a', 'b', 'c'], effects: fx }],
    );
    expect(out).toEqual([{ kind: 'group', effects: fx, children: [a, b, c] }]);
  });

  it('leaves layers outside every group untouched', () => {
    const a = cmd('#a'), hud = cmd('#h');
    const out = run(
      [screenLayer('a', [a]), screenLayer('hud', [hud])],
      [{ id: 'world', layers: ['a'], effects: fx }],
    );
    expect(out).toEqual([{ kind: 'group', effects: fx, children: [a] }, hud]);
  });

  it('adds no wrapper for a group that composites plainly', () => {
    const a = cmd('#a'), b = cmd('#b');
    const out = run(
      [screenLayer('a', [a]), screenLayer('b', [b])],
      [{ id: 'world', layers: ['a', 'b'] }],
    );
    expect(out).toEqual([a, b]);
  });

  it('carries the group alpha and color matrix onto the wrapper', () => {
    const cm = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
    const out = run(
      [screenLayer('a')],
      [{ id: 'world', layers: ['a'], alpha: 0.5, colorMatrix: cm }],
    );
    expect(out[0]).toMatchObject({ kind: 'group', alpha: 0.5, colorMatrix: cm });
  });

  it('sets no transform: each member already carries its own view wrap', () => {
    const worldLayer: RenderLayer<unknown> = { id: 'a', label: 'a', draw: () => [cmd('#a')] };
    const out = run([worldLayer], [{ id: 'world', layers: ['a'], effects: fx }]);
    expect('transform' in (out[0] as unknown as Record<string, unknown>)).toBe(false);
    // The member's own view group is still there, one level down.
    expect((out[0] as { children: DrawCommand[] }).children[0]).toMatchObject({ kind: 'group' });
  });

  it('re-reads a thunked chain every frame, with the view and dims', () => {
    const effects = vi.fn(() => fx);
    const groups: LayerGroup[] = [{ id: 'world', layers: ['a'], effects }];
    run([screenLayer('a')], groups);
    run([screenLayer('a')], groups);
    expect(effects).toHaveBeenCalledTimes(2);
    expect(effects).toHaveBeenLastCalledWith(VIEW, DIMS);
  });

  it('keeps the run whole across a hidden member', () => {
    const a = cmd('#a'), c = cmd('#c');
    const out = run(
      [screenLayer('a', [a]), screenLayer('b'), screenLayer('c', [c])],
      [{ id: 'world', layers: ['a', 'c'], effects: fx }],
      { b: false },
    );
    expect(out).toEqual([{ kind: 'group', effects: fx, children: [a, c] }]);
  });

  it('keeps the run whole across a visible layer that draws nothing', () => {
    const a = cmd('#a'), c = cmd('#c');
    const out = run(
      [screenLayer('a', [a]), screenLayer('empty', []), screenLayer('c', [c])],
      [{ id: 'world', layers: ['a', 'c'], effects: fx }],
    );
    expect(out).toEqual([{ kind: 'group', effects: fx, children: [a, c] }]);
  });

  it('drops a named layer that is not in the stack, and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const a = cmd('#a');
    const out = run([screenLayer('a', [a])], [{ id: 'world', layers: ['a', 'ghost'], effects: fx }]);
    expect(out).toEqual([{ kind: 'group', effects: fx, children: [a] }]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('ghost');
    run([screenLayer('a', [a])], [{ id: 'world', layers: ['a', 'ghost'], effects: fx }]);
    expect(warn, 'a second frame warns no more').toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('claims every layer under a member naming a namespace, and does not warn', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const t = cmd('#t'), e = cmd('#e'), p = cmd('#p');
    const out = run(
      [screenLayer('scene:tiles', [t]), screenLayer('scene:entities', [e]), screenLayer('scene:player', [p])],
      [{ id: 'world', layers: ['scene'], effects: fx }],
    );
    expect(out).toEqual([{ kind: 'group', effects: fx, children: [t, e, p] }]);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('claims both a layer and the namespace it heads', () => {
    const s = cmd('#s'), t = cmd('#t');
    const out = run(
      [screenLayer('scene', [s]), screenLayer('scene:tiles', [t])],
      [{ id: 'world', layers: ['scene'], effects: fx }],
    );
    expect(out).toEqual([{ kind: 'group', effects: fx, children: [s, t] }]);
  });

  it('takes one group naming a layer both ways as redundant, not as a conflict', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const t = cmd('#t');
    const out = run(
      [screenLayer('scene:tiles', [t])],
      [{ id: 'world', layers: ['scene', 'scene:tiles'], effects: fx }],
    );
    expect(out).toEqual([{ kind: 'group', effects: fx, children: [t] }]);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('does not treat a shared prefix without the separator as a namespace', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const a = cmd('#a');
    const out = run([screenLayer('scenery', [a])], [{ id: 'world', layers: ['scene'], effects: fx }]);
    expect(out).toEqual([a]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('scene');
    warn.mockRestore();
  });

  it('brackets each run separately and warns when a group is not consecutive', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const a = cmd('#a'), hud = cmd('#h'), c = cmd('#c');
    const out = run(
      [screenLayer('a', [a]), screenLayer('hud', [hud]), screenLayer('c', [c])],
      [{ id: 'world', layers: ['a', 'c'], effects: fx }],
    );
    expect(out).toEqual([
      { kind: 'group', effects: fx, children: [a] },
      hud,
      { kind: 'group', effects: fx, children: [c] },
    ]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('world');
    warn.mockRestore();
  });

  it('keeps a layer in the first group that claims it, and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const a = cmd('#a');
    const out = run([screenLayer('a', [a])], [
      { id: 'world', layers: ['a'], effects: fx },
      { id: 'other', layers: ['a'], effects: [{ program: { id: 'test:other', effect: true } }] },
    ]);
    expect(out).toEqual([{ kind: 'group', effects: fx, children: [a] }]);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('nests a member layer\'s own effects inside the group\'s', () => {
    const own = [{ program: { id: 'test:own', effect: true as const } }];
    const layer: RenderLayer<unknown> = {
      id: 'a', label: 'a', space: 'screen', effects: own, draw: () => [cmd('#a')],
    };
    const out = run([layer], [{ id: 'world', layers: ['a'], effects: fx }]);
    expect(out[0]).toMatchObject({ kind: 'group', effects: fx });
    expect((out[0] as { children: DrawCommand[] }).children[0]).toMatchObject({ effects: own });
  });
});

describe('isLayerVisible', () => {
  it('reads no visibility from the record\'s prototype', () => {
    const layer: RenderLayer<unknown> = { id: 'constructor', label: 'C', defaultVisible: false, draw: () => [] };
    expect(isLayerVisible(layer, {})).toBe(false);
  });
});

describe('a group whose effects thunk throws', () => {
  it('reports it under the group id and paints the run without the effects', () => {
    const a: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }, fill: { paint: { color: '#a' } } };
    const hud: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 1, y: 0, width: 1, height: 1 }, fill: { paint: { color: '#h' } } };
    const onLayerError = vi.fn();
    const out = drawLayers(
      [{ id: 'a', label: 'A', space: 'screen', draw: () => [a] }, { id: 'hud', label: 'H', space: 'screen', draw: () => [hud] }],
      null, {}, undefined, VIEW, DIMS, undefined, onLayerError,
      [{ id: 'g', layers: ['a'], alpha: 0.5, effects: () => { throw new Error('no blur yet'); } }],
    );
    expect(out).toEqual([{ kind: 'group', isolate: true, alpha: 0.5, children: [a] }, hud]);
    expect(onLayerError).toHaveBeenCalledTimes(1);
    expect(onLayerError.mock.calls[0][0]).toMatchObject({ layerId: 'g', stage: 'effects', owner: 'group' });
  });
});

describe('a layer listed twice in the order', () => {
  it('paints once, at its first place, and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const a: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }, fill: { paint: { color: '#a' } } };
    const b: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 1, y: 0, width: 1, height: 1 }, fill: { paint: { color: '#b' } } };
    const layers: RenderLayer<unknown>[] = [
      { id: 'twice', label: 'T', space: 'screen', draw: () => [a] },
      { id: 'b', label: 'B', space: 'screen', draw: () => [b] },
    ];
    expect(paintedLayers(layers, {}, ['twice', 'b', 'twice']).map((l) => l.id)).toEqual(['twice', 'b']);
    const out = drawLayers(layers, null, {}, ['twice', 'b', 'twice'], undefined, DIMS);
    expect(out).toEqual([a, b]);
    expect(warn.mock.calls.some(([m]) => String(m).includes('"twice" more than once'))).toBe(true);
    warn.mockRestore();
  });
});

describe('warnLayersOnce', () => {
  it('keeps a bounded memory of what it has warned', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnLayersOnce('bounded: first');
    warnLayersOnce('bounded: first');
    expect(warn).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 1000; i++) warnLayersOnce(`bounded: ${i}`);
    warn.mockClear();
    warnLayersOnce('bounded: first');
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

it('warns when the explicit stack omits a group member', () => {
  const layer: RenderLayer<null> = { id: 'audit-art', label: 'Art', space: 'screen', draw: () => [] };
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    drawLayers([layer], null, {}, [], undefined, DIMS, undefined, undefined, [{ id: 'audit-order', layers: [layer.id] }]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('matches no layer'));
  } finally {
    warn.mockRestore();
  }
});

it('warns about standalone screen-space tiling without a host', () => {
  const layer: RenderLayer<null> = { id: 'standalone-art', label: 'Art', space: 'screen', draw: () => [] };
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    expect(drawOneLayer({ ...layer, tiles: {} }, null, VIEW, DIMS)).toEqual([]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('screen-space'));
  } finally {
    warn.mockRestore();
  }
});

it('ends a cached entry when drawing the same layer without dependencies', () => {
  const layer: RenderLayer<null> = { id: 'audit-art', label: 'Art', space: 'screen', draw: () => [] };
  const cache: LayerCommandCache = new Map();
  const cached = { ...layer, deps: () => ['static'] };
  drawLayers([cached], null, {}, undefined, VIEW, DIMS, cache);
  drawLayers([layer], null, {}, undefined, VIEW, DIMS, cache);
  expect(cache.has(layer.id)).toBe(false);
});

it('uses the first effects result when a tiled layer draws live', () => {
  const effects = [{ program: { id: 'first-effect', effect: true as const } }];
  const read = vi.fn().mockReturnValueOnce(effects).mockReturnValue([]);
  const layer: RenderLayer<null> = {
    id: 'tiled-effects-once', label: 'Tiled effects', tiles: {}, effects: read,
    draw: () => [{ kind: 'group', children: [] }],
  };
  const host = { layerFrame: vi.fn() };
  const commands = drawOneLayer(layer, null, VIEW, DIMS, undefined, undefined, host);
  expect(commands[0]).toMatchObject({ effects });
  expect(read).toHaveBeenCalledTimes(1);
  expect(host.layerFrame).not.toHaveBeenCalled();
});

it('resolves layer and group effects methods on their owners', () => {
  class Layer implements RenderLayer<null> {
    id = 'effects-owner';
    label = 'Effects owner';
    draw(): DrawCommand[] { return [{ kind: 'group', children: [] }]; }
    effects() { return [{ program: { id: this.id, effect: true as const } }]; }
  }
  class Group implements LayerGroup {
    id = 'group-effects-owner';
    layers = ['effects-owner'];
    effects() { return [{ program: { id: this.id, effect: true as const } }]; }
  }
  const layer = new Layer();
  const group = new Group();
  const commands = drawLayers([layer], null, {}, undefined, VIEW, DIMS, undefined, undefined, [group]);
  expect(commands[0]).toMatchObject({ effects: group.effects(), children: [{ effects: layer.effects() }] });
});

it('isolates group members that blend with their backdrop', () => {
  const layer: RenderLayer<null> = {
    id: 'eraser-member', label: 'Eraser', space: 'screen',
    draw: () => [{ kind: 'group', composite: 'destination-out', children: [] }],
  };
  const effects = [{ program: { id: 'missing-effect-for-erasers', effect: true as const } }];
  for (const composite of [undefined, 'source-over'] as const) {
    const group: LayerGroup = { id: 'erasers', layers: [layer.id], composite, effects };
    const commands = drawLayers([layer], null, {}, undefined, VIEW, DIMS, undefined, undefined, [group]);
    expect(commands[0]).toMatchObject({ isolate: true, children: [{ composite: 'destination-out' }] });
  }
});

it('composites a visibly empty mask, while hidden and failed masks leave no pass', () => {
  const mask: RenderLayer<null> = { id: 'empty-mask', label: 'Mask', draw: () => [] };
  const group: LayerGroup = { id: 'mask-pass', layers: [mask.id], composite: 'destination-in' };
  const report = vi.fn();
  const draw = (layer: RenderLayer<null>, visibility = {}) =>
    drawLayers([layer], null, visibility, undefined, VIEW, DIMS, undefined, report, [group]);
  expect(draw(mask)).toEqual([{ kind: 'group', composite: 'destination-in', children: [] }]);
  expect(draw(mask, { [mask.id]: false })).toEqual([]);
  const error = new Error('mask draw failed');
  expect(draw({ ...mask, draw: () => { throw error; } })).toEqual([]);
  expect(report).toHaveBeenCalledExactlyOnceWith({ layerId: mask.id, error, stage: 'draw', owner: 'layer' });
});

it('reports a throwing tile accessor and finishes the frame', () => {
  const error = new Error('tile options unavailable');
  const broken: RenderLayer<null> = {
    id: 'broken-tile-accessor', label: 'Broken', draw: () => [],
    get tiles(): never { throw error; },
  };
  const next = { id: 'next', label: 'Next', draw: vi.fn(() => []) };
  const report = vi.fn();
  const host = { layerFrame: vi.fn(), endFrame: vi.fn(), owesFrame: () => false, stats: vi.fn(), setBudget: vi.fn(), dispose: vi.fn() };
  drawLayers([broken, next], null, {}, undefined, VIEW, DIMS, undefined, report, undefined, undefined, false, host);
  expect(report).toHaveBeenCalledExactlyOnceWith({ layerId: broken.id, error, stage: 'draw', owner: 'layer' });
  expect(next.draw).toHaveBeenCalledOnce();
  expect(host.endFrame).toHaveBeenCalledOnce();
});

it('invalidates live commands when a tiled frame fails', () => {
  const cache: LayerCommandCache = new Map();
  const draw = vi.fn(() => []);
  const layer = { id: 'retry-tiled', label: 'Retry', draw, deps: () => [], tiles: {} };
  drawOneLayer(layer, null, VIEW, DIMS, cache);
  const host = { layerFrame: () => { throw new Error('tile failed'); } };
  drawOneLayer(layer, null, VIEW, DIMS, cache, vi.fn(), host);
  drawOneLayer(layer, null, VIEW, DIMS, cache);
  expect(draw).toHaveBeenCalledTimes(2);
});

it('resolves effects even when the live layer emits no commands', () => {
  const effects = vi.fn(() => []);
  drawOneLayer({ id: 'empty-effects', label: 'Empty', draw: () => [], effects }, null, VIEW, DIMS);
  expect(effects).toHaveBeenCalledExactlyOnceWith(VIEW, DIMS);
});

it('propagates a throwing error handler once on the tiled path', () => {
  const error = new Error('effect failed');
  const raised = new Error('handler threw');
  const report = vi.fn(() => { throw raised; });
  const layer = { id: 'bad-tiled-effect', label: 'Bad effect', draw: () => [], tiles: {}, effects: () => { throw error; } };
  expect(() => drawOneLayer(layer, null, VIEW, DIMS, undefined, report, { layerFrame: vi.fn() })).toThrow(raised);
  expect(report).toHaveBeenCalledExactlyOnceWith({ layerId: layer.id, error, stage: 'effects', owner: 'layer' });
});

it('records an empty ungrouped layer after the preceding group without splitting it', () => {
  const draw = (): DrawCommand[] => [{ kind: 'group', children: [] }];
  const a = { id: 'a', label: 'A', draw };
  const b = { id: 'b', label: 'B', draw: () => [] };
  const c = { id: 'c', label: 'C', draw };
  const spans: LayerDrawSpan[] = [];
  const commands = drawLayers([a, b, c], null, {}, undefined, VIEW, DIMS, undefined, undefined, [
    { id: 'combined', layers: ['a', 'c'], alpha: 0.5 },
  ], spans);
  expect(commands).toHaveLength(1);
  expect(spans).toMatchObject([
    { id: 'combined', start: 0, end: 1, members: [{ id: 'a' }, { id: 'c' }] },
    { id: 'b', start: 1, end: 1 },
  ]);
});

it('ignores empty span-only runs when counting split groups', () => {
  const draw = (): DrawCommand[] => [{ kind: 'group', children: [] }];
  const a = { id: 'a', label: 'A', draw: () => [] };
  const b = { id: 'b', label: 'B', draw };
  const c = { id: 'c', label: 'C', draw };
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    drawLayers([a, b, c], null, {}, undefined, VIEW, DIMS, undefined, undefined, [
      { id: 'span-only-pass', layers: ['a', 'c'], alpha: 0.5 },
    ], []);
    expect(warn).not.toHaveBeenCalled();
  } finally {
    warn.mockRestore();
  }
});

it('redraws live screen-space tile fallbacks after edits with the same dependency key', () => {
  const draw = vi.fn(() => []);
  const cache: LayerCommandCache = new Map();
  const layer = {
    id: 'screen-tile-damage', label: 'Fallback', space: 'screen' as const, draw, deps: () => [],
    tiles: { damage: { since: () => 'all' as const } },
  };
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    drawOneLayer(layer, null, VIEW, DIMS, cache);
    drawOneLayer(layer, null, VIEW, DIMS, cache);
    expect(draw).toHaveBeenCalledTimes(2);
  } finally {
    warn.mockRestore();
  }
});

it.each([false, true])('propagates a draw error handler once on the tiled path (live: %s)', (live) => {
  const error = new Error('draw failed');
  const raised = new Error('handler threw');
  const report = vi.fn(() => { throw raised; });
  const fail = () => { throw error; };
  const layer = { id: 'bad-tiled-draw', label: 'Bad draw', draw: fail, tiles: { live: () => live } };
  const host = { layerFrame: vi.fn(fail) };
  expect(() => drawOneLayer(layer, null, VIEW, DIMS, undefined, report, host)).toThrow(raised);
  expect(report).toHaveBeenCalledExactlyOnceWith({ layerId: layer.id, error, stage: 'draw', owner: 'layer' });
  expect(host.layerFrame).toHaveBeenCalledTimes(live ? 0 : 1);
});
