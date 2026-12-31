/** A chart whose values stand too close to tell apart: what its summary shows, what is kept beside it, and what it costs. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  asNodeId, buildSceneViewCommands, createLodState, createScene, defaultDrawOne, findNodeShape, pickWalk,
  scenePickSource, type LodState, type RectPose,
} from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/renderer';
import { boundsOfPath, type Path } from '@weasel-js/geom';
import { plotSpecs, replacePlotData, type PlotSceneData } from './plotScene';
import { PLOT_AGGREGATE_BELOW_PX, plotSummarizes, registerPlotShape } from './plotShape';
import type { PlotMeasure } from './measure';
import { binXySeries } from './xychart/bins';
import { compileXyChart } from './xychart/compile';
import { PLOT_THEME } from './theme';
import type { XyChartData } from './xychart/types';

const measure: PlotMeasure = (text, font) => ({ width: text.length * font.fontSize * 0.6, height: font.fontSize * 1.2 });
const N = 4000;
const SIZE = { width: 1000, height: 400 };
const wave = (i: number) => 50 + 40 * Math.sin(i / 200);

/** A line and a bar series of `N` values each, with one spike far over the rest. */
const chart = (over: Partial<XyChartData> = {}): XyChartData => ({
  kind: 'xychart', title: 'Load', x: { kind: 'range', min: 0, max: N },
  series: [
    { kind: 'bar', name: 'a', values: Array.from({ length: N }, (_, i) => wave(i)) },
    { kind: 'line', name: 'b', values: Array.from({ length: N }, (_, i) => (i === 1234 ? 300 : wave(i + 100))) },
  ],
  ...over,
} as XyChartData);

describe('plotSummarizes', () => {
  it('is true for a chart whose values stand under 2 device pixels apart shown whole, and false once they do not', () => {
    const root = (data: XyChartData, width = SIZE.width) =>
      plotSpecs(data, { box: { x: 0, y: 0, width, height: SIZE.height }, measure })[0] as never;
    expect(plotSummarizes(root(chart()), { measure })).toBe(true);
    expect(plotSummarizes(root(chart()), { measure, pixelRatio: 16 })).toBe(false);
    expect(plotSummarizes(root(chart({ series: [{ kind: 'bar', name: 'a', values: [1, 2, 3] }] } as never)), { measure })).toBe(false);
    expect(plotSummarizes(undefined)).toBe(false);
  });
});

let dispose = () => {};
beforeEach(() => { dispose = registerPlotShape({ measure }); });
afterEach(() => { dispose(); });

function sceneOf(data: XyChartData) {
  const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  for (const spec of plotSpecs(data, { box: { x: 100, y: 50, ...SIZE }, measure })) scene.add(spec as never);
  return scene;
}

interface Drawn { painted: string[]; commands: DrawCommand[]; summary: DrawCommand[] }

function draw(scene: ReturnType<typeof sceneOf>, scale: number, state?: LodState): Drawn {
  const painted: string[] = [];
  let summary: DrawCommand[] = [];
  const view = { x: 0, y: 0, scale: { x: scale, y: scale } };
  const commands = buildSceneViewCommands(scene, view, ((node: { id: string }, pose: RectPose, v: never, ctx: { rung?: string }) => {
    painted.push(node.id);
    const out = defaultDrawOne(node as never, pose, v, ctx as never);
    if (node.id === 'plot') summary = out;
    return out;
  }) as never, undefined, undefined, undefined, undefined, undefined, 1, view, state ? { state } : undefined);
  return { painted, commands, summary };
}

/** The boxes of every path in `cmds`, in the plot's coordinates. */
const boxesIn = (cmds: readonly DrawCommand[]) =>
  (cmds[0] as Extract<DrawCommand, { kind: 'group' }>).children.map((c) => boundsOfPath((c as { path: Path }).path));

