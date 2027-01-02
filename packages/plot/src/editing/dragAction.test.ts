import { createScene, type InvocationCtx, type NodeId, type OngoingHandle, type RectPose } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import { plotHoldOf, plotMeasureOf, plotRootOf, plotSpecs, replacePlotData, type PlotRootTrait, type PlotSceneData, type PlotSpec } from '../plotScene';
import { plotShape } from '../plotShape';
import { PLOT_THEME } from '../theme';
import { xyValueDomain } from '../xychart/compile';
import { xySummary } from '../xychart/summary';
import type { GanttData } from '../gantt/types';
import type { TimelineData } from '../timeline/types';
import type { XyChartData } from '../xychart/types';
import { createPlotDragAction } from './dragAction';
import { plotHandles } from './handleLayer';
import { createPlotEditingContribution } from './createPlotEditingContribution';

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const DATA: XyChartData = {
  kind: 'xychart', x: { kind: 'band', categories: ['a', 'b'] }, y: { min: 0, max: 10 }, series: [{ kind: 'bar', values: [4, 6] }],
};

function setup(data: XyChartData = DATA) {
  const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  for (const spec of plotSpecs(data, { id: 'p', box: { x: 20, y: 30, width: 400, height: 300 }, measure })) scene.add(spec as PlotSpec);
  const handle = [...plotHandles(scene as never)].find((h) => h.markId === 'p/bar:0:1')!;
  // The y one unit of value spans, from the bar's own scale: 6 units tall.
  const unit = scene.get('p/bar:0:1' as NodeId)!.pose.height / 6;
  const ctx = (world: { x: number; y: number }) => ({
    world, deps: { scene }, drag: { start: { x: handle.at.x, y: handle.at.y + 2 }, affordance: { payload: handle } },
  }) as unknown as InvocationCtx;
  const start = (): OngoingHandle => {
    const action = createPlotDragAction({ measure });
    const invoker = action.invoker as { start(ctx: InvocationCtx): OngoingHandle };
    return invoker.start(ctx({ x: handle.at.x, y: handle.at.y + 2 }));
  };
  return { scene, handle, unit, ctx, start };
}

