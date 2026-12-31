import { expect, it } from 'vitest';
import { asNodeId, type RectPose, type Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Port } from '@weasel-js/diagram';
import { canConnectIn } from './diagram';
import { ID, createFirstScene } from './document';

type DiagramScene = Scene<unknown, string, RectPose>;

const port = (nodeId: string, id: string): Port => ({ id, nodeId, point: { x: 0, y: 0 }, normal: null });

function setup() {
  const scene = createFirstScene() as unknown as DiagramScene;
  return { scene, can: canConnectIn(scene) };
}

it('allows a loop on Start while Start is connected to Work', () => {
  const { can } = setup();
  expect(can(port(ID.start, 'n'), port(ID.start, 's'))).toBe(true);
});

it('refuses a second loop on a box that has one', () => {
  const { scene, can } = setup();
  const edge = scene.get(ID.startToWork)!;
  scene.batch('Loop', () => scene.add({
    id: scene.mintId(), kind: edge.kind, layer: edge.layer, parent: edge.parent, pose: edge.pose,
    data: edge.data, dependsOn: [ID.start, ID.start], derivePath: edge.derivePath,
  }));
  expect(can(port(ID.start, 'n'), port(ID.start, 's'))).toEqual({ refuse: 'These boxes are already connected' });
});

it('refuses Work to Start, the pair Start to Work already joins', () => {
  const { can } = setup();
  expect(can(port(ID.work, 'w'), port(ID.start, 'e'))).toEqual({ refuse: 'These boxes are already connected' });
});

it('does not refuse the connector whose end is being moved', () => {
  const { can } = setup();
  expect(can(port(ID.start, 'e'), port(ID.work, 'n'), { edge: ID.startToWork, end: 'to' })).toBe(true);
});

/** The connector from Start to Work moved under a group of its own, made under `parent`, with its two boxes. */
function grouped(parent: NodeId) {
  const { scene, can } = setup();
  const group = asNodeId('wrap');
  scene.batch('Group', () => {
    scene.add({ id: group, kind: 'group', layer: 'boxes', parent, pose: { x: 0, y: 0, width: 600, height: 300 }, data: {} });
    scene.move(ID.startToWork, group);
  });
  return { scene, can };
}

it.each([
  ['grouped on its page', ID.page1],
  ['in a group nested in another', ID.group],
])('refuses a second connector between two boxes whose connector is %s', (_, parent) => {
  const { scene, can } = grouped(parent as NodeId);
  expect(scene.get(ID.startToWork)!.parent).toBe('wrap');
  expect(can(port(ID.start, 's'), port(ID.work, 'n'))).toEqual({ refuse: 'These boxes are already connected' });
  // The grouped connector itself may still be reconnected.
  expect(can(port(ID.start, 's'), port(ID.work, 'n'), { edge: ID.startToWork, end: 'from' })).toBe(true);
});

it('refuses a second connector between boxes on two pages', () => {
  const { scene, can } = setup();
  const edge = scene.get(ID.startToWork)!;
  scene.batch('Across', () => scene.add({
    id: scene.mintId(), kind: edge.kind, layer: edge.layer, parent: null, pose: edge.pose,
    data: edge.data, dependsOn: [ID.start, ID.later], derivePath: edge.derivePath,
  }));
  expect(can(port(ID.later, 'w'), port(ID.start, 'e'))).toEqual({ refuse: 'These boxes are already connected' });
});
