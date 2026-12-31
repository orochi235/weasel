import { asNodeId, defaultCommitAdapter, type Scene } from '@weasel-js/core';
import { isSolidPaint } from '@weasel-js/paint';
import type { NodeId } from '@weasel-js/routing';
import * as ops from '@weasel-js/core/ops';
import type { StoatData, StoatLayer } from '../09-actions/model';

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

/** Whether the boxes layer can accept another row box. */
export function canAddBox(scene: StoatScene): true | string {
  const layer = scene.layers.find((layer) => layer.id === 'boxes');
  if (!layer) return 'The boxes layer is gone';
  if (layer.locked) return 'The boxes layer is locked';
  return freeSlot(scene) !== undefined || 'The row is full';
}

function freeSlot(scene: StoatScene): number | undefined {
  return Array.from({ length: ROW_SLOTS }, (_, n) => n).find((n) => scene.get(slotId(n)) === undefined);
}

/** Adds a box and its label in the lowest free slot as one undo entry. */
export function addBox(scene: StoatScene): void {
  if (canAddBox(scene) !== true) return;
  const slot = freeSlot(scene);
  if (slot === undefined) return;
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

function recolorableBoxes(scene: StoatScene) {
  return scene.renderOrderNodes().flatMap((n) => (
    n.data.role === 'box' && !scene.isLocked(n.id) ? [{ id: n.id, data: n.data }] : []
  ));
}

/** Whether there are enough editable boxes to rotate their fills. */
export function canRecolor(scene: StoatScene): true | string {
  return recolorableBoxes(scene).length >= 2 || 'Recolor needs two unlocked boxes';
}

/** Rotates fills among unlocked boxes in paint order, as one history entry. */
export function recolor(scene: StoatScene): void {
  const boxes = recolorableBoxes(scene);
  if (boxes.length < 2) return;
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

/** Whether Start's color can change, or why not. */
export function boxColorAvailability(scene: StoatScene, id: NodeId): true | string {
  if (scene.get(id)?.data.role !== 'box') return 'Start is unavailable';
  return !scene.isLocked(id) || 'Start is locked';
}

/** The box's stored data with its fill replaced by `color`, or undefined when it cannot change or already has it. */
export function boxWithColor(scene: StoatScene, id: NodeId, color: string | undefined): StoatData | undefined {
  if (color === undefined || boxColorAvailability(scene, id) !== true) return undefined;
  const data = scene.get(id)?.data;
  if (data?.role !== 'box' || (isSolidPaint(data.fill.paint) && data.fill.paint.color === color)) return undefined;
  return { ...data, fill: { paint: { color } } };
}