describe('plot.editValue', () => {
  it('previews the marks the moved value redraws, in their own frame, and writes nothing', () => {
    const { scene, handle, unit, ctx, start } = setup();
    const drag = start();
    expect(drag.previewIds?.()).toBeNull();
    drag.onMove!(ctx({ x: handle.at.x, y: handle.at.y + 2 - 2 * unit }));
    expect(drag.previewIds?.()).toContain('p/bar:0:1');
    const pose = drag.previewPose!('p/bar:0:1') as RectPose;
    expect(pose.height).toBeCloseTo(8 * unit);
    expect((drag.previewData!('p/bar:0:1')?.value as PlotSceneData & { plotMark: { datum: { value: number } } }).plotMark.datum.value).toBe(8);
    expect(plotRootOf(scene.get('p' as NodeId))!.data).toBe(DATA);
  });

  it('previews the root with the proposal on the held axis, so the summary follows the drag, and stores none of it', () => {
    const fitted: XyChartData = { ...DATA, y: { min: 0 } };
    const { scene, handle, unit, ctx, start } = setup(fitted);
    const held = xyValueDomain(fitted);
    const drag = start();
    const at = { x: handle.at.x, y: handle.at.y + 2 - 6 * unit };
    drag.onMove!(ctx(at));
    expect(drag.previewIds?.()).toContain('p');
    const shown = (drag.previewData!('p')?.value as { plot: PlotRootTrait }).plot;
    const proposed = shown.data as XyChartData;
    expect(proposed.series[0]!.values[1]).toBeGreaterThan(held[1]);
    expect(plotHoldOf(shown)?.domain).toEqual(held);
    expect(plotMeasureOf(shown)).toBe(measure);
    // The summary paints the proposal on the held axis, not the stored spec on a refitted one.
    const root = scene.get('p' as NodeId)!;
    const rung = plotShape().ladder!.rungs[0]!;
    const paint = (data: unknown) => rung.paint!({ ...root, data } as never, root.pose as never, { pixelScale: 1 } as never);
    const size = { width: 400, height: 300 };
    const children = (cmds: unknown[]) => (cmds[0] as { children: unknown }).children;
    expect(children(paint(drag.previewData!('p')?.value))).toEqual(xySummary(proposed, size, PLOT_THEME, measure, 2, { domain: held }));
    expect(children(paint(root.data))).toEqual(xySummary(fitted, size, PLOT_THEME, measure, 2));
    // Cancel shows nothing; a commit stores a trait with no hold.
    drag.onEnd!(ctx(at), 'cancel');
    expect(drag.previewIds?.()).toBeNull();
    const again = start();
    again.onMove!(ctx(at));
    again.onEnd!(ctx(at), 'commit');
    const stored = plotRootOf(scene.get('p' as NodeId))!;
    expect((stored.data as XyChartData).series[0]!.values[1]).toBe(proposed.series[0]!.values[1]);
    expect(plotHoldOf(stored)).toBeUndefined();
    expect(JSON.stringify(scene.toJSON())).not.toContain('domain');
  });

  it('commits with its preview shown on the scene, root and marks alike, reading the stored spec', () => {
    const fitted: XyChartData = { ...DATA, y: { min: 0 } };
    const { scene, handle, unit, ctx, start } = setup(fitted);
    const drag = start();
    const at = { x: handle.at.x, y: handle.at.y + 2 - 6 * unit };
    drag.onMove!(ctx(at));
    // What publishPreviews shows: every previewed id's data, the root's included.
    const hold = scene.overrides.hold();
    hold.show([...drag.previewIds!()!].map((id) => {
      const data = drag.previewData!(id)?.value as PlotSceneData;
      const pose = drag.previewPose!(id) as RectPose | null;
      return [id as NodeId, { data: () => data, ...(pose ? { pose } : {}) }] as const;
    }));
    const proposed = ((drag.previewData!('p')?.value as { plot: PlotRootTrait }).plot.data as XyChartData).series[0]!.values[1];
    drag.onEnd!(ctx(at), 'commit');
    hold.drop();
    const stored = plotRootOf(scene.get('p' as NodeId))!;
    expect((stored.data as XyChartData).series[0]!.values[1]).toBe(proposed);
    expect(plotHoldOf(stored)).toBeUndefined();
    scene.history.undo();
    expect(plotRootOf(scene.get('p' as NodeId))!.data).toBe(fitted);
  });

  it('commits the value under the pointer, the grab offset kept, as one undo entry', () => {
    const { scene, handle, unit, ctx, start } = setup();
    const drag = start();
    const at = { x: handle.at.x, y: handle.at.y + 2 - 3 * unit };
    drag.onMove!(ctx(at));
    drag.onEnd!(ctx(at), 'commit');
    expect((plotRootOf(scene.get('p' as NodeId))!.data as XyChartData).series[0]!.values).toEqual([4, 9]);
    expect(scene.historyEntries().at(-1)!.label).toBe('Edit value');
    scene.history.undo();
    expect(plotRootOf(scene.get('p' as NodeId))!.data).toBe(DATA);
  });

  it('commits nothing once the root holds a spec put there since the press, and stops previewing', () => {
    const { scene, handle, unit, ctx, start } = setup();
    const drag = start();
    const at = { x: handle.at.x, y: handle.at.y + 2 - 3 * unit };
    drag.onMove!(ctx(at));
    const fresh: XyChartData = { ...DATA, series: [{ kind: 'bar', values: [7, 6] }] };
    replacePlotData(scene, 'p', fresh, { measure });
    expect(drag.previewIds?.()).toBeNull();
    drag.onEnd!(ctx(at), 'commit');
    expect(plotRootOf(scene.get('p' as NodeId))!.data).toBe(fresh);
  });

  it('commits nothing on a cancel or a still click', () => {
    const { scene, handle, unit, ctx, start } = setup();
    const dragged = start();
    dragged.onMove!(ctx({ x: handle.at.x, y: handle.at.y - unit }));
    dragged.onEnd!(ctx({ x: handle.at.x, y: handle.at.y - unit }), 'cancel');
    start().onEnd!(ctx(handle.at), 'commit');
    expect(plotRootOf(scene.get('p' as NodeId))!.data).toBe(DATA);
  });

  it('commits nothing for a drag that ends on the value it started from', () => {
    const { scene, handle, unit, ctx, start } = setup();
    const drag = start();
    drag.onMove!(ctx({ x: handle.at.x, y: handle.at.y + 2 - 2 * unit }));
    const back = { x: handle.at.x, y: handle.at.y + 2 };
    drag.onMove!(ctx(back));
    drag.onEnd!(ctx(back), 'commit');
    expect(plotRootOf(scene.get('p' as NodeId))!.data).toBe(DATA);
    expect(scene.historyEntries().map((e) => e.label)).not.toContain('Edit value');
  });

  it('grabs a bar cut at the plot\'s edge by its handle there, and drags it back inside', () => {
    const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const cut: XyChartData = { ...DATA, series: [{ kind: 'bar', values: [4, 1e9] }] };
    for (const spec of plotSpecs(cut, { id: 'p', box: { x: 20, y: 30, width: 400, height: 300 }, measure })) scene.add(spec as PlotSpec);
    const bar = scene.get('p/bar:0:1' as NodeId)!.pose;
    const handle = [...plotHandles(scene as never)].find((h) => h.markId === 'p/bar:0:1')!;
    // The bar runs up to the plot's top, 10 units tall, and its handle sits on that cut end.
    expect(handle.at.y).toBeCloseTo(30 + bar.y);
    const unit = bar.height / 10;
    const ctx = (world: { x: number; y: number }) => ({
      world, deps: { scene }, drag: { start: handle.at, affordance: { payload: handle } },
    }) as unknown as InvocationCtx;
    const drag = (createPlotDragAction({ measure }).invoker as { start(ctx: InvocationCtx): OngoingHandle }).start(ctx(handle.at));
    const at = { x: handle.at.x, y: handle.at.y + 3 * unit };
    drag.onMove!(ctx(at));
    drag.onEnd!(ctx(at), 'commit');
    expect((plotRootOf(scene.get('p' as NodeId))!.data as XyChartData).series[0]!.values).toEqual([4, 7]);
  });

  it('reads the pointer through a frame\'s toPlot and places handles through its fromPlot', () => {
    const { scene } = setup();
    // A stand-in for a cast onto a plane: the plot drawn at twice its size, its corner at (1000, 500).
    const roots: string[] = [];
    const frame = {
      toPlot: (w: { x: number; y: number }, rootId: string) => { roots.push(rootId); return { x: (w.x - 1000) / 2, y: (w.y - 500) / 2 }; },
      fromPlot: (p: { x: number; y: number }) => ({ x: 1000 + p.x * 2, y: 500 + p.y * 2 }),
    };
    const bar = scene.get('p/bar:0:1' as NodeId)!.pose;
    const unit = bar.height / 6;
    const handle = [...plotHandles(scene as never, frame)].find((h) => h.markId === 'p/bar:0:1')!;
    expect(handle.at).toEqual({ x: 1000 + (bar.x + bar.width / 2) * 2, y: 500 + bar.y * 2 });
    const ctx = (world: { x: number; y: number }) => ({
      world, deps: { scene }, drag: { start: { x: handle.at.x, y: handle.at.y + 2 }, affordance: { payload: handle } },
    }) as unknown as InvocationCtx;
    const drag = (createPlotDragAction({ measure, ...frame }).invoker as { start(ctx: InvocationCtx): OngoingHandle })
      .start(ctx({ x: handle.at.x, y: handle.at.y + 2 }));
    // Two world units per plot unit, so three values up is six units of the plot's value step.
    const at = { x: handle.at.x, y: handle.at.y + 2 - 2 * 3 * unit };
    drag.onMove!(ctx(at));
    drag.onEnd!(ctx(at), 'commit');
    expect((plotRootOf(scene.get('p' as NodeId))!.data as XyChartData).series[0]!.values).toEqual([4, 9]);
    expect(new Set(roots)).toEqual(new Set(['p']));
  });

  it('places handles and reads drags through a rotated root\'s turn', () => {
    const { scene } = setup();
    // A quarter turn about the root's center (220, 180): the plot's up runs along world +x.
    scene.setPose('p' as NodeId, { x: 20, y: 30, width: 400, height: 300, rotation: Math.PI / 2 });
    const bar = scene.get('p/bar:0:1' as NodeId)!.pose;
    const unit = bar.height / 6;
    const handle = [...plotHandles(scene as never)].find((h) => h.markId === 'p/bar:0:1')!;
    const [px, py] = [20 + bar.x + bar.width / 2, 30 + bar.y];
    expect(handle.at.x).toBeCloseTo(220 - (py - 180));
    expect(handle.at.y).toBeCloseTo(180 + (px - 220));
    const ctx = (world: { x: number; y: number }) => ({
      world, deps: { scene }, drag: { start: handle.at, affordance: { payload: handle } },
    }) as unknown as InvocationCtx;
    const drag = (createPlotDragAction({ measure }).invoker as { start(ctx: InvocationCtx): OngoingHandle }).start(ctx(handle.at));
    const at = { x: handle.at.x + 3 * unit, y: handle.at.y };
    drag.onMove!(ctx(at));
    drag.onEnd!(ctx(at), 'commit');
    expect((plotRootOf(scene.get('p' as NodeId))!.data as XyChartData).series[0]!.values).toEqual([4, 9]);
  });

  it('hands a contribution\'s frame on to its handle layer', () => {
    const { scene } = setup();
    const fromPlot = (p: { x: number; y: number }) => ({ x: p.x + 700, y: p.y + 700 });
    const layer = createPlotEditingContribution({ scene: scene as never, fromPlot }).layers![0]! as unknown as {
      hitTest(x: number, y: number, state: unknown, view: unknown, dims: unknown): { initialScratch?: unknown } | null;
    };
    const plain = [...plotHandles(scene as never, { fromPlot: (p) => p })].find((h) => h.markId === 'p/bar:0:1')!;
    const hit = (p: { x: number; y: number }) => layer.hitTest(p.x, p.y, {}, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 2000, height: 2000, dpr: 1 });
    expect(hit(plain.at)).toBeNull();
    expect(hit(fromPlot(plain.at))?.initialScratch).toMatchObject({ markId: 'p/bar:0:1', at: fromPlot(plain.at) });
  });

  it('is bound to a drag on the handle layer\'s kind', () => {
    const { scene } = setup();
    const contribution = createPlotEditingContribution({ scene: scene as never });
    expect(contribution.bindings?.find((b) => b.spec.kind === 'drag')).toMatchObject({
      spec: { target: 'affordance:layer:plot-handles' }, actionId: 'plot.editValue',
    });
  });
});

