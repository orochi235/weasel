import type { MutableGestureContext } from '../mutableGestureContext';
import type { InvocationCtx } from '@weasel-js/routing';
import { pointerStateOf, composeChildFrame, composeWorldPose, frameAtOrAbove, invertPlane, planeOf, sceneGestureFrames, boundsOffset, poseDescriptorOf, translateTargets, followerOpsFor, documentOf, nodeDescriptors, translatePoseViaDescriptor, childVerdict, type CarriedWorld } from '@weasel-js/core';
import type { PoseDescriptor, ReflowTransition, GestureContext } from '@weasel-js/core/engine';
import { effectivePose, toPlane, sceneViewPoseAdapter, scenePoseFrame, poseDescriptorForNode, pageIdOf } from '@weasel-js/core/engine';
import type { NodeId, Scene, GestureReaders } from '@weasel-js/core';
import type { MoveGestureAdapter } from './gestureAdapter';
import { catchGliding } from './layout/glide';
import { outermost } from '@weasel-js/select';

/** Start pose of each root and descendant, the descendants in walk order, and
 *  the offsets of any caught mid-glide. */
export function captureStartPoses(
  scene: Scene<unknown, string, unknown>,
  ids: readonly NodeId[],
  reflow: ReflowTransition | null,
  projection: PoseDescriptor<unknown>,
): { startPoses: Map<NodeId, unknown>; cascadeIds: NodeId[]; caught: Map<NodeId, { dx: number; dy: number }> } {
  // Capture origin poses once at drag start. Walk descendants so
  // container drags can preview every displaced child — required by
  // `usePreviewGhostLayer.buildSubtree` which only recurses into ids
  // present in `previewIds()`.
  const startPoses = new Map<NodeId, unknown>();
  const cascadeIds: NodeId[] = [];
  const seen = new Set<NodeId>();
  const queue: NodeId[] = [];
  // A node still gliding from an earlier reflow is held where it is
  // shown, and the drag starts from there.
  const caught = new Map<NodeId, { dx: number; dy: number }>();
  const hold = (id: NodeId): void => {
    const held = catchGliding(scene, reflow, projection, id);
    if (held) caught.set(id, held);
  };
  for (const id of ids) {
    const node = scene.get(id);
    if (!node) continue;
    hold(id);
    startPoses.set(id, effectivePose(scene, node));
    seen.add(id);
    queue.push(id);
  }
  while (queue.length > 0) {
    const parent = queue.shift()!;
    for (const childId of scene.childrenOf(parent)) {
      if (seen.has(childId)) continue;
      seen.add(childId);
      const childNode = scene.get(childId);
      if (!childNode) continue;
      hold(childId);
      startPoses.set(childId, effectivePose(scene, childNode));
      cascadeIds.push(childId);
      queue.push(childId);
    }
  }
  return { startPoses, cascadeIds, caught };
}

/** Which ids ride a moving frame, and the world poses of the rest that sit under one. */
export function captureFrames(
  scene: Scene<unknown, string, unknown>,
  ids: readonly NodeId[],
  startPoses: ReadonlyMap<NodeId, unknown>,
): { carried: Set<NodeId>; frames: Map<NodeId, { world: unknown; frameWorld: unknown }> } {
  const carried = new Set<NodeId>();
  const frames = new Map<NodeId, { world: unknown; frameWorld: unknown }>();
  const pc = scene.composition;
  const written = new Set(translateTargets(scene, scenePoseFrame(scene), ids));
  const poseAdapter = sceneViewPoseAdapter(scene);
  for (const id of startPoses.keys()) {
    if (!written.has(id)) {
      carried.add(id);
      continue;
    }
    const frame = frameAtOrAbove(poseAdapter, scene.get(id)?.parent ?? null);
    if (frame === null) continue;
    frames.set(id, {
      world: composeWorldPose(poseAdapter, id as string, pc.compose),
      frameWorld: composeChildFrame(poseAdapter, frame, pc.compose),
    });
  }
  return { carried, frames };
}

