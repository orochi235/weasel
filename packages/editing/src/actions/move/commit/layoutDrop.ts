import { followerOpsFor, frameAtOrAbove } from '@weasel-js/core';
import { asNodeId, composeWorldPose, composesFrames, sceneViewPoseAdapter, pageIdOf, translatePoseViaDescriptor } from '@weasel-js/core/engine';
import type { NodeId, Op } from '@weasel-js/core';
import { grabbedPoseAdapter } from '../delta';
import type { LayoutPass } from '../layout/types';
import type { MoveDelta, MoveSession } from '../session';
import { rebaseTransformOp } from './rebase';
import { opInWorld } from '../layout/view';
import { landOps } from './reparent';
import { stayingOps } from '../landing';
import * as coreOps from '@weasel-js/core/ops';

/** The ops of a drop a layout container accepted: reparents, then each
 *  container's `commitDrop` for the whole drop, then the source containers' reflow, then the
 *  followers whose page the reparents change (`followerMoves`). `null` when a
 *  pose would land in a singular frame, so the drop refuses whole. */
export function layoutDropOps(session: MoveSession, pass: LayoutPass, delta: MoveDelta): Op[] | null {
  const lp = pass;
  const pc = session.pc;
  const commitAdapter = sceneViewPoseAdapter(session.scene);
  const destId = lp.container.id;
  const draggedIds = new Set<string>(lp.drop.members.map((m) => m.id));
  // commitDrop answers in the strategy's space (`opInWorld` takes it to world).
  // Rebase each transform op to local: a dragged id lands under the
  // destination container; any other id keeps its current parent.
  // A node removed since the last move is skipped (`undefined`), as `planLandings` skips one.
  const rebaseOpToLocal = (op: Op): Op | null | undefined => {
    const id = (op.args as { id?: string } | undefined)?.id;
    if (id === undefined) return op;
    const node = session.scene.get(asNodeId(id));
    if (node === undefined) return undefined;
    const curParent = node?.parent ?? null;
    const toParent = draggedIds.has(id) ? destId : curParent;
    return rebaseTransformOp(opInWorld(lp.view, op), commitAdapter, pc, node?.pose, toParent);
  };
  // Cross-container drop: reparent each dragged node under the
  // destination container, then pose it in that container's frame.
  // Every reparent precedes every drop.
  const reparentOps: Op[] = [];
  const dropOps: Op[] = [];
  const dest = session.scene.get(asNodeId(destId));
  if (dest === undefined) return null;
  const page = pageIdOf(session.scene, asNodeId(destId));
  const destLayer = dest.layer;
  const landed = new Map<string, string | null>();
  for (const m of lp.drop.members) {
    const node = session.scene.get(asNodeId(m.id));
    if (node === undefined || node.parent === destId) continue;
    landed.set(m.id, page);
    reparentOps.push(...landOps(session, asNodeId(m.id), asNodeId(destId), undefined, destLayer));
  }
  // Where the drop takes each member in world, for what it carries.
  const droppedTo = new Map<string, unknown>();
  for (const op of lp.layout.commitDrop(lp.container, lp.children, lp.drop, lp.target)) {
    const id = (op.args as { id?: string } | undefined)?.id;
    if (op.name === 'transform' && id !== undefined && draggedIds.has(id)) droppedTo.set(id, (opInWorld(lp.view, op).args as { to: unknown }).to);
    const stored = rebaseOpToLocal(op);
    if (stored === null) return null;
    if (stored !== undefined) dropOps.push(stored);
  }
  const reflowOps: Op[] = [];
  const reflowed = (id: NodeId, to: unknown): void => {
    reflowOps.push(coreOps.setPose<unknown>({ id, from: session.scene.get(id)!.pose, to, label: 'Source reflow' }));
  };
  for (const [id, to] of lp.departed) {
    reflowed(id, to);
    if (composesFrames(pc) && frameAtOrAbove(commitAdapter, id) === id) continue;
    // Written where it stands, so that the rider pass does not take it along: a departure answers all that moves.
    for (const c of session.scene.childrenOf(id)) if (!lp.departed.has(c) && !draggedIds.has(c)) reflowed(c, session.scene.get(c)!.pose);
  }
  // A follower nested in a member goes where the drop carries the member: its place at the press, moved as the member is.
  const grabbed = grabbedPoseAdapter(session, commitAdapter);
  const pressWorld = (id: string) => composeWorldPose(grabbed, id, pc.compose);
  const carried = (id: NodeId, root: NodeId): unknown => {
    const to = droppedTo.get(root);
    if (to === undefined) return undefined;
    const from = session.descriptorOf(root).getBounds(pressWorld(root));
    const at = session.descriptorOf(root).getBounds(to);
    return translatePoseViaDescriptor(pressWorld(id), at.x - from.x, at.y - from.y, session.descriptorOf(id));
  };
  const followerOps = followerOpsFor(session.scene, landed, session.lifecycle.label, carried);
  return followerOps === null ? null : [...reparentOps, ...dropOps, ...reflowOps, ...followerOps, ...stayingOps(session, delta, followerOps)];
}
