import { expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import type { StoatData } from './drawBox';
import { addBox, addedBoxesOf } from './edits';
import type { StoatLayer } from './Stoat';

const sceneOf = () => createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
const xOf = (scene: ReturnType<typeof sceneOf>) => addedBoxesOf(scene).map((id) => scene.get(id)!.pose.x);

it('puts a box added after a deletion in the slot the deletion freed', () => {
  const scene = sceneOf();
  addBox(scene);
  addBox(scene);
  scene.remove(addedBoxesOf(scene)[0]);
  addBox(scene);
  expect(xOf(scene).sort((a, b) => a - b)).toEqual([40, 180]);
});

it('leaves the row free of boxes something else added', () => {
  const scene = sceneOf();
  for (let i = 0; i < 4; i++) {
    scene.add({ kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 10, height: 10 }, data: { role: 'box', fill: { paint: { color: '#000' } }, stroke: { paint: { color: '#000' }, width: 1 } } });
  }
  expect(addedBoxesOf(scene)).toEqual([]);
  addBox(scene);
  expect(xOf(scene)).toEqual([40]);
});
