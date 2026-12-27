import { asNodeId, departedPoses, type NodeId } from '@weasel-js/core';
import { composeWorldPose, rebaseLocalPose, sceneViewPoseAdapter, sceneKeyOf } from '@weasel-js/core/engine';
import type { DropTarget, LayoutChild, LayoutContainer, LayoutDrop } from '@weasel-js/core/engine';
import type { MoveDelta, MoveSession } from '../session';
import { rankedContainers, type Candidate } from './container';
import type { MoveRefusal } from '../refusal';
import { dropIn, gatherDragged, selectionCenter, type DraggedChild } from './dragged';
import type { DropPass } from './types';
import { afterOps, riderOps } from '../riders';
import { planRelease } from './release';
import { groupBySourceContainer } from './sources';
import * as coreOps from '@weasel-js/core/ops';

/** The whole drop in `dest`, asked of its strategy at once: every dragged
 *  child placed against the container without any of them. Null when no
 *  target takes them all: a container that cannot take every member takes
 *  none, rather than splitting the selection between two homes. */
function placeAll(
  session: MoveSession,
  dest: Candidate,
  container: LayoutContainer,
  dragged: readonly DraggedChild[],
  probeOffset: { x: number; y: number },
): { drop: LayoutDrop<unknown>; children: LayoutChild<unknown>[]; target: DropTarget<unknown>; destReflow: Map<NodeId, unknown> } | null {
  const { scene, pc } = session;
  const poseAdapter = sceneViewPoseAdapter(scene);
  const draggedIds = new Set<NodeId>(dragged.map((c) => c.id));
  const { layout, view } = dest;
  const children: LayoutChild<unknown>[] = scene.childrenOf(dest.id)
    .filter((cid) => !draggedIds.has(cid))
    .map((cid) => ({
      id: cid as string,
      pose: view.toStrategy(composeWorldPose(poseAdapter, cid as string, pc.compose)),
      node: scene.get(cid),
    }));
  const drop = dropIn(session, view, dest.plane, dragged, probeOffset);
  const target = layout.snap.pickTarget(layout.getDropTargets(container, children, drop), drop.members[0]!.probe);
  if (!target) return null;
  const destReflow = new Map<NodeId, unknown>();
  for (const [cid, pose] of layout.reflowPoses(container, children, drop, target)) {
    if (!draggedIds.has(asNodeId(cid))) destReflow.set(asNodeId(cid), view.toWorld(pose));
  }
  return { drop, children, target, destReflow };
}

/** `reflow` with what each node in it carries, as the commit's rider pass brings it along. */
function withRiders(session: MoveSession, reflow: ReadonlyMap<NodeId, unknown>): Map<NodeId, unknown> {
  if (reflow.size === 0) return new Map();
  const { scene, descriptorOf, view } = session;
  const out = new Map(reflow);
  const ops = [...reflow].map(([id, to]) => coreOps.setPose<unknown>({ id, from: scene.get(id)!.pose, to, label: '' }));
  for (const op of riderOps({ scene, descriptorOf, shown: () => undefined, view, label: '' }, ops) ?? []) {
    const { id, to } = op.args as { id: NodeId; to: unknown };
    if (!session.startPoses.has(id)) out.set(id, to);
  }
  return out;
}

/** Where everything but the drag stands once `leaving` go: `first`, the poses the rest of the drop gives, then what the
 *  containers left do about it. `dest` arranges its own children. */
function departureReflow(
  session: MoveSession, leaving: ReadonlyMap<string, ReadonlySet<NodeId>>, first: ReadonlyMap<NodeId, unknown>, dest: NodeId | null,
): Map<NodeId, unknown> {
  const { poses } = departedPoses(
    session.scene, new Map([...leaving].map(([src, ids]) => [asNodeId(src), [...ids]])),
    (id) => (id === dest ? null : session.layout!.getLayout(id)), session.descriptorOf, { poses: first },
  );
  // The dragged ids keep their pointer-following ghosts.
  return new Map([...first, ...poses].filter(([id]) => !session.startPoses.has(id)));
}

