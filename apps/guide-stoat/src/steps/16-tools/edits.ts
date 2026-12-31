import { asNodeId, defaultCommitAdapter, type Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import * as ops from '@weasel-js/core/ops';
import { paintWithColor, isSolidPaint } from '@weasel-js/paint';
import type { StoatData, StoatLayer } from '../09-actions/model';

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

/** The id of the box "Add box" puts in slot `n`, so the row knows which slots are taken whatever else adds boxes. */
const slotId = (n: number): NodeId => asNodeId(`row-${n}`);

/** The lowest slot no added box is in, or undefined when the row is full. */
const freeSlot = (scene: StoatScene): number | undefined => (
  Array.from({ length: ROW_SLOTS }, (_, n) => n).find((n) => scene.get(slotId(n)) === undefined)
);

/** Whether "Add box" can run, or why not: the boxes layer has to take edits, and the row needs a free slot. */
export function canAddBox(scene: StoatScene): true | string {
  const layer = scene.layers.find(({ id }) => id === 'boxes');
  if (!layer) return 'There is no Boxes layer';
  if (layer.locked) return 'The Boxes layer is locked';
  return freeSlot(scene) !== undefined || 'The row is full';
}

/** Adds a box and its label in the lowest free slot, as one undo entry built from mutator calls. */
export function addBox(scene: StoatScene): void {
  if (canAddBox(scene) !== true) return;
  const slot = freeSlot(scene)!;
  const paint = SLOT_PAINT[slot];
  scene.batch('Add box', () => {
    const id = scene.add({
      id: slotId(slot), kind: 'mark', layer: 'boxes',
      pose: { x: ROW.x + slot * ROW.step, y: ROW.y, width: 120, height: 80 },
      data: { role: 'box', fill: { paint: { color: paint.fill } }, stroke: { paint: { color: paint.stroke }, width: 2 } },
    });
    scene.add({
      parent: id, kind: 'mark', layer: 'boxes', pickable: false,
      pose: { x: 0, y: 0, width: 120, height: 80 }, data: { role: 'label', text: `Box ${slot + 1}` },
    });
  });
}

const boxesOf = (scene: StoatScene) => (
  scene.renderOrderNodes().flatMap((n) => (n.data.role === 'box' ? [{ id: n.id, data: n.data }] : []))
);

/** Whether Recolor can run, or why not. A lock on a box, its group, or its layer refuses the whole command, since
 *  leaving that box out would hand its neighbors the wrong fills. */
export function canRecolor(scene: StoatScene): true | string {
  const boxes = boxesOf(scene);
  if (boxes.length < 2) return 'At least two boxes are needed';
  return !boxes.some(({ id }) => scene.isLocked(id)) || 'A box is locked';
}

/** Hands each box's fill to the next box in paint order, the last's to the first: one op per box, one entry. */
export function recolor(scene: StoatScene): void {
  if (canRecolor(scene) !== true) return;
  const boxes = boxesOf(scene);
  const changes = boxes.map((box, i) => {
    const before = boxes[(i + boxes.length - 1) % boxes.length];
    return ops.setData({ id: box.id, from: box.data, to: { ...box.data, fill: before.data.fill } });
  });
  scene.applyBatch(changes, 'Recolor', defaultCommitAdapter(scene));
}

/** The fills the color slider steps through, in hue order: blue, purple, red, orange, yellow, and green. */
export const BOX_COLORS = ['#9ecae1', '#bcbddc', '#fcbba1', '#fdd0a2', '#ffeda0', '#c7e9c0'];

/** Which of `BOX_COLORS` a box is filled with, or -1 for any other fill, such as the gradient Recolor can hand it. */
export function colorIndexOf(scene: StoatScene, id: NodeId): number {
  const data = scene.get(id)?.data;
  const paint = data?.role === 'box' ? data.fill.paint : undefined;
  return isSolidPaint(paint) ? BOX_COLORS.indexOf(paint.color) : -1;
}

/** The box's stored data with its fill's color replaced by `color`, its opacity kept, or undefined when it is gone,
 *  locked, or already has that color. */
export function boxWithColor(scene: StoatScene, id: NodeId, color: string | undefined): StoatData | undefined {
  const data = scene.get(id)?.data;
  if (color === undefined || data?.role !== 'box' || scene.isLocked(id)) return undefined;
  if (isSolidPaint(data.fill.paint) && data.fill.paint.color === color) return undefined;
  // A color control changes the color and leaves the opacity alone.
  return { ...data, fill: { ...data.fill, paint: paintWithColor(data.fill.paint, color) } };
}
