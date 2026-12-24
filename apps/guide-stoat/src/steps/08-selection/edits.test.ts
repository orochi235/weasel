import { expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import { createSelection } from '@weasel-js/editing';
import type { StoatData } from './drawBox';
import { addBox, addedBoxesOf, deleteBox } from './edits';
import { groupSelection } from './groups';
import type { StoatLayer } from './Stoat';

function makeScene() {
  return createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
}
type StoatScene = ReturnType<typeof makeScene>;
const labels = (scene: StoatScene) =>
  scene.renderOrderNodes().flatMap((n) => (n.data.role === 'label' ? [n.data.text] : [])).sort();

it('deletes the newest box and refills its slot after grouping has moved an older one on top', () => {
  const scene = makeScene();
  addBox(scene);
  addBox(scene);
  const [first, second] = addedBoxesOf(scene);
  const secondAt = scene.get(second)!.pose;
  const selection = createSelection(scene, () => ({ mode: 'multiple' }));
  // Grouped with a box in front of the second, the first moves in front of it too.
  addBox(scene);
  selection.set([first, addedBoxesOf(scene)[2]]);
  groupSelection(scene, selection);
  deleteBox(scene);
  expect(labels(scene)).toEqual(['Box 1', 'Box 2']);
  expect(scene.renderOrderNodes().filter((n) => n.data.role === 'box').at(-1)!.id).toBe(first);

  deleteBox(scene);
  expect(labels(scene)).toEqual(['Box 1']);
  addBox(scene);
  expect(labels(scene)).toEqual(['Box 1', 'Box 2']);
  expect(scene.get(addedBoxesOf(scene)[1])!.pose).toEqual(secondAt);
});
