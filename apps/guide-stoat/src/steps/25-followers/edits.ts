import { asNodeId, defaultCommitAdapter, type Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import * as ops from '@weasel-js/core/ops';
import { paintWithColor, isSolidPaint } from '@weasel-js/paint';
import type { StoatData, StoatLayer } from './model';
import { LANE_FULL, LANE_SLOTS } from './lane';

type StoatScene = Scene<StoatData, StoatLayer>;

/** Each added box's fill and stroke, in turn. */
const SLOT_PAINT = [
  { fill: '#dadaeb', stroke: '#756bb1' },
  { fill: '#fdd0a2', stroke: '#e6550d' },
  { fill: '#c7e9c0', stroke: '#31a354' },
  { fill: '#c6dbef', stroke: '#3182bd' },
];

/** The id of the box "Add box" numbers `n`, so a number is taken while that box is in the scene, wherever it is now. */
const addedId = (n: number): NodeId => asNodeId(`added-${n}`);

/** The lowest number no box in the scene has, by its id or by its label, counting from 1. */
function freeNumber(scene: StoatScene): number {
  // A copy keeps its original's label under an id of its own, so a label reading `Box n` takes the number too.
  const labels = new Set<string>();
  for (const node of scene.nodes.values()) {
    const data = node.data as { role?: string; text?: string } | undefined;
    if (data?.role === 'label' && data.text !== undefined) labels.add(data.text);
  }
  let n = 1;
  while (scene.get(addedId(n)) !== undefined || labels.has(`Box ${n}`)) n++;
  return n;
}

/** The lane "Add box" adds to, the first shown in paint order, or why there is none. A lane on a hidden page or layer,
 *  or in a hidden group, is hidden with it. */
function laneOf(scene: StoatScene) {
  const lanes = scene.renderOrderNodes().filter((n) => n.data?.role === 'lane');
  const shown = lanes.find((n) => !scene.isHidden(n.id));
  return shown ?? (lanes.length > 0 ? 'The lane is hidden' : 'There is no lane to add to');
}

/** Whether "Add box" can run, or why not: it needs an unlocked lane in view with a free slot. */
export function canAddBox(scene: StoatScene): true | string {
  const lane = laneOf(scene);
  if (typeof lane === 'string') return lane;
  if (scene.isLocked(lane.id)) return 'The lane is locked';
  return scene.childrenOf(lane.id).length < LANE_SLOTS || LANE_FULL;
}

/** Adds a box and its label to the lane, as one undo entry, named and colored by its number. The box is posed past the lane's right edge, in the lane's
 *  frame. Before the entry closes, the lane's layout moves it into the last slot and spaces the others to make room. */
export function addBox(scene: StoatScene): void {
  const lane = laneOf(scene);
  if (typeof lane === 'string' || canAddBox(scene) !== true) return;
  const number = freeNumber(scene);
  const paint = SLOT_PAINT[(number - 1) % SLOT_PAINT.length];
  scene.batch('Add box', () => {
    const id = scene.add({
      id: addedId(number), parent: lane.id, kind: 'mark', layer: 'boxes',
      pose: { x: lane.pose.width, y: 0, width: 120, height: 80 },
      data: { role: 'box', fill: { paint: { color: paint.fill } }, stroke: { paint: { color: paint.stroke }, width: 2 } },
    });
    scene.add({
      parent: id, kind: 'mark', layer: 'boxes', pickable: false,
      pose: { x: 0, y: 0, width: 120, height: 80 }, data: { role: 'label', text: `Box ${number}` },
    });
  });
}

const boxesOf = (scene: StoatScene) => (
  scene.renderOrderNodes().flatMap((n) => (n.data?.role === 'box' ? [{ id: n.id, data: n.data }] : []))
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

/** Which of `BOX_COLORS` a box is filled with, at any opacity, or -1 for any other fill, such as the gradient Recolor
 *  can hand it. */
export function colorIndexOf(scene: StoatScene, id: NodeId): number {
  const data = scene.get(id)?.data;
  const paint = data?.role === 'box' ? data.fill.paint : undefined;
  return isSolidPaint(paint) ? BOX_COLORS.indexOf(paint.color) : -1;
}

/** Whether a box can be recolored, or why not. */
export function boxColorAvailability(scene: StoatScene, id: NodeId): true | string {
  if (scene.get(id)?.data?.role !== 'box') return 'The box is gone';
  return !scene.isLocked(id) || 'The box is locked';
}

/** The box's stored data with its fill's color replaced by `color`, its opacity kept, or undefined when it is gone,
 *  locked, or already has that color. */
export function boxWithColor(scene: StoatScene, id: NodeId, color: string | undefined): StoatData {
  const data = scene.get(id)?.data;
  if (color === undefined || data?.role !== 'box' || boxColorAvailability(scene, id) !== true) return undefined;
  if (isSolidPaint(data.fill.paint) && data.fill.paint.color === color) return undefined;
  // A color control changes the color and leaves the opacity alone.
  return { ...data, fill: { ...data.fill, paint: paintWithColor(data.fill.paint, color) } };
}