describe('plot.editTextAt', () => {
  it('opens the chart text under a double-click on a handle', () => {
    const { scene } = setup();
    const contribution = createPlotEditingContribution({ scene: scene as never });
    const binding = contribution.bindings?.find((b) => b.spec.kind === 'doubleClick');
    expect(binding).toMatchObject({ spec: { target: 'affordance:layer:plot-handles' } });
    const action = contribution.actions!.find((a) => a.id === binding!.actionId)!;
    const opened: unknown[] = [];
    const textEdit = {
      textAt: (at: { x: number; y: number }) => (at.x === 5 ? { id: 'p/task:0:0:label', caret: 2 } : null),
      startEdit: (id: string, o: unknown) => opened.push([id, o]),
    };
    expect(action.enabled!({ textEdit } as never, { x: 6, y: 0 })).not.toBe(true);
    expect(action.enabled!({ textEdit } as never, { x: 5, y: 0 })).toBe(true);
    (action.invoker as { run(deps: unknown, params: unknown): void }).run({ textEdit }, { world: { x: 5, y: 0 } });
    expect(opened).toEqual([['p/task:0:0:label', { caret: 2 }]]);
  });
});

describe('a drag that changes which marks the plot draws', () => {
  it('previews the marks the proposed spec drops as drawing nothing', () => {
    const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    // Moving the only period of its section to the end empties that section, which drops its band, header and name.
    const history: TimelineData = {
      kind: 'timeline',
      sections: [{ name: 'Early', periods: [{ label: '2002', events: [] }] }, { name: 'Rise', periods: [{ label: '2004', events: [] }, { label: '2005', events: [] }] }],
    };
    for (const spec of plotSpecs(history, { id: 'p', box: { x: 0, y: 0, width: 600, height: 300 }, measure })) scene.add(spec as PlotSpec);
    const before = new Set<string>(scene.childrenOf('p' as NodeId));
    const handle = [...plotHandles(scene as never)].find((h) => h.markId === 'p/period:0:box')!;
    const slot = scene.get('p/period:2:box' as NodeId)!.pose;
    const ctx = (world: { x: number; y: number }) => ({
      world, deps: { scene }, drag: { start: handle.at, affordance: { payload: handle } },
    }) as unknown as InvocationCtx;
    const drag = (createPlotDragAction({ measure }).invoker as { start(ctx: InvocationCtx): OngoingHandle }).start(ctx(handle.at));
    const at = { x: slot.x + slot.width / 2 + 5, y: handle.at.y };
    drag.onMove!(ctx(at));
    const previewed = new Set(drag.previewIds!());
    const data = new Map([...before].map((id) => [id, drag.previewData!(id)?.value as PlotSceneData & { text?: string; path?: unknown; fill?: unknown }]));
    drag.onEnd!(ctx(at), 'commit');
    const after = new Set<string>(scene.childrenOf('p' as NodeId));
    const dropped = [...before].filter((id) => !after.has(id));
    expect(dropped.length).toBeGreaterThan(0);
    for (const id of dropped) {
      expect(previewed.has(id)).toBe(true);
      const d = data.get(id)!;
      expect(d).toMatchObject({ plotMark: expect.anything() });
      expect([d.text, d.path, d.fill]).toEqual([undefined, undefined, undefined]);
    }
  });
});

