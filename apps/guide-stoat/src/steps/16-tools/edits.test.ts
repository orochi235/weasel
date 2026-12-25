import { expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import type { StoatData, StoatLayer } from '../09-actions/model';
import { addBox } from './edits';

const sceneOf = () => createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
/** The boxes "Add box" made: it numbers their ids by slot. */
const added = (scene: ReturnType<typeof sceneOf>) => scene.renderOrderNodes().filter((n) => n.id.startsWith('row-'));
const xOf = (scene: ReturnType<typeof sceneOf>) => added(scene).map((n) => n.pose.x);

it('puts a box added after a deletion in the slot the deletion freed', () => {
  const scene = sceneOf();
  addBox(scene);
  addBox(scene);
  scene.remove(added(scene)[0]!.id);
  addBox(scene);
  expect(xOf(scene).sort((a, b) => a - b)).toEqual([40, 180]);
});

it('leaves the row free of boxes something else added', () => {
  const scene = sceneOf();
  for (let i = 0; i < 4; i++) {
    scene.add({ kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 10, height: 10 }, data: { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } });
  }
  expect(added(scene)).toEqual([]);
  addBox(scene);
  expect(xOf(scene)).toEqual([40]);
});
