import { asNodeId, type NodeId } from '@weasel-js/core';
import { composeWorldPose, rebaseLocalPose, sceneViewPoseAdapter, carriedDescendants, sceneCarrySource, poseDescriptorForNode, sceneKeyOf, translatePoseViaDescriptor } from '@weasel-js/core/engine';
import type { DropTarget, LayoutChild, LayoutContainer, LayoutDrop } from '@weasel-js/core/engine';
import type { MoveSession } from '../session';
import { rankedContainers, type Candidate } from './container';
import type { MoveRefusal } from '../refusal';
import { dropIn, gatherDragged, selectionCenter, type DraggedChild } from './dragged';
import type { DropPass } from './types';
import { containerView, contentBoxOf } from './view';

/** Dragged ids grouped by the container they are leaving, skipping any that
 *  stay put (`exclude` is the destination) or that had no container. */
export function groupBySourceContainer(
  dragged: ReadonlyArray<{ id: NodeId; sourceContainerId: string | null }>,
  exclude: string | null,
): Map<string, Set<NodeId>> {
  const out = new Map<string, Set<NodeId>>();
  for (const d of dragged) {
    const src = d.sourceContainerId;
    if (!src || src === exclude) continue;
    let set = out.get(src);
    if (!set) { set = new Set<NodeId>(); out.set(src, set); }
    set.add(d.id);
  }
  return out;
}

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

/** World poses of the leftovers that moved in each container the selection left. */
function sourceReflow(
  session: MoveSession, dragged: readonly DraggedChild[], destId: string,
): Map<string, unknown> {
  const { scene, pc, projection: d } = session;
  const poseAdapter = sceneViewPoseAdapter(scene);
  // Source reflow (cross-container) → fold changed leftovers into previews.
  // One pass per container the selection left behind, with everything that
  // left it withdrawn at once.
  const sourceReflow = new Map<string, unknown>();
  const layoutDep = session.layout;
  if (!layoutDep) return sourceReflow;
  for (const [srcId, leaving] of groupBySourceContainer(dragged.map((c) => ({
    id: c.id,
    sourceContainerId: c.arg.sourceContainerId,
  })), destId)) {
    const srcLayout = layoutDep.getLayout(srcId);
    const srcNode = scene.get(asNodeId(srcId));
    if (!srcLayout || !srcNode) continue;
    const g = poseDescriptorForNode(d, srcNode);
    const srcWorld = composeWorldPose(poseAdapter, srcId, pc.compose);
    const view = containerView(pc, g, srcWorld);
    if (view === null) continue;
    const srcContainer: LayoutContainer = {
      id: srcId, bounds: contentBoxOf(g, view, poseAdapter, srcId, srcWorld), node: srcNode, sceneKey: sceneKeyOf(scene),
    };
    const srcChildren: LayoutChild<unknown>[] = scene.childrenOf(asNodeId(srcId))
      .filter((cid) => !leaving.has(cid))
      .map((cid) => ({
        id: cid as string,
        pose: view.toStrategy(composeWorldPose(poseAdapter, cid as string, pc.compose)),
        node: scene.get(cid),
      }));
    // The departure the commit's layout pass will run, so the preview shows what the drop leaves.
    const left = (srcLayout.depart?.(srcContainer, srcChildren, new Set<string>(leaving))
      ?? srcLayout.fit?.(srcContainer, srcChildren))?.poses
      ?? srcLayout.childPoses(srcContainer, srcChildren);
    for (const [cid, placed] of left) {
      const pose = view.toWorld(placed);
      const own = session.descriptorOf(cid);
      const curPose = composeWorldPose(poseAdapter, cid, pc.compose);
      const cur = own.getBounds(curPose);
      const next = own.getBounds(pose);
      const same = cur.x === next.x && cur.y === next.y
        && cur.width === next.width && cur.height === next.height
        && (own.getRotation?.(curPose) ?? 0) === (own.getRotation?.(pose) ?? 0);
      if (same) continue;
      sourceReflow.set(cid, pose); // WORLD — rebased at each consumption point
    }
  }
  return sourceReflow;
}

/** The stored poses that bring `id`'s descendants along to `world`, where a reflow shows it. */
function reflowCarry(
  session: MoveSession, id: NodeId, world: unknown, moving: (id: NodeId) => boolean,
): Map<NodeId, unknown> {
  const { scene, pc, descriptorOf } = session;
  const d = descriptorOf(id);
  const a = d.getBounds(composeWorldPose(sceneViewPoseAdapter(scene), id as string, pc.compose));
  const b = d.getBounds(world);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx === 0 && dy === 0) return new Map();
  return carriedDescendants(
    sceneCarrySource(scene), id, (pose, at) => translatePoseViaDescriptor(pose, dx, dy, descriptorOf(at)), moving,
  );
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
  delta: { dx: number; dy: number },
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
  if (!taker) return { dropCenter, pass: null, reflow: new Map() };
  if ('refused' in taker) return { dropCenter, pass: null, reflow: new Map(), refused: taker.refused };
  const { dest, container, placed } = taker;

  // Destination reflow → fold into previews (the dragged children keep their
  // pointer-following ghosts). `reflowPoses` returns world; previews are
  // local, so rebase to the child's current parent frame first.
  const reflow = new Map<NodeId, unknown>();
  const reflowIds = new Set<NodeId>();
  for (const [cid, pose] of placed.destReflow) {
    const parent = scene.get(cid)?.parent ?? null;
    const shown = rebaseLocalPose(poseAdapter, pose, parent, pc.compose, pc.decompose);
    if (shown === null) continue;
    reflow.set(cid, shown);
    reflowIds.add(cid);
  }

  const leftovers = sourceReflow(session, dragged, container.id);
  for (const [cid, pose] of leftovers) {
    const parent = scene.get(asNodeId(cid))?.parent ?? null;
    const shown = rebaseLocalPose(poseAdapter, pose, parent, pc.compose, pc.decompose);
    if (shown === null) continue;
    reflow.set(asNodeId(cid), shown);
    reflowIds.add(asNodeId(cid));
  }
  const draggedIds = new Set<NodeId>(dragged.map((c) => c.id));
  for (const [cid, pose] of [...placed.destReflow, ...leftovers] as [string, unknown][]) {
    for (const [id, carried] of reflowCarry(session, asNodeId(cid), pose, (d) => reflow.has(d) || draggedIds.has(d))) {
      reflow.set(id, carried);
      reflowIds.add(id);
    }
  }

  return {
    dropCenter,
    pass: {
      layout: dest.layout,
      container,
      view: dest.view,
      drop: placed.drop,
      children: placed.children,
      target: placed.target,
      sourceReflow: leftovers,
      reflowIds,
    },
    reflow,
  };
}
