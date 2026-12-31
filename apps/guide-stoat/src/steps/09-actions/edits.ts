import { asNodeId, defaultCommitAdapter, type Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import * as ops from '@weasel-js/core/ops';
import { paintWithColor, isSolidPaint } from '@weasel-js/paint';
import type { StoatData, StoatLayer } from './model';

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

function addBoxTarget(scene: StoatScene): number | string {
  const layer = scene.layers.find((layer) => layer.id === 'boxes');
  if (!layer) return 'The boxes layer is gone';
  if (layer.locked) return 'The boxes layer is locked';
  return Array.from({ length: ROW_SLOTS }, (_, n) => n).find((n) => scene.get(slotId(n)) === undefined)
    ?? 'The row is full';
}

export function canAddBox(scene: StoatScene): true | string {
  const target = addBoxTarget(scene);
  return typeof target === 'number' ? true : target;
}

/** Adds a box and its label in the lowest free slot, as one undo entry built from mutator calls. */
export function addBox(scene: StoatScene): void {
  const slot = addBoxTarget(scene);
  if (typeof slot !== 'number') return;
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

function boxesToRecolor(scene: StoatScene) {
  const boxes = scene.renderOrderNodes().flatMap((n) => (n.data.role === 'box' ? [{ id: n.id, data: n.data }] : []));
  if (boxes.length < 2) return 'Recolor needs two boxes';
  if (boxes.some((box) => scene.isLocked(box.id))) return 'A box is locked';
  return boxes;
}

export function canRecolor(scene: StoatScene): true | string {
  const boxes = boxesToRecolor(scene);
  return typeof boxes === 'string' ? boxes : true;
}

/** Hands each box's fill to the next box in paint order, the last's to the first: one op per box, one entry. */
export function recolor(scene: StoatScene): void {
  const boxes = boxesToRecolor(scene);
  if (typeof boxes === 'string') return;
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