/** For each layer on another plane: a point of the first moved id on it, roots before descendants, in its own
 *  world and the edited one. An id its moving frame carries is not translated, so it measures nothing. */
export function capturePlaneRefs(
  scene: Scene<unknown, string, unknown>,
  carried: ReadonlySet<NodeId>,
  view: unknown,
  frames: ReadonlyMap<NodeId, { world: unknown }>,
  startPoses: ReadonlyMap<NodeId, unknown>,
  projection: PoseDescriptor<unknown>,
): Map<string, { own: { x: number; y: number }; edited: { x: number; y: number } }> {
  const planeRefs = new Map<string, { own: { x: number; y: number }; edited: { x: number; y: number } }>();
  for (const id of startPoses.keys()) {
    if (carried.has(id)) continue;
    const node = scene.get(id);
    const layer = node?.layer;
    if (node === undefined || layer === undefined || planeRefs.has(layer)) continue;
    const m = planeOf(view, layer);
    // An identity map has no inverse to answer: its plane is the edited one, which needs no reference.
    const back = invertPlane(m);
    if (m === null || back === null) continue;
    const world = frames.get(id)?.world ?? startPoses.get(id);
    if (world === undefined) continue;
    const b = poseDescriptorForNode(projection, node).getBounds(world);
    const own = { x: b.x, y: b.y };
    planeRefs.set(layer, { own, edited: toPlane(back, own) });
  }
  return planeRefs;
}

/** Where a follower nested under a landed root goes: its place in the document moved by the root's entry in
 *  `carriedBy`, or where it is without one. */
function carriedWorld(
  scene: Scene<unknown, string, unknown>, projection: PoseDescriptor<unknown>,
  carriedBy: ReadonlyMap<string, { dx: number; dy: number }>,
): CarriedWorld {
  const doc = documentOf(scene);
  const frame = scenePoseFrame(doc);
  const descriptorOf = nodeDescriptors(doc, projection);
  return (id, root) => {
    const d = carriedBy.get(root as string);
    return d === undefined ? undefined : translatePoseViaDescriptor(frame.world(id), d.dx, d.dy, descriptorOf(id));
  };
}

export function buildGestureContext(
  ctx: InvocationCtx,
  scene: Scene<unknown, string, unknown>,
  ids: readonly NodeId[],
  startPoses: ReadonlyMap<NodeId, unknown>,
  adapter: MoveGestureAdapter<unknown>,
  readers: GestureReaders,
): MutableGestureContext<GestureContext<unknown>> {
  const origin = new Map<string, unknown>();
  for (const [id, pose] of startPoses) origin.set(id as string, pose);
  const projection = poseDescriptorOf(ctx.deps.poseDescriptor);
  const gestureCtx: MutableGestureContext<GestureContext<unknown>> = {
    draggedIds: ids,
    origin,
    current: new Map(origin),
    snap: null,
    modifiers: { ...ctx.modifiers },
    pointer: pointerStateOf(ctx.world, ctx),
    view: readers.view(),
    plane: readers.plane(),
    kitSettings: readers.kitSettings,
    frames: sceneGestureFrames(scene, ctx.deps),
    offset: boundsOffset(projection),
    followerOps: (landed, label, carriedBy) => followerOpsFor(scene, new Map([...landed]
      .map(([id, parent]) => [id, parent === null ? null : pageIdOf(scene, parent as NodeId)])), label,
    carriedBy && carriedWorld(scene, projection, carriedBy)),
    admits: (parent) => childVerdict(
      scene, parent as NodeId, outermost(ids.filter((id) => scene.get(id) !== undefined), (id) => scene.get(id)?.parent ?? null), ctx.deps.canDropInto,
    ) === true,
    adapter,
    scratch: {},
  };
  return gestureCtx;
}
