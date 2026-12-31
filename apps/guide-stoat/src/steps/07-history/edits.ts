import { defaultCommitAdapter, type Scene } from '@weasel-js/core';
import { isSolidPaint } from '@weasel-js/paint';
import type { NodeId } from '@weasel-js/routing';
import * as ops from '@weasel-js/core/ops';
import type { StoatData, StoatLayer } from '../05-tree/model';
import { MOVE_STEP, canMoveDown } from '../05-tree/reach';

type StoatScene = Scene<StoatData, StoatLayer>;

/** Where added boxes go: a row under the others, one slot per box. */
const ROW = { x: 40, y: 180, step: 140 };
/** How many boxes the row holds. */
const ROW_SLOTS = 4;
/** Each slot's fill and stroke, in order. */
const SLOT_PAINT = [
  { fill: '#dadaeb', stroke: '#756bb1' },
  { fill: '#fdd0a2', stroke: '#e6550d' },
  { fill: '#c7e9c0', stroke: '#31a354' },
  { fill: '#c6dbef', stroke: '#3182bd' },
];

/** The boxes "Add box" made, oldest first: every box among the roots but Start, the first. */
function addedBoxesOf(scene: StoatScene): NodeId[] {
  return scene.roots.filter((id) => scene.get(id)?.data.role === 'box').slice(1);
}

/** Whether the row has a free slot and the boxes layer takes a new box. */
export const canAddBox = (scene: StoatScene): boolean =>
  addedBoxesOf(scene).length < ROW_SLOTS && !scene.layers.some(({ id, locked }) => id === 'boxes' && locked);

/** Adds a box and its label in the next free slot, as one undo entry built from mutator calls. */
export function addBox(scene: StoatScene): void {
  if (!canAddBox(scene)) return;
  const slot = addedBoxesOf(scene).length;
  const paint = SLOT_PAINT[slot];
  scene.batch('Add box', () => {
    const id = scene.add({
      kind: 'mark', layer: 'boxes',
      pose: { x: ROW.x + slot * ROW.step, y: ROW.y, width: 120, height: 80 },
      data: { role: 'box', fill: { paint: { color: paint.fill } }, stroke: { paint: { color: paint.stroke }, width: 2 } },
    });
    scene.add({
      parent: id, kind: 'mark', layer: 'boxes', pickable: false,
      pose: { x: 0, y: 0, width: 120, height: 80 }, data: { role: 'label', text: `Box ${slot + 1}` },
    });
  });
}

/** Whether there is an added box to delete, with nothing locked in what deleting it takes: its label goes too. */
export function canDeleteBox(scene: StoatScene): boolean {
  const id = addedBoxesOf(scene).at(-1);
  return id !== undefined && !scene.removalClosure([id]).some((taken) => scene.isLocked(taken));
}

/** Deletes the newest added box, its label with it, as one op in one undo entry. */
export function deleteBox(scene: StoatScene): void {
  if (!canDeleteBox(scene)) return;
  const node = scene.get(addedBoxesOf(scene).at(-1)!)!;
  scene.applyBatch([ops.delete({ node })], 'Delete box', defaultCommitAdapter(scene));
}

/** Whether every box can take a new fill: a locked one stops the whole rotation. */
export const canRecolor = (scene: StoatScene): boolean =>
  !scene.renderOrderNodes().some((n) => n.data.role === 'box' && scene.isLocked(n.id));

/** Hands each box's fill to the next box in paint order, the last's to the first: one op per box, one entry. */
export function recolor(scene: StoatScene): void {
  if (!canRecolor(scene)) return;
  const boxes = scene.renderOrderNodes().flatMap((n) => (n.data.role === 'box' ? [{ id: n.id, data: n.data }] : []));
  const changes = boxes.map((box, i) => {
    const before = boxes[(i + boxes.length - 1) % boxes.length];
    return ops.setData({ id: box.id, from: box.data, to: { ...box.data, fill: before.data.fill } });
  });
  scene.applyBatch(changes, 'Recolor', defaultCommitAdapter(scene));
}

/** How far one press of "Turn group" turns it: 15 degrees. */
const TURN = Math.PI / 12;

/** Whether a group can be moved or turned: it is there, and not locked. */
export const canPose = (scene: StoatScene, id: NodeId): boolean => scene.get(id) !== undefined && !scene.isLocked(id);

/** Whether a group can be moved down: it can be posed, and the move keeps it where the view can pan. */
export const canMoveGroup = (scene: StoatScene, id: NodeId): boolean => canPose(scene, id) && canMoveDown(scene, id);

/** Moves a group down. One write to its pose moves everything in it. */
export function moveGroup(scene: StoatScene, id: NodeId): void {
  if (!canMoveGroup(scene, id)) return;
  const { pose } = scene.get(id)!;
  scene.batch('Move group', () => scene.setPose(id, { ...pose, y: pose.y + MOVE_STEP }));
}

/** Turns a group, and everything in it with it. */
export function turnGroup(scene: StoatScene, id: NodeId): void {
  if (!canPose(scene, id)) return;
  const { pose } = scene.get(id)!;
  scene.batch('Turn group', () => scene.setPose(id, { ...pose, rotation: (pose.rotation ?? 0) + TURN }));
}

// --8<-- [start:box-colors]
/** The fills the color slider steps through, in hue order: blue, purple, red, orange, yellow, and green. */
export const BOX_COLORS = ['#9ecae1', '#bcbddc', '#fcbba1', '#fdd0a2', '#ffeda0', '#c7e9c0'];

/** Which of `BOX_COLORS` a box is filled with, or -1 for any other fill, such as the gradient Recolor can hand it. */
export function colorIndexOf(scene: StoatScene, id: NodeId): number {
  const data = scene.get(id)?.data;
  const paint = data?.role === 'box' ? data.fill.paint : undefined;
  return isSolidPaint(paint) ? BOX_COLORS.indexOf(paint.color) : -1;
}

/** Whether a box can be filled: it is there, and not locked. */
export const canSetBoxColor = (scene: StoatScene, id: NodeId): boolean => scene.get(id) !== undefined && !scene.isLocked(id);

/** The box's stored data with its fill replaced by `color`, or undefined when there is no color or no box to take it. */
export function boxWithColor(scene: StoatScene, id: NodeId, color: string | undefined): StoatData | undefined {
  const data = scene.get(id)?.data;
  if (color === undefined || data?.role !== 'box' || !canSetBoxColor(scene, id)) return undefined;
  return { ...data, fill: { paint: { color } } };
}

/** Fills a box with one color, as one Color entry. Does nothing when the box can't take it. */
export function setBoxColor(scene: StoatScene, id: NodeId, color: string | undefined): void {
  const data = boxWithColor(scene, id, color);
  if (data) scene.batch('Color', () => scene.update(id, { data }));
}
// --8<-- [end:box-colors]
