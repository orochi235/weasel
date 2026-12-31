import { createScene, type RectPose } from '@weasel-js/core';
import type { InvocationCtx, NodeId, OngoingHandle } from '@weasel-js/routing';
import { describe, expect, it } from 'vitest';
import { plotRootOf, plotSpecs, type PlotSceneData, type PlotSpec } from '../plotScene';
import type { GanttData } from '../gantt/types';
import type { XyChartData } from '../xychart/types';
import { createPlotDragAction } from './dragAction';
import { createPlotHandleAffordance, createPlotHandleLayer, plotHandles, plotHandleScratchOf, plotOrigin } from './handleLayer';

/** A view at scale 1, for an affordance asked directly. */
const AT_ONE = { x: 0, y: 0, scale: { x: 1, y: 1 } };

const measure = (text: string) => ({ width: text.length * 7, height: 14 });
const DATA: XyChartData = {
  kind: 'xychart', x: { kind: 'band', categories: ['a', 'b'] }, y: { min: 0, max: 10 }, series: [{ kind: 'bar', values: [4, 6] }],
};

/** A plot at (20, 30) inside a container at (100, 100) whose content is scrolled 40 down. */
function scrolledPlot() {
  const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const c = scene.add({ kind: 'group', layer: 'main', data: {} as PlotSceneData, pose: { x: 100, y: 100, width: 600, height: 600 } });
  const [root, ...marks] = plotSpecs(DATA, { id: 'p', box: { x: 20, y: 30, width: 400, height: 300 }, measure });
  scene.add({ ...root, parent: c } as PlotSpec);
  for (const spec of marks) scene.add(spec as PlotSpec);
  scene.scroll.set(c, { x: 0, y: 40 });
  return scene;
}

describe('plotHandleScratchOf', () => {
  it('reads no scratch off a hit whose payload is null or not an object', () => {
    expect(plotHandleScratchOf({ payload: null })).toBeNull();
    expect(plotHandleScratchOf({ payload: 'p' })).toBeNull();
    expect(plotHandleScratchOf({})).toBeNull();
    expect(plotHandleScratchOf(null)).toBeNull();
  });

  it('reads a press\'s scratch', () => {
    const scratch = { rootId: 'p', markId: 'p/bar:0:1', at: { x: 1, y: 2 } };
    expect(plotHandleScratchOf({ payload: scratch })).toBe(scratch);
  });
});

describe('a plot in a scrolled container', () => {
  it('places its handles where its marks are shown, and reads a drag there', () => {
    const scene = scrolledPlot();
    expect(plotOrigin(scene as never, 'p')).toEqual({ x: 120, y: 90 });
    const bar = scene.get('p/bar:0:1' as NodeId)!.pose;
    const handle = [...plotHandles(scene as never)].find((h) => h.markId === 'p/bar:0:1')!;
    expect(handle.at).toEqual({ x: 120 + bar.x + bar.width / 2, y: 90 + bar.y });
    const unit = bar.height / 6;
    const ctx = (world: { x: number; y: number }) => ({
      world, deps: { scene }, drag: { start: handle.at, affordance: { payload: handle } },
    }) as unknown as InvocationCtx;
    const drag = (createPlotDragAction({ measure }).invoker as { start(ctx: InvocationCtx): OngoingHandle }).start(ctx(handle.at));
    const at = { x: handle.at.x, y: handle.at.y - 3 * unit };
    drag.onMove!(ctx(at));
    drag.onEnd!(ctx(at), 'commit');
    expect((plotRootOf(scene.get('p' as NodeId))!.data as XyChartData).series[0]!.values).toEqual([4, 9]);
  });
});

describe('a plot drawn as a summary', () => {
  it('has no handle to grab, its marks not being drawn', () => {
    const scene = scrolledPlot();
    const { at } = [...plotHandles(scene as never)][0]!;
    const { regionsAt } = createPlotHandleAffordance(scene as never);
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const held = (drawnAs: string | null) => regionsAt!({ drawnNow: () => () => drawnAs } as never, at.x, at.y, view).length;
    expect([held('full'), held(null)]).toEqual([1, 0]);
  });
});

describe('plotHandles', () => {
  it('gives a hidden or locked mark no handle, though its root shows', () => {
    const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    for (const spec of plotSpecs(DATA, { id: 'p', box: { x: 20, y: 30, width: 400, height: 300 }, measure })) scene.add(spec as PlotSpec);
    scene.setHidden('p/bar:0:1' as NodeId, true);
    scene.setLocked('p/bar:0:0' as NodeId, true);
    const marks = new Set([...plotHandles(scene as never)].map((h) => h.markId));
    expect(marks.has('p/bar:0:1')).toBe(false);
    expect(marks.has('p/bar:0:0')).toBe(false);
  });
});