describe('a plot’s aggregate rung', () => {
  /** How far apart neighboring values stand in the plot's units, as the layout places them. */
  const spacing = (data: XyChartData) => {
    const { slots } = compileXyChart(data, SIZE, PLOT_THEME, measure).layout;
    return Math.abs(slots[1]! - slots[0]!);
  };
  const seriesPainted = (d: Drawn) => d.painted.filter((id) => /plot\/(bar|line|point):/.test(id));

  it('shows below 2 device pixels a value, and every mark from there, on either orientation', () => {
    for (const orientation of ['vertical', 'horizontal'] as const) {
      const data = chart({ orientation });
      const scene = sceneOf(data);
      const at = (px: number) => draw(scene, px / spacing(data));
      expect(seriesPainted(at(PLOT_AGGREGATE_BELOW_PX * 0.9))).toEqual([]);
      expect(at(PLOT_AGGREGATE_BELOW_PX * 1.01).painted.length).toBeGreaterThan(2 * N);
    }
  });

  it('measures the spacing between the slots the marks stand in, inside the axes and across every band', () => {
    // 100 values over 250 bands in 1000 px: the bands, not the values, set how close the marks stand.
    const banded = chart({
      x: { kind: 'band', categories: Array.from({ length: 250 }, (_, i) => `c${i}`) },
      series: [{ kind: 'line', name: 'a', values: Array.from({ length: 100 }, (_, i) => wave(i)) }],
    } as Partial<XyChartData>);
    const gap = spacing(banded);
    expect(gap).toBeLessThan(SIZE.width / 250);
    const scene = sceneOf(banded);
    expect(seriesPainted(draw(scene, (PLOT_AGGREGATE_BELOW_PX * 0.9) / gap))).toEqual([]);
    expect(seriesPainted(draw(scene, (PLOT_AGGREGATE_BELOW_PX * 1.01) / gap)).length).toBeGreaterThan(100);
  });

  it('keeps the title and the axes', () => {
    const scene = sceneOf(chart());
    const { painted } = draw(scene, 1);
    const marks = scene.childrenOf(asNodeId('plot')).filter((id) => !/plot\/(bar|line|point):/.test(id));
    expect(painted.filter((id) => id !== 'plot')).toEqual(marks);
    expect(marks.length).toBeGreaterThan(10);
  });

  it('reaches every value its marks do, the spike included, and stands where they stand', () => {
    const { layout } = compileXyChart(chart(), SIZE, PLOT_THEME, measure);
    const boxes = boxesIn(draw(sceneOf(chart()), 1).summary);
    const top = Math.min(...boxes.map((b) => b.y));
    expect(top).toBeCloseTo(layout.value.position(300), 1);
    for (const b of boxes) {
      expect(b.x).toBeGreaterThanOrEqual(layout.plot.x - 2);
      expect(b.x + b.width).toBeLessThanOrEqual(layout.plot.x + layout.plot.width + 2);
      expect(b.y + b.height).toBeLessThanOrEqual(layout.plot.y + layout.plot.height + 0.01);
    }
  });

  it('leaves a chart of few values, and one whose marks each say something of their own, alone', () => {
    const few = sceneOf(chart({ series: [{ kind: 'bar', name: 'a', values: [1, 2, 3] }] as never }));
    expect(draw(few, 0.5).painted).toContain('plot/bar:0:1');
    const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    for (const spec of plotSpecs({ kind: 'pie', slices: [{ label: 'a', value: 1 }, { label: 'b', value: 2 }] } as never, { box: { x: 0, y: 0, ...SIZE }, measure })) scene.add(spec as never);
    expect(draw(scene, 0.001).painted.length).toBeGreaterThan(2);
  });

  it('draws a selected mark over the summary', () => {
    const scene = sceneOf(chart());
    const root = scene.get(asNodeId('plot'))!;
    const get = (id: string) => scene.get(asNodeId(id));
    const rung = registered(root).ladder!.rungs[0]!;
    const kept = rung.keeps!(root as never, root.children!, { get: get as never, selected: ['plot/point:1:1234', 'elsewhere'] });
    expect(kept).toContain('plot/point:1:1234');
    expect(kept).not.toContain('plot/point:1:1235');
  });

  it('keeps a child added between series marks, and reads the marks again only when a child changes', () => {
    const scene = sceneOf(chart());
    const children = scene.childrenOf(asNodeId('plot'));
    const at = children.indexOf(asNodeId('plot/bar:0:2000'));
    const note = scene.add({ kind: 'mark', layer: 'main', parent: asNodeId('plot'), index: at + 1, data: {} as PlotSceneData, pose: { x: 0, y: 0, width: 5, height: 5 } });
    // Count every read of a node through `get`.
    let reads = 0;
    const get = (id: string) => { reads++; return scene.get(asNodeId(id)); };
    const root = scene.get(asNodeId('plot'))!;
    const rung = registered(root).ladder!.rungs[0]!;
    const keep = () => rung.keeps!(root as never, scene.childrenOf(asNodeId('plot')), {
      get: get as never, selected: [], childrenVersion: scene.childrenVersion(asNodeId('plot')),
    });
    const first = keep();
    expect(first).toContain(note);
    expect(first.indexOf(note)).toBeGreaterThan(0);
    expect(reads).toBeGreaterThan(2 * N);
    reads = 0;
    expect(keep()).toBe(first);
    expect(reads).toBe(0);
    // A frame drawn takes the same answer, and draws the added child over the summary.
    expect(draw(scene, 1).painted).toContain(note);
    expect(keep()).toBe(first);
    // A write elsewhere in the scene leaves the plan standing.
    scene.add({ kind: 'mark', layer: 'main', data: {} as PlotSceneData, pose: { x: 0, y: 0, width: 5, height: 5 } });
    expect(keep()).toBe(first);
    expect(reads).toBe(0);
    // A child that loses its series trait with the list standing is noticed.
    scene.update(asNodeId('plot/bar:0:7'), { data: {} as PlotSceneData });
    expect(keep()).toContain('plot/bar:0:7');
  });

  it('draws a series mark that loses its trait over the summary, the frame after', () => {
    const scene = sceneOf(chart());
    const state = createLodState();
    expect(draw(scene, 1, state).painted).not.toContain('plot/bar:0:7');
    scene.update(asNodeId('plot/bar:0:7'), { data: {} as PlotSceneData });
    expect(draw(scene, 1, state).painted).toContain('plot/bar:0:7');
  });

  it('keeps a background and border a host gives the root under its summary, as at full zoom', () => {
    const scene = sceneOf(chart());
    const root = scene.get(asNodeId('plot'))!;
    const styled = { ...(root.data as object), background: { paint: { color: '#f4f4f4' } }, border: { paint: { color: '#333333' }, width: 2 } };
    scene.update(asNodeId('plot'), { data: styled as unknown as PlotSceneData });
    const rect = { kind: 'rect', x: 100, y: 50, ...SIZE };
    const far = draw(scene, 1).summary;
    expect(far[0]).toMatchObject({ kind: 'path', path: rect, fill: expect.anything(), stroke: expect.anything() });
    expect(far[1]).toMatchObject({ kind: 'group' });
    const near = draw(scene, 1000).summary;
    expect(near).toEqual([far[0]]);
  });

  it('writes nothing to the scene', () => {
    const scene = sceneOf(chart());
    const before = JSON.stringify(scene.toJSON());
    const state = createLodState();
    for (const s of [1, 10, 0.01, 1]) draw(scene, s, state);
    expect(JSON.stringify(scene.toJSON())).toBe(before);
  });

  it('is picked as the chart, and its hidden marks not at all', () => {
    const scene = sceneOf(chart());
    const state = createLodState();
    draw(scene, 1, state);
    const q = { hits: () => true, clipAdmits: () => true };
    expect(pickWalk(scenePickSource(scene as never, { lod: state }), q as never)).toEqual(['plot']);
  });
});

