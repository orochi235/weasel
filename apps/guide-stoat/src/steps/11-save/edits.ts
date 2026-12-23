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

/** The id of the box "Add box" puts in slot `n`, so the row knows which slots are taken whatever else adds boxes. */
const slotId = (n: number): NodeId => asNodeId(`row-${n}`);
const SLOT_IDS = new Set(Array.from({ length: ROW_SLOTS }, (_, n) => slotId(n)));

/** The boxes "Add box" made, in paint order, grouped or not. */
export function addedBoxesOf(scene: StoatScene): NodeId[] {
  return scene.renderOrderNodes().flatMap((n) => (n.data.role === 'box' && SLOT_IDS.has(n.id) ? [n.id] : []));
}

const nextSlot = (scene: StoatScene) =>
  Array.from({ length: ROW_SLOTS }, (_, n) => n).find((n) => scene.get(slotId(n)) === undefined);

export function canAddBox(scene: StoatScene): true | string {
  const layer = scene.layers.find(({ id }) => id === 'boxes');
  if (!layer) return 'There is no boxes layer';
  if (layer.locked) return 'The boxes layer is locked';
  return nextSlot(scene) !== undefined || 'The row is full';
}

/** Adds a box and its label in the lowest free slot, as one undo entry built from mutator calls. */
export function addBox(scene: StoatScene): void {
  if (canAddBox(scene) !== true) return;
  const slot = nextSlot(scene)!;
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

const recolorBoxes = (scene: StoatScene) =>
  scene.renderOrderNodes().flatMap((n) => (n.data.role === 'box' ? [{ id: n.id, data: n.data }] : []));

export function canRecolor(scene: StoatScene): true | string {
  const boxes = recolorBoxes(scene);
  if (boxes.length < 2) return 'At least two boxes are needed';
  return !boxes.some(({ id }) => scene.isLocked(id)) || 'A box is locked';
}

/** Hands each box's fill to the next box in paint order, the last's to the first: one op per box, one entry. */
export function recolor(scene: StoatScene): void {
  if (canRecolor(scene) !== true) return;
  const boxes = recolorBoxes(scene);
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

export function canSetBoxColor(scene: StoatScene, id: NodeId): true | string {
  if (scene.get(id)?.data.role !== 'box') return 'Start is gone';
  return !scene.isLocked(id) || 'Start is locked';
}

/** Fills a box with one color. Calls carrying the same key fold into one undo entry until the history is sealed. */
export function setBoxColor(scene: StoatScene, id: NodeId, color: string): void {
  const data = scene.get(id)?.data;
  if (data?.role !== 'box' || canSetBoxColor(scene, id) !== true) return;
  scene.batch('Color', () => scene.update(id, { data: { ...data, fill: { paint: { color } } } }), { coalesceKey: `color:${id}` });
}
