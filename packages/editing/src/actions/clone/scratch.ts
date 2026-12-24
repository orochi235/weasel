import type { InvocationCtx } from '@weasel-js/routing';
import type { Scene, NodeId, Op } from '@weasel-js/core';
import { nodeDescriptors, poseDescriptorForGesture, poseDescriptorOf, translatePoseViaDescriptor, type GeometryProjection, type PoseDescriptor, type TranslateLead, scenePoseFrame, type PoseFrame } from '@weasel-js/core/engine';
import { derivedSources, moveSources, rootsAmong, subtreeIds, translateTargets, carryPose, invertPlane, planeOf } from '@weasel-js/core';
import { beginDragSnap, snapLanding, type DragSnap } from '../move/dragSnap';

export interface CloneScratch {
  /** The selected ids a copy starts from; each brings its subtree. */
  ids: NodeId[];
  scene: Scene<unknown, string, unknown>;
  descriptorOf: (id: NodeId) => PoseDescriptor<unknown>;
  /** World reads and local writes over the scene's composition strategy. */
  frame: PoseFrame<unknown>;
  /** Origin poses captured at drag start, in world — the frame the drag
   *  delta is expressed in, and the plane the edit is measured in. The copy
   *  keeps its source's parent and layer, so each translated result is
   *  carried back to that layer's plane and stored in that same frame.
   *  Holds every node the copy moves itself: a node stored in a copied frame
   *  is absent, because the copy of that frame carries it. */
  originPoses: Map<NodeId, unknown>;
  /** Moved nodes whose copy is not shown moved: a pose derived from nothing the copy moves, as a label on a wire
   *  left behind is, stays with its originals. */
  unmoved: ReadonlySet<NodeId>;
  /** The copied root each node copied because a copy derives from it was copied for. */
  sourceRoots: ReadonlyMap<NodeId, NodeId>;
  /** The view the invocation started with, read for `planeOf`. */
  view: unknown;
  /** The drag's snapping, whose landing the first copy takes exactly. */
  snap: DragSnap;
  /** The first copy's change for the last delta asked about, which leads the rest. */
  led: { readonly dx: number; readonly dy: number; readonly landing: unknown; readonly lead: TranslateLead<unknown> } | null;
  /** Running drag delta — updated each onMove, applied once at commit. */
  currentDelta: { dx: number; dy: number };
  /** Preview poses keyed by the original's id: the copies have no ids yet. */
  previews: Map<NodeId, unknown>;
  /** The data each preview is shown with, worked out as it is asked for. */
  previewData: Map<NodeId, unknown>;
  geometryProjection: GeometryProjection | undefined;
  /** Optional consumer commit hook captured at gesture start. When present,
   *  the insert ops route through it instead of `scene.applyBatch`. */
  applyOps?: (ops: Op[], label: string) => void;
}

/** The ids of `origins` whose pose derives from an id list holding nothing a copy moves. */
export function unmovedCopies(scene: Scene<unknown, string, unknown>, origins: ReadonlyMap<NodeId, unknown>): Set<NodeId> {
  const out = new Set<NodeId>();
  for (const id of origins.keys()) {
    const node = scene.get(id);
    if (node?.derivePose !== undefined && Array.isArray(node.dependsOn) && !moveSources(scene, [id]).some((s) => origins.has(s as NodeId))) out.add(id);
  }
  return out;
}

/** For each node copied because a copy under one of `roots` derives from it, and what it holds, that root. */
export function sourceRootsOf(scene: Scene<unknown, string, unknown>, roots: readonly NodeId[]): Map<NodeId, NodeId> {
  const out = new Map<NodeId, NodeId>();
  for (const root of roots) {
    for (const source of derivedSources(scene, [root])) {
      for (const id of subtreeIds(scene, source)) if (!out.has(id)) out.set(id, root);
    }
  }
  return out;
}

