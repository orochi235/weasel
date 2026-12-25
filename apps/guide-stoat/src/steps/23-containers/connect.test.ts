import { expect, it } from 'vitest';
import { asNodeId, createScene, type InvocationCtx, type NodeId, type RectPose } from '@weasel-js/core';
import { connectAction } from './connect';
import { ID, STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';

const sceneOf = () => createScene<StoatData, StoatLayer, RectPose>(STOAT_SCENE);
type StoatScene = ReturnType<typeof sceneOf>;

/** A drag from Start's handle that ends where `under` is drawn, topmost first. */
function connectDrag(scene: StoatScene, under: () => readonly NodeId[]) {
  const at = { x: 280, y: 80 };
  const ctx = {
    world: at,
    drag: { start: { x: 180, y: 80 }, current: at, affordance: { payload: { from: ID.start } } },
    deps: {
      scene,
      nodeAtPoint: (_at: unknown, exclude: readonly NodeId[]) => under().find((id) => !exclude.includes(id)) ?? null,
    },
  } as unknown as InvocationCtx;
  const { invoker } = connectAction;
  if (invoker?.timing !== 'ongoing') throw new Error('Connect is a drag');
  const handle = invoker.start(ctx);
  return { handle, end: () => handle.onEnd?.(ctx, 'commit') };
}

/** The links the scene holds, as the boxes each joins. */
const links = (scene: StoatScene) => scene.renderOrderNodes().flatMap((node) => (
  node.data?.role === 'link' ? [[node.data.from, node.data.to]] : []
));

it('links the topmost box under the drop, through a link drawn over it', () => {
  const scene = sceneOf();
  connectDrag(scene, () => [ID.done]).end();
  const [link] = scene.renderOrderNodes().filter((node) => node.data?.role === 'link').map((node) => node.id);
  connectDrag(scene, () => [link, ID.work, ID.group]).end();
  expect(links(scene)).toEqual([[ID.start, ID.work], [ID.start, ID.done]]);
  connectDrag(scene, () => [link, ID.group, asNodeId('page-1')]).end();
  expect(links(scene)).toHaveLength(2);
});
