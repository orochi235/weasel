import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { expect, it } from 'vitest';
import type { StoatData } from './drawBox';
import { addBox, deleteBox } from './edits';
import type { StoatLayer } from './Stoat';

function rowScene() {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  const boxes = () => scene.renderOrderNodes().flatMap((n) => (n.data.role === 'label' ? [n.data.text] : []));
  return { scene, boxes };
}

it('deletes the newest box and refills its slot, though grouping has painted an older one last', () => {
  const { scene, boxes } = rowScene();
  addBox(scene);
  addBox(scene);
  const group = scene.add({ kind: 'group', layer: 'boxes', pose: { x: 0, y: 0, width: 600, height: 300 }, data: { role: 'group' } });
  scene.move(asNodeId('row-0'), group);
  expect(boxes()).toEqual(['Box 2', 'Box 1']);
  deleteBox(scene);
  expect(boxes()).toEqual(['Box 1']);
  addBox(scene);
  expect(boxes().sort()).toEqual(['Box 1', 'Box 2']);
  expect(scene.get(asNodeId('row-1'))!.pose.x).toBe(180);
});