describe('a pasted chart', () => {
  it('previews its own marks mid-drag, whatever ids the paste gave them', () => {
    const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    // A paste mints a fresh id for every node it adds, the root's marks included.
    const [root, ...marks] = plotSpecs(DATA, { id: 'copy', box: { x: 20, y: 30, width: 400, height: 300 }, measure });
    scene.add(root as PlotSpec);
    const ids = new Map(marks.map((m, i) => [m.id as string, `n${i}`]));
    for (const m of marks) scene.add({ ...m, id: ids.get(m.id as string) as NodeId } as PlotSpec);
    const barId = ids.get('copy/bar:0:1')!;
    const bar = scene.get(barId as NodeId)!.pose;
    const unit = bar.height / 6;
    const handle = [...plotHandles(scene as never)].find((h) => h.markId === barId)!;
    const ctx = (world: { x: number; y: number }) => ({
      world, deps: { scene }, drag: { start: handle.at, affordance: { payload: handle } },
    }) as unknown as InvocationCtx;
    const drag = (createPlotDragAction({ measure }).invoker as { start(ctx: InvocationCtx): OngoingHandle }).start(ctx(handle.at));
    drag.onMove!(ctx({ x: handle.at.x, y: handle.at.y - 2 * unit }));
    const previewed = drag.previewIds!()!;
    expect(previewed).toContain(barId);
    expect((drag.previewPose!(barId) as RectPose).height).toBeCloseTo(8 * unit);
    // Every mark the copy has is drawn by the proposed spec, so none is shown as dropped.
    for (const id of ids.values()) expect(drag.previewData!(id)?.value).toMatchObject({ plotMark: expect.anything() });
    expect([...ids.values()].filter((id) => (drag.previewData!(id)?.value as { path?: unknown; text?: unknown }).path === undefined
      && (drag.previewData!(id)?.value as { text?: unknown }).text === undefined)).toEqual([]);
  });
});