describe('the handle layer\'s regions', () => {
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };

  function counted(values = [4, 6]) {
    const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const data: XyChartData = { ...DATA, x: { kind: 'band', categories: values.map((_, i) => `c${i}`) }, series: [{ kind: 'bar', values }] };
    for (const spec of plotSpecs(data, { id: 'p', box: { x: 20, y: 30, width: 400, height: 300 }, measure })) scene.add(spec as PlotSpec);
    let builds = 0;
    // Each world-pose build reads the scene's composition once.
    const watched = new Proxy(scene, { get: (t, k) => { if (k === 'composition') builds++; return Reflect.get(t, k, t); } });
    return { scene: watched, builds: () => builds };
  }

  it('reads the world poses once per pass, however many handles', () => {
    const few = counted([4, 6]);
    const many = counted([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...plotHandles(few.scene as never)]).toHaveLength(2);
    expect([...plotHandles(many.scene as never)]).toHaveLength(8);
    expect(many.builds()).toBe(few.builds());
  });

  it('hands a press only the regions under it', () => {
    const { scene } = counted();
    const affordance = createPlotHandleAffordance(scene as never);
    const handles = [...plotHandles(scene as never)];
    const handle = handles.find((h) => h.markId === 'p/bar:0:1')!;
    const at = affordance.regionsAt!({} as never, handle.at.x, handle.at.y + 2, view as never);
    expect(at.map((r) => r.id)).toEqual(['p/bar:0:1']);
    expect(affordance.regionsAt!({} as never, -500, -500, view as never)).toEqual([]);
    expect(affordance.regions({} as never, AT_ONE).length).toBe(handles.length);
  });
});

describe('a press on a short gantt bar', () => {
  it('takes the end handle from inside the bar, near its end, though the bar\'s middle is nearer', () => {
    const data: GanttData = { kind: 'gantt', sections: [{ tasks: [
      { name: 'long', start: { kind: 'date', date: '2024-01-01' }, end: { kind: 'duration', amount: 60, unit: 'd' } },
      { name: 'short', start: { kind: 'date', date: '2024-01-10' }, end: { kind: 'duration', amount: 1, unit: 'd' } },
    ] }] };
    const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    for (const spec of plotSpecs(data, { id: 'p', box: { x: 0, y: 0, width: 400, height: 300 }, measure })) scene.add(spec as PlotSpec);
    const end = [...plotHandles(scene as never)].find((h) => h.part === 'end' && h.markId.endsWith(':1'))!;
    const bar = [...plotHandles(scene as never)].find((h) => h.part === 'move' && h.markId === end.markId)!.box!;
    expect(bar.width).toBeLessThan(10);
    const layer = createPlotHandleLayer(scene as never) as unknown as {
      hitTest(x: number, y: number, state: unknown, view: unknown, dims: unknown): { initialScratch?: unknown } | null;
    };
    const press = { x: end.at.x - 1, y: end.at.y };
    const hit = layer.hitTest(press.x, press.y, {}, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 400, height: 300, dpr: 1 });
    expect(hit?.initialScratch).toMatchObject({ markId: end.markId, part: 'end' });
  });
});