/** The painter the scene resolves for its plot root. */
function registered(root: object) {
  const found = findNodeShape(root as never);
  if (!found) throw new Error('no painter');
  return found;
}

describe('the summary’s cache', () => {
  it('bins again only when the power-of-two bin size moves, and keeps two sizes a view', () => {
    const data = chart();
    const position = vi.spyOn(Math, 'floor');
    const scene = sceneOf(data);
    const state = createLodState();
    const binned = (scale: number) => { position.mockClear(); draw(scene, scale, state); return position.mock.calls.length > N; };
    expect(binned(1)).toBe(true);
    expect(binned(1)).toBe(false);
    // 2 px is 2 units at 1 and 1.6 at 1.25: both round up to 2.
    expect(binned(1.25)).toBe(false);
    expect(binned(0.9)).toBe(true);
    expect(binned(1)).toBe(false);
    expect(binned(0.4)).toBe(true);
    expect(binned(0.9)).toBe(true);
    position.mockRestore();
  });

  it('is each view’s own, and starts over on new data', () => {
    const scene = sceneOf(chart());
    const [a, b] = [createLodState(), createLodState()];
    const first = draw(scene, 1, a).summary[0] as { children: unknown };
    expect((draw(scene, 1, a).summary[0] as { children: unknown }).children).toBe(first.children);
    expect((draw(scene, 1, b).summary[0] as { children: unknown }).children).not.toBe(first.children);
    replacePlotData(scene, 'plot', chart({ title: 'Other' }), { measure });
    expect((draw(scene, 1, a).summary[0] as { children: unknown }).children).not.toBe(first.children);
  });
});

