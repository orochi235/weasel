import { createReparentOp } from 'core/ops/reparent';
import { createSetPoseOp } from 'core/ops/setPose';
import type { Op } from 'core/ops/types';
import { landedRootOf, rehomedFollowers } from 'core/pages/pagePlacement';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { poseDescriptorForNode, translatePoseViaDescriptor } from 'core/geometry/poseDescriptor';
import { authoredPoseForWorld, authoredWorldPose } from 'core/scene/posing/authoredWorldPose';
import { documentPose } from 'core/scene/posing/effectivePose';
import { sameValue } from 'core/scene/posing/sameValue';
import { composeWorldPose, rebaseLocalPose } from 'core/scene/posing/composePose';
import { sceneViewPoseAdapter } from 'core/scene/store/scenePoseAdapter';
import type { Node, NodeId } from 'core/scene/types';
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
  const shown = composeWorldPose(adapter, id, pc.compose);
  const wanted = world ?? shown;
  const local = rebaseLocalPose(adapter, wanted, into, pc.compose, pc.decompose);
  if (local === null) return null;
  const to = node.derivePose === undefined ? local : authoredLanding(scene, node, into, shown, wanted);
  return to === null ? null : { id, parent: node.parent, into, from: node.pose, to };
}

function authoredLanding(
  scene: AnyScene, node: Node<unknown, string, unknown>, into: NodeId | null, shown: unknown, wanted: unknown,
): unknown {
  const adapter = sceneViewPoseAdapter(scene);
  const { compose, decompose } = scene.composition;
  const descriptor = poseDescriptorForNode(AUTO_POSE_DESCRIPTOR, node);
  const authored = authoredWorldPose(adapter, scene.composition, node.id, node.pose);
  const from = descriptor.getBounds(shown);
  const to = descriptor.getBounds(wanted);
  const shifted = translatePoseViaDescriptor(authored, to.x - from.x, to.y - from.y, descriptor);

  const moved = { ...node, parent: into };
  const source = {
    composition: scene.composition,
    overrides: scene.overrides,
    childrenOf: (id: NodeId) => scene.childrenOf(id),
    get: (id: NodeId) => id === node.id ? moved : scene.get(id),
  };
  const landed = { ...adapter, getParent: (id: string) => id === node.id ? into : adapter.getParent(id) };
  const rebased = authoredPoseForWorld(source, landed, scene.composition, moved, shifted, wanted);
  if (rebased !== null) return rebased;
  // A stored offset the rebase would change stays, where the node shows the wanted place with it.
  const kept = authoredWorldPose(landed, scene.composition, node.id, documentPose(source, moved));
  return sameValue(kept, wanted) ? node.pose : rebaseLocalPose(adapter, shifted, into, compose, decompose);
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
