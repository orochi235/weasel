import { defaultCommitAdapter, isSolidPaint, type NodeId, type Scene } from '@weasel-js/core';
import * as ops from '@weasel-js/core/ops';
import type { StoatData } from './drawBox';
import { labelData } from './label';
import { LANE_FULL, LANE_SLOTS } from './lane';
import type { StoatLayer } from './Stoat';

type StoatScene = Scene<StoatData, StoatLayer>;

/** Each added box's fill and stroke, in turn. */
const SLOT_PAINT = [
  { fill: '#dadaeb', stroke: '#756bb1' },
  { fill: '#fdd0a2', stroke: '#e6550d' },
  { fill: '#c7e9c0', stroke: '#31a354' },
  { fill: '#c6dbef', stroke: '#3182bd' },
];

/** The boxes Stoat opens with. */
const OPENING = new Set(['start', 'work', 'done', 'later']);

/** The boxes "Add box" made, in paint order: every box but the ones Stoat opens with, wherever it is now. */
export function addedBoxesOf(scene: StoatScene): NodeId[] {
  return scene.renderOrderNodes().flatMap((n) => (n.data?.role === 'box' && !OPENING.has(n.id) ? [n.id] : []));
}

/** The lane "Add box" adds to: the first in paint order. */
function laneOf(scene: StoatScene) {
  return scene.renderOrderNodes().find((n) => n.data?.role === 'lane');
}

/** Whether "Add box" can run, or why not: it needs a lane with a free slot. */
export function canAddBox(scene: StoatScene): true | string {
  const lane = laneOf(scene);
  if (!lane) return 'There is no lane to add to';
  return scene.childrenOf(lane.id).length < LANE_SLOTS || LANE_FULL;
}

/** Adds a box and its label to the lane, as one undo entry. The box is posed past the lane's right edge, in the lane's
 *  frame. Before the entry closes, the lane's layout moves it into the last slot and spaces the others to make room. */
export function addBox(scene: StoatScene): void {
  const lane = laneOf(scene);
  if (!lane) return;
  const made = addedBoxesOf(scene).length;
  const paint = SLOT_PAINT[made % SLOT_PAINT.length];
  scene.batch('Add box', () => {
    const id = scene.add({
      parent: lane.id, kind: 'mark', layer: 'boxes',
      pose: { x: lane.pose.width, y: 0, width: 120, height: 80 },
      data: { role: 'box', fill: { paint: { color: paint.fill } }, stroke: { paint: { color: paint.stroke }, width: 2 } },
    });
    scene.add({
      parent: id, kind: 'mark', layer: 'boxes', pickable: false,
      pose: { x: 0, y: 0, width: 120, height: 80 }, data: labelData(`Box ${made + 1}`),
    });
  });
}

/** Hands each box's fill to the next box in paint order, the last's to the first: one op per box, one entry. */
export function recolor(scene: StoatScene): void {
  const boxes = scene.renderOrderNodes().flatMap((n) => (n.data?.role === 'box' ? [{ id: n.id, data: n.data }] : []));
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

/** The box's stored data with its fill replaced by `color`, or undefined when it is gone, locked, or already has it. */
export function boxWithColor(scene: StoatScene, id: NodeId, color: string | undefined): StoatData | undefined {
  const data = scene.get(id)?.data;
  if (color === undefined || data?.role !== 'box' || scene.isLocked(id)) return undefined;
  if (isSolidPaint(data.fill.paint) && data.fill.paint.color === color) return undefined;
  return { ...data, fill: { paint: { color } } };
}
