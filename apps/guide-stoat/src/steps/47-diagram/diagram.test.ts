import { expect, it } from 'vitest';
import type { RectPose, Scene } from '@weasel-js/core';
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
