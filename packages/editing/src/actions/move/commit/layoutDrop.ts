import { followerOpsFor } from '@weasel-js/core';
import { asNodeId, rebaseLocalPose, sceneViewPoseAdapter, pageIdOf } from '@weasel-js/core/engine';
import type { Op } from '@weasel-js/core';
import type { LayoutPass } from '../layout/types';
import type { MoveSession } from '../session';
import { rebaseTransformOp } from './rebase';
import { opInWorld } from '../layout/view';
import { landOps } from './reparent';
import * as coreOps from '@weasel-js/core/ops';

/** The ops of a drop a layout container accepted: reparents, then each
 *  placement's `commitDrop`, then the source containers' reflow, then the
 *  followers whose page the reparents change (`followerMoves`). `null` when a
 *  pose would land in a singular frame, so the drop refuses whole. */
export function layoutDropOps(session: MoveSession, pass: LayoutPass): Op[] | null {
  const lp = pass;
  const pc = session.pc;
  const commitAdapter = sceneViewPoseAdapter(session.scene);
  const destId = lp.container.id;
  const draggedIds = new Set<string>(session.ids.map((id) => id as string));
  // commitDrop answers in the strategy's space (`opInWorld` takes it to world).
  // Rebase each transform op to local: a dragged id lands under the
  // destination container; any other id keeps its current parent.
  // A node removed since the last move is skipped (`undefined`), as `reparentOps` skips one.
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
  for (const placement of lp.placements) {
    if (!session.scene.get(asNodeId(placement.dragged.id))) continue;
    if (placement.dragged.sourceContainerId !== destId) {
      landed.set(placement.dragged.id, page);
      reparentOps.push(...landOps(session, asNodeId(placement.dragged.id), asNodeId(destId), undefined, destLayer));
    }
    const ops = lp.layout.commitDrop(
      lp.container,
      placement.children,
      placement.dragged,
      placement.target,
    );
    for (const op of ops) {
      const stored = rebaseOpToLocal(op);
      if (stored === null) return null;
      if (stored !== undefined) dropOps.push(stored);
    }
  }
  const reflowOps: Op[] = [];
  for (const [cid, worldPose] of lp.sourceReflow) {
    const sibling = session.scene.get(asNodeId(cid));
    if (sibling === undefined) continue;
    const parent = sibling.parent ?? null;
    // Source-reflow siblings keep their parent; only `to`, a world pose, is rebased to local.
    const to = rebaseLocalPose(commitAdapter, worldPose, parent, pc.compose, pc.decompose);
    if (to === null) return null;
    reflowOps.push(coreOps.setPose<unknown>({
      id: cid,
      from: sibling.pose,
      to,
      label: 'Source reflow',
    }));
  }
  const followerOps = followerOpsFor(session.scene, landed, session.lifecycle.label);
  return followerOps === null ? null : [...reparentOps, ...dropOps, ...reflowOps, ...followerOps];
}