/** How a drag of `(dx, dy)` moves the first copy, in the edited plane: what every other copy is moved by, as in a move. */
function leadOf(scratch: CloneScratch, dx: number, dy: number): TranslateLead<unknown> | undefined {
  const landing = snapLanding(scratch.snap, dx, dy);
  const last = scratch.led;
  if (last && last.dx === dx && last.dy === dy && last.landing === landing) return last.lead;
  const first = scratch.ids.find((id) => scratch.originPoses.has(id));
  if (first === undefined) return undefined;
  const from = scratch.originPoses.get(first);
  const lead = { from, to: translatePoseViaDescriptor(from, dx, dy, scratch.descriptorOf(first), undefined, landing) };
  scratch.led = { dx, dy, landing, lead };
  return lead;
}

/** Where the copy of `id` lands for a drag of `(dx, dy)`, in the edited plane. */
export function landedInPlane(scratch: CloneScratch, id: NodeId, dx: number, dy: number): unknown {
  const origin = scratch.originPoses.get(id);
  return origin === undefined
    ? undefined
    : translatePoseViaDescriptor(origin, dx, dy, scratch.descriptorOf(id), leadOf(scratch, dx, dy));
}

/** Where the copy of `id` lands for a drag of `(dx, dy)`, in world. */
export function landedWorld(scratch: CloneScratch, id: NodeId, dx: number, dy: number): unknown {
  const moved = landedInPlane(scratch, id, dx, dy);
  const node = scratch.scene.get(id);
  if (moved === undefined || !node) return undefined;
  return carryPose(scratch.descriptorOf(id), moved, planeOf(scratch.view, node.layer));
}

/** Where the copy of `id` lands for a drag of `(dx, dy)`, as stored: `null` in a singular frame. */
export function landed(scratch: CloneScratch, id: NodeId, dx: number, dy: number): unknown {
  const world = landedWorld(scratch, id, dx, dy);
  return world === undefined ? undefined : scratch.frame.local(id, world);
}

/** The copied root `id` is under, or holds. */
export function rootOf(scratch: CloneScratch, id: NodeId): NodeId {
  const roots = new Set(scratch.ids);
  let at: NodeId | null = id;
  while (at !== null && !roots.has(at)) at = scratch.scene.get(at)?.parent ?? null;
  return at ?? id;
}


/** What a clone of `ids` captures at press: each moved node's pose in the edited plane, and the drag's snapping.
 *  Null when nothing would move. */
export function captureClone(
  ctx: InvocationCtx,
  scene: Scene<unknown, string, unknown>,
  ids: readonly string[],
  applyOps: CloneScratch['applyOps'],
): CloneScratch | null {
  const frame = scenePoseFrame(scene);
  const originPoses = new Map<NodeId, unknown>();
  const descriptorOf = nodeDescriptors(scene, poseDescriptorForGesture(poseDescriptorOf(ctx.deps.poseDescriptor)));
  const roots = rootsAmong(scene, ids);
  // What a copy derives from is copied and moved with it, so the copy lands where the drag leaves it.
  for (const id of translateTargets(scene, frame, [...ids, ...derivedSources(scene, ids)])) {
    const node = scene.get(id);
    if (node === undefined) continue;
    originPoses.set(id, carryPose(descriptorOf(id), frame.world(id), invertPlane(planeOf(ctx.deps.view, node.layer))));
  }
  if (originPoses.size === 0) return null;
  return {
    ids: roots,
    scene,
    descriptorOf,
    frame,
    originPoses,
    unmoved: unmovedCopies(scene, originPoses),
    sourceRoots: sourceRootsOf(scene, roots),
    view: ctx.deps.view,
    // The source stays put, so it is something the copy can line up with.
    snap: beginDragSnap(ctx, roots, []),
    led: null,
    currentDelta: { dx: 0, dy: 0 },
    previews: new Map<NodeId, unknown>(),
    previewData: new Map<NodeId, unknown>(),
    geometryProjection: ctx.deps.geometryProjection,
    applyOps,
  };
}