/** What a drop no container takes shows: the containers its children leave, as the release leaves them. */
function releaseReflow(
  session: MoveSession, delta: MoveDelta, dropCenter: { x: number; y: number }, pointer: { x: number; y: number },
): Map<NodeId, unknown> {
  const plan = planRelease(session, delta, dropCenter, pointer);
  if (!plan || plan.exits.size === 0) return new Map();
  const leaving = [...plan.exits.keys()].map((id) => ({ id, sourceContainerId: session.scene.get(id)!.parent as string | null }));
  return departureReflow(session, groupBySourceContainer(leaving, null), withRiders(session, afterOps(session.scene, plan.ops).written), null);
}

/** The first of `ranked` that places the whole drop, or the refusal of one met before it: a refusing container
 *  still blocks those around it, while one with no free target gives way to the next. */
function firstTaker(
  session: MoveSession,
  ranked: readonly Candidate[],
  dragged: readonly DraggedChild[],
  probeOffset: { x: number; y: number },
): { dest: Candidate; container: LayoutContainer; placed: NonNullable<ReturnType<typeof placeAll>> } | { refused: MoveRefusal } | null {
  const { scene } = session;
  for (const dest of ranked) {
    if (dest.refused !== undefined) return { refused: { id: dest.id, bounds: dest.bounds, reason: dest.refused } };
    const container: LayoutContainer = { id: dest.id as string, bounds: dest.content, node: scene.get(dest.id), sceneKey: sceneKeyOf(scene) };
    const placed = placeAll(session, dest, container, dragged, probeOffset);
    if (placed) return { dest, container, placed };
  }
  return null;
}

/** One frame's layout result, or null with no layout dep or nothing dragged. */
export function runDropPass(
  session: MoveSession,
  delta: MoveDelta,
  pointer: { x: number; y: number },
): DropPass | null {
  if (!session.layout) return null;
  const { scene, pc } = session;
  const poseAdapter = sceneViewPoseAdapter(scene);
  const dragged = gatherDragged(session, delta);
  if (dragged.length === 0) return null;
  const dropCenter = selectionCenter(session, dragged);
  // Each child is snapped at its own position, displaced by however far the
  // pointer sits from that center — the group keeps its shape, and a lone
  // child is still probed at the pointer itself.
  const probeOffset = {
    x: pointer.x - dropCenter.x,
    y: pointer.y - dropCenter.y,
  };

  const taker = firstTaker(session, rankedContainers(session, dragged, dropCenter, probeOffset), dragged, probeOffset);
  if (!taker) return { dropCenter, pass: null, reflow: releaseReflow(session, delta, dropCenter, pointer) };
  if ('refused' in taker) return { dropCenter, pass: null, reflow: new Map(), refused: taker.refused };
  const { dest, container, placed } = taker;

  // Destination reflow → fold into previews (the dragged children keep their
  // pointer-following ghosts). `reflowPoses` returns world; previews are
  // local, so rebase to the child's current parent frame first.
  const placedReflow = new Map<NodeId, unknown>();
  for (const [cid, pose] of placed.destReflow) {
    const node = scene.get(cid);
    const shown = node && rebaseLocalPose(poseAdapter, pose, node.parent ?? null, pc.compose, pc.decompose);
    if (shown != null) placedReflow.set(cid, shown);
  }
  const leaving = groupBySourceContainer(dragged.map((c) => ({ id: c.id, sourceContainerId: c.arg.sourceContainerId })), container.id);

  return {
    dropCenter,
    pass: {
      layout: dest.layout,
      container,
      view: dest.view,
      drop: placed.drop,
      children: placed.children,
      target: placed.target,
    },
    reflow: departureReflow(session, leaving, withRiders(session, placedReflow), dest.id),
  };
}