describe('binXySeries', () => {
  it('counts every finite value once, and keeps each bin’s least, greatest and mean', () => {
    const bins = binXySeries([1, 5, NaN, 3, 10, Infinity, -2], [0.5, 1.5, 2, 2.5, 8.1, 8.2, 8.9], 4);
    expect([...bins.start]).toEqual([0, 8]);
    expect([...bins.count]).toEqual([3, 2]);
    expect([...bins.min]).toEqual([1, -2]);
    expect([...bins.max]).toEqual([5, 10]);
    expect(bins.mean[0]).toBeCloseTo(3, 12);
    expect(bins.mean[1]).toBeCloseTo(4, 12);
  });

  it('allocates storage only for occupied bins across a sparse category axis', () => {
    const bins = binXySeries([7, 3, 5], [11000.5, 1000.5, 11000.75], 1);
    expect([...bins.start]).toEqual([1000, 11000]);
    expect([...bins.count]).toEqual([1, 2]);
    expect([...bins.mean]).toEqual([3, 6]);
    for (const array of [bins.start, bins.min, bins.max, bins.mean, bins.count]) {
      expect(array.buffer.byteLength).toBe(array.byteLength);
    }
  });

  it('lets reach widen a bin, or make one of its own, without counting it toward the mean', () => {
    const bins = binXySeries([0, 10], [1, 5], 4, { values: [5, 5, -3, 7], slots: [3, 5, 9, 10] });
    expect([...bins.start]).toEqual([0, 4, 8]);
    expect([...bins.count]).toEqual([1, 1, 0]);
    expect([...bins.mean]).toEqual([0, 10, 2]);
    expect([...bins.min]).toEqual([0, 5, -3]);
    expect([...bins.max]).toEqual([5, 10, 7]);
    // Without reach, the samples bin as they always have.
    const plain = binXySeries([0, 10], [1, 5], 4);
    expect([...plain.mean]).toEqual([0, 10]);
    expect([...plain.max]).toEqual([0, 10]);
  });

  it('bins a chart laid out backward, and an empty one', () => {
    expect([...binXySeries([1, 2, 3], [9, 5, 1], 4).start]).toEqual([0, 4, 8]);
    expect(binXySeries([], [], 4).start).toHaveLength(0);
    expect(binXySeries([NaN], [1], 4).start).toHaveLength(0);
  });
});
