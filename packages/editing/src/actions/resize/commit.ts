import { rectToRect, type Affine } from '@weasel-js/geom';
import type { ResizeAnchor, NodeId } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import { defaultCommitAdapter, scenePoseFrame, type GeometryProjection } from '@weasel-js/core/engine';
import { commitRunOps, positiveBox, reduceBehaviorEnd } from '@weasel-js/core';
import type { PoseDescriptor } from '@weasel-js/core/engine';
import type { ResizeFrame, ResizeSession } from './session';
import { outermostFirst } from './held';
import * as coreOps from '@weasel-js/core/ops';

/** The op mapping a leaf's data-held geometry by the box→box affine its pose
 *  underwent, and the pose to commit beside it. Null when the projection
 *  leaves this node's data alone. */
function projectedGeometry(
  projection: GeometryProjection,
  g: PoseDescriptor<unknown>,
  node: { id: string; data: unknown },
  from: unknown,
  next: unknown,
  label: string,
): { dataOp: Op; pose: unknown } | null {
  const sb = g.getBounds(from);
  const db = g.getBounds(next);
  const m: Affine = rectToRect(
    sb.x, sb.y, sb.width, sb.height,
    db.x, db.y, db.width, db.height,
  );
  // The data absorbs the affine, mirror included, so the pose commits as a
  // normalized box: hit-testing assumes one. Without the seam the signed pose
  // is kept, the only carrier of the flip there.
  const pose = db.width < 0 || db.height < 0 ? g.remapBounds(next, db, positiveBox(db)) : next;
  const dataOp = coreOps.geometryData(projection, { id: node.id, data: node.data, pose: from }, m, pose, label);
  return dataOp ? { dataOp, pose } : null;
}

/** One transform op per held and written id, `from` the pose stored at press
 *  and `to` its preview, a written one's preceded by its data op when the
 *  geometry projection answers for the node. Where the projection normalized a
 *  frame, what is stored in it is posed against the pose the frame commits, so
 *  it draws where it previewed. A node no longer in the scene is skipped, as the
 *  move's commit skips it. A written id's op names the side the box holds, so
 *  the scene's quantize rule commits the pose its preview showed. */
export function resizeOps(
  leaves: Pick<ResizeSession, 'scene' | 'writeIds' | 'startPoses' | 'held' | 'geometryOf' | 'geometryProjection' | 'box'>,
  previews: ReadonlyMap<NodeId, unknown>,
  label: string,
): Op[] {
  const { scene, held, startPoses, geometryProjection } = leaves;
  const { poses, dataOps } = geometryProjection
    ? projectedPoses({ ...leaves, geometryProjection }, previews, label)
    : { poses: previews, dataOps: new Map<NodeId, Op>() };
  const ops: Op[] = [];
  const pose = (id: NodeId, from: unknown, anchor?: ResizeAnchor): void => {
    const to = poses.get(id);
    if (to === undefined || from === undefined || !scene.get(id)) return;
    const dataOp = dataOps.get(id);
    if (dataOp) ops.push(dataOp);
    ops.push(coreOps.setPose<unknown>({ id: id as string, from, to, label, ...(anchor ? { anchor } : {}) }));
  };
  for (const [id, h] of held) pose(id, h.from);
  for (const id of leaves.writeIds) pose(id, startPoses.get(id), leaves.box.anchor);
  return ops;
}

/** `previews` as the projection leaves them, and the data ops it answered with. */
function projectedPoses(
  leaves: Pick<ResizeSession, 'scene' | 'startPoses' | 'held' | 'geometryOf'> & { geometryProjection: GeometryProjection },
  previews: ReadonlyMap<NodeId, unknown>,
  label: string,
): { poses: ReadonlyMap<NodeId, unknown>; dataOps: Map<NodeId, Op> } {
  const { scene, startPoses, held } = leaves;
  const poses = new Map(previews);
  const dataOps = new Map<NodeId, Op>();
  const shown = scenePoseFrame(scene, previews);
  const frame = scenePoseFrame(scene, poses);
  const normalized = new Set<NodeId>();
  for (const id of outermostFirst(frame, [...previews.keys()])) {
    const node = scene.get(id);
    if (!node) continue;
    const above = frame.frame(id);
    const rebased = above !== null && normalized.has(above) ? frame.local(id, shown.world(id)) : null;
    if (rebased !== null) poses.set(id, rebased);
    const from = startPoses.get(id);
    if (held.has(id) || from === undefined) continue;
    const next = poses.get(id);
    const projected = projectedGeometry(
      leaves.geometryProjection, leaves.geometryOf(id), { id: id as string, data: node.data }, from, next, label,
    );
    if (!projected) continue;
    dataOps.set(id, projected.dataOp);
    if (projected.pose === next) continue;
    normalized.add(id);
    poses.set(id, projected.pose);
  }
  return { poses, dataOps };
}

/** What {@link commitResize} put in the document: nothing, the resized box,
 *  or the ops a constraint's `onEnd` answered in its place. */
export type ResizeCommit = 'none' | 'box' | 'constraint';

/** Commit the drag as one batch, so one undo entry. */
export function commitResize(session: ResizeSession, frame: ResizeFrame): ResizeCommit {
  const { lifecycle } = session;
  const target = {
    scene: session.scene,
    applyOps: session.applyOps,
    finish: session.finish,
    adapter: defaultCommitAdapter(session.scene, session.selectionMethods),
  };
  const r = reduceBehaviorEnd(session.constraints, session.gestureCtx);
  if (r === null) return 'none';
  if (r !== undefined) return commitRunOps(target, lifecycle, r) ? 'constraint' : 'none';

  if (frame.previews.size === 0) return 'none';
  const ops = resizeOps(session, frame.previews, lifecycle.label);
  if (ops.length === 0) return 'none';
  return commitRunOps(target, lifecycle, ops) ? 'box' : 'none';
}
