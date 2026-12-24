import { asNodeId, defaultCommitAdapter, isSolidPaint, type NodeId, type Scene } from '@weasel-js/core';
import * as ops from '@weasel-js/core/ops';
import type { StoatData } from './drawBox';
import type { StoatLayer } from './Stoat';

type StoatScene = Scene<StoatData, StoatLayer>;

/** Where added boxes go: a row under the others, one slot per box. */
const ROW = { x: 40, y: 180, step: 140 };
/** How many boxes the row holds. */
export const ROW_SLOTS = 4;
/** Each slot's fill and stroke, in order. */
const SLOT_PAINT = [
  { fill: '#dadaeb', stroke: '#756bb1' },
  { fill: '#fdd0a2', stroke: '#e6550d' },
  { fill: '#c7e9c0', stroke: '#31a354' },
  { fill: '#c6dbef', stroke: '#3182bd' },
];

/** The id of the box "Add box" puts in each slot, so grouping, which changes paint order, never changes a box's slot. */
const SLOT_IDS = Array.from({ length: ROW_SLOTS }, (_, n) => asNodeId(`row-${n}`));

/** The boxes "Add box" made, in slot order, grouped or not. */
export function addedBoxesOf(scene: StoatScene): NodeId[] {
  return SLOT_IDS.filter((id) => scene.get(id) !== undefined);
}

/** Adds a box and its label in the lowest free slot, as one undo entry built from mutator calls. */
export function addBox(scene: StoatScene): void {
  const slot = SLOT_IDS.findIndex((id) => scene.get(id) === undefined);
  if (slot === -1) return;
  const paint = SLOT_PAINT[slot];
  scene.batch('Add box', () => {
    const id = scene.add({
      id: SLOT_IDS[slot], kind: 'mark', layer: 'boxes',
      pose: { x: ROW.x + slot * ROW.step, y: ROW.y, width: 120, height: 80 },
      data: { role: 'box', fill: { paint: { color: paint.fill } }, stroke: { paint: { color: paint.stroke }, width: 2 } },
    });
    scene.add({
      parent: id, kind: 'mark', layer: 'boxes', pickable: false,
      pose: { x: 0, y: 0, width: 120, height: 80 }, data: { role: 'label', text: `Box ${slot + 1}` },
    });
  });
}

/** Deletes the newest added box, its label with it, as one op in one undo entry. A box is added to the lowest free
 *  slot and deleted from the highest taken one, so that one is the newest. */
export function deleteBox(scene: StoatScene): void {
  const id = addedBoxesOf(scene).at(-1);
  const node = id === undefined ? undefined : scene.get(id);
  if (node === undefined) return;
  scene.applyBatch([ops.delete({ node })], 'Delete box', defaultCommitAdapter(scene));
}

/** Hands each box's fill to the next box in paint order, the last's to the first: one op per box, one entry. */
export function recolor(scene: StoatScene): void {
  const boxes = scene.renderOrderNodes().flatMap((n) => (n.data.role === 'box' ? [{ id: n.id, data: n.data }] : []));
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

/** Fills a box with one color. Calls carrying the same key fold into one undo entry until the history is sealed. */
export function setBoxColor(scene: StoatScene, id: NodeId, color: string): void {
  const data = scene.get(id)?.data;
  if (data?.role !== 'box') return;
  scene.batch('Color', () => scene.update(id, { data: { ...data, fill: { paint: { color } } } }), { coalesceKey: `color:${id}` });
}
