import {
  type AnyNode, type AnyScene, type NodeId, type Op, type RectPose,
} from '@weasel-js/core';
import {
  measureEndsOf, measureNode, measurePose, sameMeasure, samePoint, withMeasureEnd,
  type MeasureData, type MeasureEnd, type MeasureFrameAt, type MeasureFrames, type MeasurePoint,
} from './measurement';
import * as coreOps from '@weasel-js/core/ops';

/** The labels measurement edits land in history under. */
export const MEASURE_LABELS = {
  add: 'Measure',
  moveEnd: 'Move Measurement End',
  move: 'Move Measurement',
  delete: 'Delete Measurement',
  clear: 'Clear Measurements',
} as const;

/** What a measurement edit writes to: an existing measurement by id, or the layer a new one is added to. */
export type MeasureEditTarget = { readonly id: NodeId } | { readonly layer: string };

/** Whether an edit may write to `target` now: the measurement is still in the scene and not locked, by its own
 *  flag, a group holding it, or its layer; or the layer a new one goes on is not locked. Asked when a gesture
 *  commits, as well as when it starts, since a lock can land while it runs. */
export function measureEditAllowed(
  scene: Pick<AnyScene, 'get' | 'isLocked' | 'layers'>,
  target: MeasureEditTarget,
): boolean {
  if ('id' in target) return scene.get(target.id) !== undefined && !scene.isLocked(target.id);
  return scene.layers.find((l) => l.id === target.layer)?.locked !== true;
}

/** The op adding a measurement from `start` to `end` on `layer`, at the top,
 *  its ends landed in `frames`. */
export function addMeasureOp(
  scene: AnyScene,
  layer: string,
  start: MeasurePoint,
  end: MeasurePoint,
  frames?: MeasureFrames,
): { id: NodeId; op: Op } {
  const id = scene.mintId();
  return { id, op: coreOps.insertNode(measureNode(id, layer, start, end, frames), -1, MEASURE_LABELS.add) };
}

/** `node` as it reads after `next`: what an edit writes and its preview shows. None when `next` leaves its ends
 *  where they are. */
function changeOps(node: AnyNode, next: { data: MeasureData; pose: unknown }, label: string): Op[] {
  const was = measureEndsOf(node);
  if (was && sameMeasure(was, next.data.measure)) return [];
  return [
    coreOps.setPose({ id: node.id, from: node.pose, to: next.pose, label }),
    coreOps.setData({ id: node.id, from: node.data, to: next.data, label }),
  ];
}

/** `node` with its `which` end moved to `to`, landed in `frame`: the edit an end move allows, which its preview
 *  shows and its commit writes. Null when that puts the end on the other end, a measurement with no length. */
export function endMovedMeasure(
  node: AnyNode,
  which: MeasureEnd,
  to: MeasurePoint,
  frame?: NodeId | null,
): { data: MeasureData; pose: RectPose } | null {
  const next = withMeasureEnd(node, which, to, frame);
  return next && !samePoint(next.data.measure.start, next.data.measure.end) ? next : null;
}

/** The ops moving `node`'s `which` end to `to`, landed in `frame`; none when that puts it on the other end. */
export function moveEndOps(node: AnyNode, which: MeasureEnd, to: MeasurePoint, frame?: NodeId | null): Op[] {
  const next = endMovedMeasure(node, which, to, frame);
  return next ? changeOps(node, next, MEASURE_LABELS.moveEnd) : [];
}

/** `node` carried by `(dx, dy)`, both ends together, each landing where
 *  `frameAt` says. Without `frameAt` the ends keep the frames they had. */
export function translatedMeasure(
  node: AnyNode,
  dx: number,
  dy: number,
  frameAt?: MeasureFrameAt,
): { data: MeasureData; pose: unknown } | null {
  const ends = measureEndsOf(node);
  if (!ends) return null;
  const start = { x: ends.start.x + dx, y: ends.start.y + dy };
  const end = { x: ends.end.x + dx, y: ends.end.y + dy };
  const frames = frameAt ? { start: frameAt(start), end: frameAt(end) } : ends.frames;
  const measure = { start, end, ...(frames ? { frames } : {}) };
  return { data: { ...(node.data as MeasureData), measure }, pose: measurePose(start, end) };
}

/** The ops carrying `node` by `(dx, dy)`, its ends landing where `frameAt` says. */
export function moveMeasureOps(node: AnyNode, dx: number, dy: number, frameAt?: MeasureFrameAt): Op[] {
  const next = translatedMeasure(node, dx, dy, frameAt);
  return next ? changeOps(node, next, MEASURE_LABELS.move) : [];
}

/** The ops deleting each of `ids`, as one edit labeled `label`. */
export function deleteMeasureOps(scene: AnyScene, ids: readonly NodeId[], label: string): Op[] {
  const ops: Op[] = [];
  for (const id of ids) {
    const node = scene.get(id);
    if (node) ops.push(coreOps.deleteNode(scene, node, label));
  }
  return ops;
}
