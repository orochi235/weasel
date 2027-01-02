import type { PreviewData } from '@weasel-js/routing';
import type { InvocationCtx } from '@weasel-js/routing';
import type { Scene, NodeId, Op } from '@weasel-js/core';
import { nodeDescriptors, poseDescriptorForGesture, poseDescriptorOf, translatePoseViaDescriptor, type GeometryProjection, type PoseDescriptor, type TranslateLead, scenePoseFrame, type PoseFrame, type CanDropIntoDep } from '@weasel-js/core/engine';
import { rootsAmong, translateTargets, carryPose, invertPlane, planeOf } from '@weasel-js/core';
import { beginDragSnap, snapLanding, type DragSnap } from '../move/dragSnap';
import { movedAlong, reshapes } from '../move/along';

/** Where a clone drag takes the copies: each by one translation, less those a behavior posed, which stand at that
 *  pose with what follows them. Keyed by the original's id, in the edited plane. */
export interface CloneDelta {
  readonly dx: number;
  readonly dy: number;
  /** Each posed copy's pose, and the translation the drag stood at when a behavior gave it. */
  readonly posed: ReadonlyMap<NodeId, { readonly pose: unknown; readonly dx: number; readonly dy: number }>;
}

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
  /** The view the invocation started with, read for `planeOf`. */
  view: unknown;
  /** The drag's snapping, whose landing the first copy takes exactly. */
  snap: DragSnap;
  /** The first copy's change for the last delta asked about, which leads the rest. */
  led: { readonly dx: number; readonly dy: number; readonly landing: unknown; readonly lead: TranslateLead<unknown> } | null;
  /** Running drag delta — updated each onMove, applied once at commit. */
  currentDelta: CloneDelta;
  /** Preview poses keyed by the original's id: the copies have no ids yet. */
  previews: Map<NodeId, unknown>;
  /** The data each preview is shown with, worked out as it is asked for. */
  previewData: Map<NodeId, PreviewData>;
  geometryProjection: GeometryProjection | undefined;
  /** Asked whether a container takes the copies. */
  canDropInto: CanDropIntoDep | undefined;
  /** Optional consumer commit hook captured at gesture start. When present,
   *  the insert ops route through it instead of `scene.applyBatch`. */
  applyOps?: (ops: Op[], label: string) => void | boolean;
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

/** `id` when a behavior posed its copy, else the nearest node holding it whose copy one did. */
function posedHolder(scratch: CloneScratch, id: NodeId, delta: CloneDelta): NodeId | null {
  let at: NodeId | null = delta.posed.size === 0 ? null : id;
  while (at !== null && !delta.posed.has(at)) at = scratch.scene.get(at)?.parent ?? null;
  return at;
}

/** The translation `delta` gives the copy of `id`, in the edited plane: the drag's, and where a behavior posed `id`
 *  or a node holding it, how far that pose stood off the drag besides. */
export function translationOf(scratch: CloneScratch, id: NodeId, delta: CloneDelta): { dx: number; dy: number } {
  const at = posedHolder(scratch, id, delta);
  if (at === null) return delta;
  const own = delta.posed.get(at)!;
  const d = scratch.descriptorOf(at);
  const from = d.getBounds(translated(scratch, at, own.dx, own.dy));
  const to = d.getBounds(own.pose);
  return { dx: delta.dx + to.x - from.x, dy: delta.dy + to.y - from.y };
}

function translated(scratch: CloneScratch, id: NodeId, dx: number, dy: number): unknown {
  return translatePoseViaDescriptor(scratch.originPoses.get(id), dx, dy, scratch.descriptorOf(id), leadOf(scratch, dx, dy));
}

/** Where the copy of `id` lands for the drag `delta`, in the edited plane. */
export function landedInPlane(scratch: CloneScratch, id: NodeId, delta: CloneDelta): unknown {
  if (!scratch.originPoses.has(id)) return undefined;
  const own = delta.posed.get(id);
  if (own !== undefined) {
    return own.dx === delta.dx && own.dy === delta.dy ? own.pose
      : translatePoseViaDescriptor(own.pose, delta.dx - own.dx, delta.dy - own.dy, scratch.descriptorOf(id));
  }
  // One in a node a behavior turned or resized keeps its place on it, as in a move.
  const holder = posedHolder(scratch, id, delta);
  if (holder !== null) {
    const step = { from: scratch.originPoses.get(holder), to: landedInPlane(scratch, holder, delta), d: scratch.descriptorOf(holder) };
    if (reshapes(step)) return movedAlong(scratch.frame.pc, step, scratch.originPoses.get(id), scratch.descriptorOf(id));
  }
  const { dx, dy } = translationOf(scratch, id, delta);
  return translated(scratch, id, dx, dy);
}

/** Where the copy of `id` lands for the drag `delta`, in world. */
export function landedWorld(scratch: CloneScratch, id: NodeId, delta: CloneDelta): unknown {
  const moved = landedInPlane(scratch, id, delta);
  const node = scratch.scene.get(id);
  if (moved === undefined || !node) return undefined;
  return carryPose(scratch.descriptorOf(id), moved, planeOf(scratch.view, node.layer));
}

/** Where the copy of `id` lands for the drag `delta`, as stored: `null` in a singular frame. */
export function landed(scratch: CloneScratch, id: NodeId, delta: CloneDelta): unknown {
  const world = landedWorld(scratch, id, delta);
  return world === undefined ? undefined : scratch.frame.local(id, world);
}

/** `pose`, as `id` stores it, in the edited plane. */
export function poseInPlane(scratch: CloneScratch, id: NodeId, pose: unknown): unknown {
  const { frame } = scratch;
  const parent = frame.parentWorld(id);
  const world = parent === null ? pose : frame.pc.compose(parent, pose);
  return carryPose(scratch.descriptorOf(id), world, invertPlane(planeOf(scratch.view, scratch.scene.get(id)!.layer)));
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
  // A copy deriving from something not copied lands plain where the drag leaves what it shows (`copyOps`).
  for (const id of translateTargets(scene, frame, ids)) {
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
    view: ctx.deps.view,
    // The source stays put, so it is something the copy can line up with.
    snap: beginDragSnap(ctx, roots, []),
    led: null,
    currentDelta: { dx: 0, dy: 0, posed: new Map() },
    previews: new Map<NodeId, unknown>(),
    previewData: new Map<NodeId, PreviewData>(),
    geometryProjection: ctx.deps.geometryProjection,
    canDropInto: ctx.deps.canDropInto,
    applyOps,
  };
}
