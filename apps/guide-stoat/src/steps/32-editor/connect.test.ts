import { expect, it } from 'vitest';
import type { InvocationCtx, NodeId } from '@weasel-js/core';
import { connectAction } from './connect';
import { ID, createFirstScene } from './document';

type StoatScene = ReturnType<typeof createFirstScene>;

/** Drags Start's handle to a point where `under` is drawn, topmost first, and answers what the new link joins. */
function connectOver(scene: StoatScene, under: readonly NodeId[]) {
  const before = new Set(scene.nodes.keys());
  const at = { x: 280, y: 80 };
  const ctx = {
    world: at,
    drag: { start: { x: 180, y: 80 }, current: at, affordance: { payload: { from: ID.start } } },
    deps: { scene, nodeAtPoint: (_at: unknown, exclude: readonly NodeId[]) => under.find((id) => !exclude.includes(id)) ?? null },
  } as unknown as InvocationCtx;
  const { invoker } = connectAction;
  if (invoker?.timing !== 'ongoing') throw new Error('Connect is a drag');
  invoker.start(ctx).onEnd?.(ctx, 'commit');
  return [...scene.nodes.values()].filter((node) => !before.has(node.id)).map((node) => node.dependsOn);
}

it('links the topmost box under the drop, through a picture and a link over it', () => {
  const scene = createFirstScene();
  connectOver(scene, [ID.done]);
  const link = scene.renderOrderNodes().find((node) => node.data?.role === 'link')!.id;
  const picture = scene.add({
    kind: 'mark', layer: 'boxes', parent: ID.page1, pose: { x: 270, y: 70, width: 20, height: 20 },
    data: { image: { src: 'data:,' } } as never,
  });
  expect(connectOver(scene, [picture, link, ID.work, ID.group])).toEqual([[ID.start, ID.work]]);
  expect(connectOver(scene, [picture, link, ID.group])).toEqual([]);
});
