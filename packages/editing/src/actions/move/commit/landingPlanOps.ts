import type { NodeId } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import { followerMove, followerMoveOps, landedRootOf, rehomedFollowers, subtreeIds } from '@weasel-js/core';
import * as coreOps from '@weasel-js/core/ops';
import type { MoveDelta, MoveSession } from '../session';
import { followingIds, translateOps } from '../translate';
import { landedPages, type LandingPlan, type RootLanding } from './landingPlan';
import { createAboveStack, landedLocalPose, landOps } from './reparent';

type Into = RootLanding & { readonly into: NodeId | null };

/** Each parent's children as the next op will find them: a node an earlier op moved is in its new parent's list and
 *  gone from every other. Answers the index to reparent `id` to, `undefined` to append it. */
function siblingPlaces({ scene }: MoveSession): (id: NodeId, into: NodeId | null, above: NodeId | null) => number | undefined {
  const lists = new Map<NodeId | null, NodeId[]>();
  const movedTo = new Map<NodeId, NodeId | null>();
  const stack = createAboveStack();
  const childrenOf = (parent: NodeId | null): NodeId[] => {
    let list = lists.get(parent);
    if (list === undefined) {
      const now = parent === null ? scene.roots : scene.childrenOf(parent);
      lists.set(parent, list = now.filter((c) => !movedTo.has(c) || movedTo.get(c) === parent));
    }
    return list;
  };
  return (id, into, above) => {
    const toIndex = stack(childrenOf(into), id, above);
    movedTo.set(id, into);
    for (const [parent, list] of lists) {
      const at = list.indexOf(id);
      if (parent !== into && at >= 0) list.splice(at, 1);
    }
    return toIndex;
  };
}

/** The ops that put `id`, on `layer`, under `into` at `toIndex`, at the world place the drag `delta` gives it. What is
 *  under it is brought along by the rider pass. `null` when `into`'s frame is singular. */
function placedOps(
  session: MoveSession, id: NodeId, { into, layer, above }: Pick<Into, 'into' | 'layer' | 'above'>, delta: MoveDelta, toIndex: number | undefined,
): Op[] | null {
  const node = session.scene.get(id)!;
  const on = layer ?? node.layer;
  const to = landedLocalPose(session, id, into, on, delta);
  if (to === null) return null;
  // One landing back in the parent it has, above no sibling, keeps its place there.
  const stays = into === node.parent && on === node.layer && above == null;
  return [
    ...(stays ? [] : landOps(session, id, into, toIndex, on)),
    coreOps.setPose<unknown>({ id: id as string, from: node.pose, to, label: session.lifecycle.label }),
  ];
}

/** The commit for `plan`: the nodes following others that its landings move to another page, those outside the drag at
 *  the world place they have and those under a landing root where the drag carries them; each landing root; then the
 *  rest translated by the drag. What is under a node placed here is left to the rider pass (`riderOps`). No node is
 *  written twice. `null` when one would land in a singular frame, so the release refuses whole. */
export function landingPlanOps(session: MoveSession, { landings, released }: LandingPlan, delta: MoveDelta): Op[] | null {
  const { scene } = session;
  const place = siblingPlaces(session);
  const ops: Op[] = [];
  const moving = new Map<NodeId, Into>();
  for (const [id, landing] of landings) if (landing.into !== undefined) moving.set(id, landing as Into);
  const by = ({ shift }: RootLanding): MoveDelta => ({ ...delta, dx: delta.dx + shift.dx, dy: delta.dy + shift.dy });
  const landed = landedPages(session, landings);
  const homes = rehomedFollowers(scene, landed);
  // What a rehomed follower holds goes with it.
  const gone = new Set<NodeId>([...homes.keys()].flatMap((id) => subtreeIds(scene, id)));
  for (const [id, home] of homes) {
    const root = landedRootOf(scene, landed, id);
    const landing = root === null ? undefined : moving.get(root);
    if (landing === undefined) {
      const move = followerMove(scene, id, home);
      if (move === null) return null;
      place(id, home, null);
      ops.push(...followerMoveOps([move], session.lifecycle.label));
      continue;
    }
    // One under a landing root leaves it for its home, where the drag carries it, and what it holds with it.
    const placed = placedOps(session, id, { into: home }, by(landing), place(id, home, null));
    if (placed === null) return null;
    ops.push(...placed);
  }

  for (const id of session.outer) {
    const landing = moving.get(id);
    if (landing === undefined) continue;
    const placed = placedOps(session, id, landing, by(landing), place(id, landing.into, landing.above ?? null));
    if (placed === null) return null;
    ops.push(...placed);
  }

  const translated = (roots: readonly NodeId[], d: MoveDelta): Op[] =>
    translateOps(session, followingIds(session, roots).filter((id) => !gone.has(id)), d);
  const staying = session.outer.filter((id) => !released.has(id) && !moving.has(id));
  for (const id of staying) {
    const landing = landings.get(id);
    if (landing !== undefined) ops.push(...translated([id], by(landing)));
  }
  return [...ops, ...translated(staying.filter((id) => !landings.has(id)), delta)];
}
