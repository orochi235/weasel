import type { NodeId, Op } from '@weasel-js/core';
import { followerMove, followerMoveOps, landedRootOf, rehomedFollowers } from '@weasel-js/core';
import * as coreOps from '@weasel-js/core/ops';
import { composesFrames, definesFrame } from '@weasel-js/core/engine';
import type { MoveSession } from '../session';
import { followingIds, translateOps } from '../translate';
import { landedPages, type LandingPlan, type RootLanding } from './landingPlan';
import { createAboveStack, landedCascadeOps, landedLocalPose, landOps } from './reparent';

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

/** Each dragged node below one of `roots`, selected or not, keyed by that root. */
function belowRoots(session: MoveSession, roots: ReadonlySet<NodeId>): Map<NodeId, NodeId[]> {
  const out = new Map<NodeId, NodeId[]>();
  for (const id of new Set([...session.ids, ...session.cascadeIds])) {
    let cur = session.scene.get(id)?.parent ?? null;
    while (cur !== null && !roots.has(cur)) cur = session.scene.get(cur)?.parent ?? null;
    if (cur !== null) out.set(cur, [...(out.get(cur) ?? []), id]);
  }
  return out;
}

/** The ops that move follower `id`, under a landing root, into `home` at the world place the drag `delta` carries it
 *  to, with `held`, what it holds, at theirs. `null` when one cannot keep its place. */
function rehomedOps(
  session: MoveSession, id: NodeId, home: NodeId, held: readonly NodeId[], delta: { dx: number; dy: number }, toIndex: number | undefined,
): Op[] | null {
  const { scene } = session;
  const node = scene.get(id)!;
  const to = landedLocalPose(session, id, home, node.layer, delta);
  if (to === null) return null;
  const ops: Op[] = [
    ...landOps(session, id, home, toIndex, node.layer),
    coreOps.setPose<unknown>({ id: id as string, from: node.pose, to, label: session.lifecycle.label }),
  ];
  // A held node a frame between it and the follower carries rides along; any other is stored anew under the home.
  const framed = composesFrames(session.pc);
  const ridesInside = (h: NodeId): boolean => {
    if (!framed) return false;
    for (let at = scene.get(h)?.parent ?? null; at !== null; at = scene.get(at)?.parent ?? null) {
      if (definesFrame(scene.get(at)!)) return true;
      if (at === id) break;
    }
    return false;
  };
  for (const h of held) {
    const kid = scene.get(h);
    if (!kid || !session.startPoses.has(h) || ridesInside(h)) continue;
    const kidTo = landedLocalPose(session, h, home, kid.layer, delta);
    if (kidTo === null) return null;
    ops.push(coreOps.setPose<unknown>({ id: h as string, from: kid.pose, to: kidTo, label: session.lifecycle.label }));
  }
  return ops;
}

/** The ops that put root `id` where `landing` says, at the world place the drag and its shift give, `below` with it. */
function rootOps(
  session: MoveSession, id: NodeId, landing: Into, below: readonly NodeId[], delta: { dx: number; dy: number }, toIndex: number | undefined,
): Op[] | null {
  const node = session.scene.get(id)!;
  const { into, layer = node.layer } = landing;
  const to = landedLocalPose(session, id, into, layer, delta);
  const cascade = landedCascadeOps(session, below, into, delta, layer === node.layer ? undefined : layer);
  if (to === null || cascade === null) return null;
  // One landing back in the parent it has, above no sibling, keeps its place there.
  const stays = into === node.parent && layer === node.layer && landing.above == null;
  return [
    ...(stays ? [] : landOps(session, id, into, toIndex, layer)),
    coreOps.setPose<unknown>({ id: id as string, from: node.pose, to, label: session.lifecycle.label }),
    ...cascade,
  ];
}

/** The commit for `plan`: the nodes following others that its landings move to another page, those outside the drag at
 *  the world place they have and those under a landing root where the drag carries them; each landing root and what is
 *  below it, less those; then the rest translated by the drag. No node is written twice. `null` when one would land in
 *  a singular frame, so the release refuses whole. */
export function landingPlanOps(session: MoveSession, { landings, released }: LandingPlan, delta: { dx: number; dy: number }): Op[] | null {
  const { scene } = session;
  const place = siblingPlaces(session);
  const ops: Op[] = [];
  const moving = new Map<NodeId, Into>();
  for (const [id, landing] of landings) if (landing.into !== undefined) moving.set(id, landing as Into);
  const by = ({ shift }: RootLanding) => ({ dx: delta.dx + shift.dx, dy: delta.dy + shift.dy });
  const landed = landedPages(session, landings);
  const homes = rehomedFollowers(scene, landed);
  // What a rehomed follower holds goes with it.
  const inHome = belowRoots(session, new Set(homes.keys()));
  const gone = new Set<NodeId>([...homes.keys(), ...[...inHome.values()].flat()]);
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
    const placed = rehomedOps(session, id, home, inHome.get(id) ?? [], by(landing), place(id, home, null));
    if (placed === null) return null;
    ops.push(...placed);
  }

  const below = belowRoots(session, new Set(moving.keys()));
  for (const id of session.outer) {
    const landing = moving.get(id);
    if (landing === undefined) continue;
    const kept = (below.get(id) ?? []).filter((b) => !gone.has(b));
    const placed = rootOps(session, id, landing, kept, by(landing), place(id, landing.into, landing.above ?? null));
    if (placed === null) return null;
    ops.push(...placed);
  }

  const translated = (roots: readonly NodeId[], d: { dx: number; dy: number }): Op[] =>
    translateOps(session, followingIds(session, roots).filter((id) => !gone.has(id)), d);
  const staying = session.outer.filter((id) => !released.has(id) && !moving.has(id));
  for (const id of staying) {
    const landing = landings.get(id);
    if (landing !== undefined) ops.push(...translated([id], by(landing)));
  }
  return [...ops, ...translated(staying.filter((id) => !landings.has(id)), delta)];
}