describe('a drag on a chart whose axis fits its data', () => {
  it('previews a lone gantt task\'s bar following the pointer, on the axis it was pressed on', () => {
    const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const lone: GanttData = {
      kind: 'gantt', dateFormat: 'YYYY-MM-DD', sections: [{ tasks: [{ name: 'a', start: { kind: 'date', date: '2026-01-05' }, end: { kind: 'duration', amount: 4, unit: 'd' } }] }],
    };
    for (const spec of plotSpecs(lone, { id: 'g', box: { x: 0, y: 0, width: 600, height: 200 }, measure })) scene.add(spec as PlotSpec);
    const bar = scene.get('g/task:0:0' as NodeId)!.pose;
    const handle = [...plotHandles(scene as never)].find((h) => h.markId === 'g/task:0:0' && h.cursor === 'move')!;
    const ctx = (world: { x: number; y: number }) => ({
      world, deps: { scene }, drag: { start: handle.at, affordance: { payload: handle } },
    }) as unknown as InvocationCtx;
    const drag = (createPlotDragAction({ measure }).invoker as { start(ctx: InvocationCtx): OngoingHandle }).start(ctx(handle.at));
    // A day is a quarter of the bar: two days right moves its start half a bar along.
    drag.onMove!(ctx({ x: handle.at.x + bar.width / 2, y: handle.at.y }));
    expect((drag.previewPose!('g/task:0:0') as RectPose).x).toBeCloseTo(bar.x + bar.width / 2);
  });
});

it.each(['lock root', 'hide mark', 'resize pose', 'redraw resized', 'redraw theme'])('stops a value drag after %s', (change) => {
  const { scene, handle, unit, ctx, start } = setup();
  const drag = start();
  const at = ctx({ x: handle.at.x, y: handle.at.y - unit });
  drag.onMove!(at);
  const root = handle.rootId as NodeId;
  if (change === 'lock root') scene.setLocked(root, true);
  if (change === 'hide mark') scene.setHidden(handle.markId as NodeId, true);
  if (change.includes('resize')) scene.setPose(root, { ...scene.get(root)!.pose, height: 600 });
  if (change.startsWith('redraw')) replacePlotData(scene, root, DATA, {
    measure, theme: { ...plotRootOf(scene.get(root))!.theme, text: '#123456' },
  });
  expect(drag.previewIds?.()).toBeNull();
  drag.onEnd!(at, 'commit');
  expect(plotRootOf(scene.get(root))!.data).toBe(DATA);
});
