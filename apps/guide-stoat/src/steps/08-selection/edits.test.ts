import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { createSelection } from '@weasel-js/editing';
import { expect, it } from 'vitest';
import type { StoatData } from './drawBox';
import { addBox, canAddBox, canDeleteBox, canPose, canRecolor, deleteBox, moveGroup, recolor, turnGroup } from './edits';
import { groupSelection } from './groups';
import type { StoatLayer } from './Stoat';

const BORDER = { paint: { color: '#8a94a6' }, width: 1 };

function rowScene() {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  const boxes = () => scene.renderOrderNodes().flatMap((n) => (n.data.role === 'label' ? [n.data.text] : []));
  return { scene, boxes };
}

it('deletes the newest box and refills its slot, though grouping has painted an older one last', () => {
  const { scene, boxes } = rowScene();
  addBox(scene);
  addBox(scene);
  const group = scene.add({ kind: 'group', layer: 'boxes', pose: { x: 0, y: 0, width: 600, height: 300 }, data: { role: 'group', border: BORDER } });
  scene.move(asNodeId('row-0'), group);
  expect(boxes()).toEqual(['Box 2', 'Box 1']);
  deleteBox(scene);
  expect(boxes()).toEqual(['Box 1']);
  addBox(scene);
  expect(boxes().sort()).toEqual(['Box 1', 'Box 2']);
  expect(scene.get(asNodeId('row-1'))!.pose.x).toBe(180);
});

it('deletes the newest box and refills its slot after grouping has moved an older one on top', () => {
  const { scene, boxes } = rowScene();
  const [first, second, third] = [0, 1, 2].map((n) => asNodeId(`row-${n}`));
  addBox(scene);
  addBox(scene);
  const secondAt = scene.get(second)!.pose;
  const selection = createSelection(scene, () => ({ mode: 'multiple' }));
  // Grouped with a box in front of the second, the first moves in front of it too.
  addBox(scene);
  selection.set([first, third]);
  groupSelection(scene, selection);
  deleteBox(scene);
  expect(boxes().sort()).toEqual(['Box 1', 'Box 2']);
  expect(scene.renderOrderNodes().filter((n) => n.data.role === 'box').at(-1)!.id).toBe(first);

  deleteBox(scene);
  expect(boxes()).toEqual(['Box 1']);
  addBox(scene);
  expect(boxes().sort()).toEqual(['Box 1', 'Box 2']);
  expect(scene.get(second)!.pose).toEqual(secondAt);
});

const START = asNodeId('start');
const GROUP = asNodeId('group');

/** Start, an empty group, and one box "Add box" made. */
function stoatScene() {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  scene.add({
    id: START, kind: 'mark', layer: 'boxes', pose: { x: 40, y: 40, width: 120, height: 80 },
    data: { role: 'box', fill: { paint: { color: '#9ecae1' } }, stroke: { paint: { color: '#3182bd' }, width: 2 } },
  });
  scene.add({ id: GROUP, kind: 'group', layer: 'boxes', pose: { x: 210, y: 30, width: 320, height: 100 }, data: { role: 'group', border: BORDER } });
  addBox(scene);
  return scene;
}
type StoatScene = ReturnType<typeof stoatScene>;
const labelOf = (scene: StoatScene) => scene.renderOrderNodes().find((n) => n.data.role === 'label')!.id;

it.each<[string, (scene: StoatScene) => void, (scene: StoatScene) => boolean, (scene: StoatScene) => void]>([
  ['Add box, the boxes layer', (s) => s.setLayerLocked('boxes', true), canAddBox, addBox],
  ['Delete box, the label it would take', (s) => s.setLocked(labelOf(s), true), canDeleteBox, deleteBox],
  ['Recolor, one of the boxes', (s) => s.setLocked(START, true), canRecolor, recolor],
  ['Move group, the group', (s) => s.setLocked(GROUP, true), (s) => canPose(s, GROUP), (s) => moveGroup(s, GROUP)],
  ['Turn group, the group', (s) => s.setLocked(GROUP, true), (s) => canPose(s, GROUP), (s) => turnGroup(s, GROUP)],
])('refuses %s being locked', (_, lock, can, run) => {
  const scene = stoatScene();
  expect(can(scene)).toBe(true);
  lock(scene);
  expect(can(scene)).toBe(false);
  const before = scene.historyEntries().length;
  run(scene);
  expect(scene.historyEntries()).toHaveLength(before);
});
