import { createScene, type InvocationCtx, type NodeId, type OngoingHandle, type RectPose } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import { plotRootOf, plotSpecs, type PlotSceneData, type PlotSpec } from '../plotScene';
import type { XyChartData } from '../xychart/types';
import { createPlotDragAction } from './dragAction';
import { plotHandles, plotHandleScratchOf, plotOrigin } from './handleLayer';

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
