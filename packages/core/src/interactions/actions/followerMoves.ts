import { createReparentOp } from 'core/ops/reparent';
import { createSetPoseOp } from 'core/ops/setPose';
import type { Op } from 'core/ops/types';
import { landedRootOf, rehomedFollowers } from 'core/pages/pagePlacement';
import { composeWorldPose, rebaseLocalPose } from 'core/scene/composePose';
import { sceneViewPoseAdapter } from 'core/scene/scenePoseAdapter';
import type { NodeId } from 'core/scene/types';
import type { AnyScene } from 'core/scene/anyScene';

/** A node following others moved into `into`, from `parent`, its stored pose `from` becoming `to` so it keeps
 *  the world place it has. */
export interface FollowerMove {
  readonly id: NodeId;
  readonly parent: NodeId | null;
  readonly into: NodeId | null;
  readonly from: unknown;
  readonly to: unknown;
}

/** Follower `id` moved into `into` at `world`, by default the world place it has, or `null` when `into`'s frame is
 *  singular and no stored pose keeps it there. */
export function followerMove(scene: AnyScene, id: NodeId, into: NodeId | null, world?: unknown): FollowerMove | null {
  const node = scene.get(id)!;
  const adapter = sceneViewPoseAdapter(scene);
  const pc = scene.composition;
  const at = world ?? composeWorldPose(adapter, id as string, pc.compose);
  const to = rebaseLocalPose(adapter, at, into as string | null, pc.compose, pc.decompose);
  return to === null ? null : { id, parent: node.parent, into, from: node.pose, to };
}

/** Where an edit carries follower `id`, under the landed node `root`, in world: undefined where it leaves it in place. */
export type CarriedWorld = (id: NodeId, root: NodeId) => unknown;

/** The followers an edit landing `landed` moves to another page or into the run (`rehomedFollowers`). Read
 *  before the edit is applied. One outside what lands keeps the world place it has; one under a landed node goes
 *  where `carried` says the edit carries it, by default where it is. The edit leaves each of them, and what it
 *  holds, to these moves: it writes none of them itself. `null` when any of them cannot keep its place, so the edit
 *  refuses whole. */
export function followerMoves(
  scene: AnyScene, landed: ReadonlyMap<string, string | null>, carried?: CarriedWorld,
): FollowerMove[] | null {
  const moves: FollowerMove[] = [];
  for (const [id, into] of rehomedFollowers(scene, landed)) {
    const root = carried === undefined ? null : landedRootOf(scene, landed, id);
    const move = followerMove(scene, id, into, root === null ? undefined : carried!(id, root));
    if (move === null) return null;
    moves.push(move);
  }
  return moves;
}

/** The ops moving the followers of an edit landing `landed` (`followerMoves`), or `null` when one cannot
 *  keep its place. */
export function followerOpsFor(
  scene: AnyScene, landed: ReadonlyMap<string, string | null>, label: string | undefined, carried?: CarriedWorld,
): Op[] | null {
  const moves = followerMoves(scene, landed, carried);
  return moves === null ? null : followerMoveOps(moves, label);
}

/** `moves` as ops. */
export function followerMoveOps(moves: readonly FollowerMove[], label: string | undefined): Op[] {
  return moves.flatMap((m) => [
    createReparentOp({ id: m.id as string, fromParentId: m.parent, toParentId: m.into as string | null, label }),
    createSetPoseOp<unknown>({ id: m.id as string, from: m.from, to: m.to, label }),
  ]);
}
