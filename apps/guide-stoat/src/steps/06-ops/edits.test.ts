import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { expect, it } from 'vitest';
import type { StoatData, StoatLayer } from '../05-tree/model';
import { PAN_LIMIT } from '../03-view/page';
import * as ops7 from '../07-history/edits';
import * as ops8 from '../08-selection/edits';
import * as ops6 from './edits';
import { addBox, canAddBox, canDeleteBox, canMoveGroup, canPose, canRecolor, deleteBox, moveGroup, recolor, turnGroup } from './edits';

const BORDER = { paint: { color: '#8a94a6' }, width: 1 };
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

it.each([
  ['Chapter 6', ops6],
  ['Chapter 7', ops7],
  ['Chapter 8', ops8],
])('%s stops moving the group while it is still inside the pan limit', (_, edits) => {
  const scene = stoatScene();
  let moves = 0;
  while (edits.canMoveGroup(scene, GROUP)) {
    edits.moveGroup(scene, GROUP);
    moves++;
  }
  // From y = 30, 100 tall, the bottom may reach PAN_LIMIT's 500: nine steps of 40.
  expect(moves).toBe(9);
  const { pose } = scene.get(GROUP)!;
  expect(pose.y + pose.height).toBeLessThanOrEqual(PAN_LIMIT.y + PAN_LIMIT.height);
  const before = scene.historyEntries().length;
  edits.moveGroup(scene, GROUP);
  expect(scene.historyEntries()).toHaveLength(before);
  expect(scene.get(GROUP)!.pose.y).toBe(pose.y);
  // Turn group has its own check, and still turns.
  expect(edits.canPose(scene, GROUP)).toBe(true);
});

it('counts a turned group by its turned corners', () => {
  const scene = stoatScene();
  scene.setPose(GROUP, { ...scene.get(GROUP)!.pose, rotation: Math.PI / 2 });
  let moves = 0;
  while (canMoveGroup(scene, GROUP)) {
    moveGroup(scene, GROUP);
    moves++;
  }
  // Turned a quarter, the 320-wide group stands 320 tall about its center at y = 80: its bottom starts at 240.
  expect(moves).toBe(6);
});
