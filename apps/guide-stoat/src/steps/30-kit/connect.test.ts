import { expect, it } from 'vitest';
import {
  asNodeId, createBareSnapSession, createScene, type InvocationCtx, type NodeId, type RectPose,
} from '@weasel-js/core';
import { actionItems } from '@weasel-js/routing';
import { connectAction, grabHandleAction } from './connect';
import type { StoatData, StoatLayer } from '../27-clipboard/model';

const [FROM, TO, OVER] = ['from', 'to', 'over'].map(asNodeId);
const BOX: StoatData = { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } };

it.each<[string, StoatData]>([
  ['a link', { role: 'link', stroke: { paint: { color: '#000' }, width: 1 } }],
  ['a picture', { image: { src: 'data:,' } } as unknown as StoatData],
])('links to the box whose center is under %s', (_what, data) => {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  const add = (id: NodeId, x: number, of: StoatData) => (
    scene.add({ id, kind: 'mark', layer: 'boxes', pose: { x, y: 0, width: 100, height: 100 }, data: of })
  );
  add(FROM, 0, BOX);
  add(TO, 300, BOX);
  add(OVER, 300, data);
  const at = { x: 350, y: 50 };
  const ctx = {
    deps: {
      scene, snap: { begin: createBareSnapSession },
      // What is drawn at the target's center, topmost first.
      nodeAtPoint: (_at: unknown, exclude: readonly NodeId[] = []) => [OVER, TO].find((id) => !exclude.includes(id)) ?? null,
    },
    world: at, modifiers: { shift: false, alt: false, ctrl: false, meta: false },
    drag: { start: { x: 50, y: 50 }, current: at, affordance: { payload: { from: FROM } } },
  } as unknown as InvocationCtx;
  if (connectAction.invoker?.timing !== 'ongoing') throw new Error('Expected an ongoing connect');
  connectAction.invoker.start(ctx).onEnd!(ctx, 'commit');
  expect(scene.renderOrderNodes().at(-1)).toMatchObject({ dependsOn: [FROM, TO], data: { role: 'link' } });
});

it('offers the connection handle\'s click action in no palette, menu, or bar', () => {
  expect(actionItems(grabHandleAction)).toEqual([]);
});
