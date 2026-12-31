import { createScene, type TransformPreviewNode, type TransformPreviewRemoval, type RectPose } from '@weasel-js/core';
import type { InvocationCtx, OngoingHandle, ProposedNode, NodeId } from '@weasel-js/routing';
import { defaultCommitAdapter } from '@weasel-js/core/engine';
import * as ops from '@weasel-js/core/ops';
import { expect, it } from 'vitest';
import { plotMarkKeyOf, plotSpecs, type PlotSceneData, type PlotSpec } from '../plotScene';
import { createPlotDragAction } from './dragAction';
import { plotHandles } from './handleLayer';
import { plotResizeFollower } from './resizeFollower';

const root = 'p' as NodeId;
const measure = (text: string) => ({ width: text.length * 7, height: 14 });

function setup() {
  const scene = createScene<PlotSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const specs = plotSpecs({
    kind: 'xychart', title: 'Sales', y: { min: 0, max: 10 }, series: [{ kind: 'bar', values: [4, 6] }],
  }, { id: root, box: { x: 0, y: 0, width: 400, height: 300 }, measure });
  for (const spec of specs) scene.add(spec as PlotSpec);
  const pose = { ...scene.get(root)!.pose, width: 600 };
  return { scene, pose, follower: plotResizeFollower(scene as never, measure) };
}

it.each([{}, undefined])('uses replacement data even when the plot trait is removed (%s)', (data) => {
  const { scene, follower, pose } = setup();
  const before = scene.get(root)!;
  const writes = [
    ops.setPose({ id: root, from: before.pose, to: pose }),
    ops.setData({ id: root, from: before.data, to: data }),
  ];
  expect.soft(follower.preview(new Map([[root, pose]]), new Map([[root, data]]))).toEqual([]);
  expect(follower.finish(writes, 'Resize')).toEqual(writes);
});

function previewOrder(scene: ReturnType<typeof setup>['scene'], preview: readonly (ProposedNode | TransformPreviewNode | TransformPreviewRemoval)[]) {
  const children: string[] = [...scene.childrenOf(root)];
  const keys = new Map(children.map((id) => [id, plotMarkKeyOf(scene.get(id as NodeId)) ?? id]));
  for (const node of preview) {
    if ('index' in node) {
      expect(scene.get(node.id as NodeId)).toBeUndefined();
      children.splice(node.index ?? children.length, 0, node.id);
      keys.set(node.id, plotMarkKeyOf({ id: node.id, data: node.data })!);
    } else if (Object.keys(node.data as object).length === 1) {
      keys.delete(node.id);
    }
  }
  return children.flatMap((id) => keys.has(id) ? [keys.get(id)] : []);
}

it.each([
  ['resize', 'interleaved annotation'],
  ['resize', 'reordered marks'],
  ['drag', 'interleaved annotation'],
  ['drag', 'reordered marks'],
])('previews the committed %s stack with %s', (action, change) => {
  const { scene, follower, pose } = setup();
  if (change === 'interleaved annotation') {
    const note = scene.add({ id: 'note' as NodeId, kind: 'group', layer: 'main', parent: root, pose, data: {} as PlotSceneData });
    scene.reorder(note, 2);
  } else {
    scene.reorder(scene.childrenOf(root)[2]!, 0);
  }
  let painted: ReturnType<typeof previewOrder>;
  if (action === 'resize') {
    painted = previewOrder(scene, follower.preview(new Map([[root, pose]]), new Map()));
    const writes = [ops.setPose({ id: root, from: scene.get(root)!.pose, to: pose })];
    scene.applyBatch(follower.finish(writes, 'Resize')!, 'Resize', defaultCommitAdapter(scene as never));
  } else {
    const handle = [...plotHandles(scene as never)][0]!;
    const ctx = (dy: number) => ({
      world: { x: handle.at.x, y: handle.at.y + dy },
      deps: { scene },
      drag: { start: handle.at, affordance: { payload: handle } },
    }) as unknown as InvocationCtx;
    const invoker = createPlotDragAction({ measure }).invoker as { start(ctx: InvocationCtx): OngoingHandle };
    const drag = invoker.start(ctx(0));
    drag.onMove!(ctx(-20));
    painted = previewOrder(scene, [
      ...Array.from(drag.previewIds!() ?? [], (id) => ({ id, pose: drag.previewPose!(id), data: drag.previewData!(id) })),
      ...(drag.previewAdds!() ?? []),
    ]);
    drag.onEnd!(ctx(-20), 'commit');
    expect(scene.historyEntries().at(-1)?.label).toBe('Edit value');
  }
  expect(painted).toEqual(scene.childrenOf(root).map((id) => plotMarkKeyOf(scene.get(id)) ?? id));
});

it.each(['in place', 'reordered'])('keeps a hidden, locked title %s through a resize, previewed and committed', (where) => {
  const { scene, follower, pose } = setup();
  const title = scene.childrenOf(root).find((id) => plotMarkKeyOf(scene.get(id)) === 'title')!;
  if (where === 'reordered') scene.reorder(title, scene.childrenOf(root).length - 1);
  scene.setHidden(title, true);
  scene.setLocked(title, true);
  for (const node of follower.preview(new Map([[root, pose]]), new Map())) {
    if ('index' in node && plotMarkKeyOf({ id: node.id, data: node.data }) === 'title') expect(node.hidden).toBe(true);
  }
  const writes = [ops.setPose({ id: root, from: scene.get(root)!.pose, to: pose })];
  scene.applyBatch(follower.finish(writes, 'Resize')!, 'Resize', defaultCommitAdapter(scene as never));
  expect(scene.get(root)!.pose.width).toBe(600);
  expect(scene.get('p/title' as NodeId)).toMatchObject({ hidden: true, locked: true });
  scene.undo();
  expect(scene.get(title)).toMatchObject({ hidden: true, locked: true });
  expect(scene.get(root)!.pose.width).toBe(400);
});