describe('a press on a narrow gantt bar', () => {
  const data: GanttData = { kind: 'gantt', sections: [{ tasks: [
    { name: 'long', start: { kind: 'date', date: '2024-01-01' }, end: { kind: 'duration', amount: 60, unit: 'd' } },
    { name: 'two', start: { kind: 'date', date: '2024-01-10' }, end: { kind: 'duration', amount: 8, unit: 'h' } },
    { name: 'five', start: { kind: 'date', date: '2024-01-20' }, end: { kind: 'duration', amount: 21, unit: 'h' } },
    { name: 'forty', start: { kind: 'date', date: '2024-02-01' }, end: { kind: 'duration', amount: 7, unit: 'd' } },
  ] }] };
  const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  for (const spec of plotSpecs(data, { id: 'p', box: { x: 0, y: 0, width: 400, height: 300 }, measure })) scene.add(spec as PlotSpec);
  const handles = [...plotHandles(scene as never)];
  const bar = (k: number) => {
    const move = handles.find((h) => h.part === 'move' && h.markId.endsWith(`:${k}`))!;
    return { id: move.markId, box: move.box!, y: move.at.y };
  };
  const pressed = (x: number, y: number, scale = 1) =>
    createPlotHandleAffordance(scene as never).regionsAt!({} as never, x, y, { x: 0, y: 0, scale: { x: scale, y: scale } } as never).map((r) => r.id);

  it('hands each part to the press nearer its handle, on bars 2, 5, and 40 px wide', () => {
    for (const [k, wide] of [[1, 2], [2, 5], [3, 40]] as const) {
      const { id, box, y } = bar(k);
      expect(Math.abs(box.width - wide)).toBeLessThan(wide / 10 + 0.5);
      expect(pressed(box.x + box.width / 4, y)).toEqual([`${id}#move`]);
      expect(pressed(box.x + (box.width * 3) / 4, y)).toEqual([box.width > 12 ? `${id}#move` : `${id}#end`]);
      expect(pressed(box.x + box.width - Math.min(1, box.width / 8), y)).toEqual([`${id}#end`]);
    }
  });

  it('takes a move from just left of a bar too narrow to press inside', () => {
    const { id, box, y } = bar(1);
    expect(pressed(box.x - 2, y)).toEqual([`${id}#move`]);
    expect(pressed(box.x + box.width + 2, y)).toEqual([`${id}#end`]);
    const layer = createPlotHandleLayer(scene as never) as unknown as {
      hitTest(x: number, y: number, state: unknown, view: unknown, dims: unknown): { initialScratch?: unknown } | null;
    };
    const hit = layer.hitTest(box.x - 2, y, {}, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 400, height: 300, dpr: 1 });
    expect(hit?.initialScratch).toMatchObject({ markId: id, part: 'move' });
  });

  it('keeps both parts of a wide bar reachable once zoom narrows it', () => {
    const { id, box, y } = bar(3);
    // At a tenth, the 40 px bar is 4 px on screen and the end's reach 60 px of the plot.
    expect(pressed(box.x + box.width / 4, y, 0.1)).toEqual([`${id}#move`]);
    expect(pressed(box.x + (box.width * 3) / 4, y, 0.1)).toEqual([`${id}#end`]);
  });
});

describe('a press on a box handle of a turned plot', () => {
  const data: GanttData = { kind: 'gantt', sections: [{ tasks: [
    { name: 'long', start: { kind: 'date', date: '2024-01-01' }, end: { kind: 'duration', amount: 60, unit: 'd' } },
  ] }] };
  const sceneTurned = (rotation: number) => {
    const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const [root, ...marks] = plotSpecs(data, { id: 'p', box: { x: 0, y: 0, width: 400, height: 300 }, measure });
    scene.add({ ...root, pose: { ...root!.pose, rotation } } as PlotSpec);
    for (const spec of marks) scene.add(spec as PlotSpec);
    return scene;
  };
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } } as never;

  it('takes it inside the bar as drawn, and not in the corners of the world box around it', () => {
    const move = (h: { part?: string }) => h.part === 'move';
    const flat = [...plotHandles(sceneTurned(0) as never)].find(move)!;
    const scene = sceneTurned(Math.PI / 4);
    const turned = [...plotHandles(scene as never)].find(move)!;
    const id = `${turned.markId}#move`;
    const regionsAt = (x: number, y: number) => createPlotHandleAffordance(scene as never).regionsAt!({} as never, x, y, view).map((r) => r.id);
    // The bar's middle, carried through the root's turn about its center.
    const bx = flat.box!.x + flat.box!.width / 2 - 200;
    const by = flat.box!.y + flat.box!.height / 2 - 150;
    const c = Math.SQRT1_2;
    expect(regionsAt(200 + bx * c - by * c, 150 + bx * c + by * c)).toContain(id);
    expect(regionsAt(turned.box!.x + 1, turned.box!.y + 1)).not.toContain(id);
  });
});

it.each(['first child', 'pressed mark', 'mark layer'])('offers handles according to the view hiding the %s', (hidden) => {
  const scene = scrolledPlot();
  const handle = [...plotHandles(scene as never)][0]!;
  const { regions, regionsAt } = createPlotHandleAffordance(scene as never);
  const id = hidden === 'first child' ? scene.childrenOf('p' as NodeId)[0] : handle.markId;
  const state = {
    drawnNow: () => (node: string) => hidden !== 'mark layer' && node === id ? null : 'full',
    layerIsPainted: () => hidden !== 'mark layer',
  } as never;
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const visible = hidden === 'first child';
  expect(regionsAt!(state, handle.at.x, handle.at.y, view).some((r) => r.id === handle.markId)).toBe(visible);
  expect(regions(state, AT_ONE).some((r) => r.id === handle.markId)).toBe(visible);
});
