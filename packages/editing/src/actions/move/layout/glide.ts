import type { NodeId, Scene } from '@weasel-js/core';
import type { PoseDescriptor, ReflowTransition } from '@weasel-js/core/engine';
import { documentPose, planeToPlane, poseDescriptorForNode, sceneViewPoseAdapter } from '@weasel-js/core/engine';
import { carryPose, composeChildFrame, frameAtOrAbove, planeOf, rebaseLocalPose } from '@weasel-js/core';
import type { MoveSession } from '../session';

/** Hold a node still gliding from an earlier reflow where it is shown. Returns
 *  how far that stands from its document pose, or null when it is not gliding. */
export function catchGliding(
  scene: Scene<unknown, string, unknown>,
  reflow: ReflowTransition | null,
  projection: PoseDescriptor<unknown>,
  id: NodeId,
): { dx: number; dy: number } | null {
  const shown = reflow?.poseOf(id as string);
  if (!reflow || shown === undefined) return null;
  reflow.glide(id as string, shown, { from: shown });
  const node = scene.get(id)!;
  const d = poseDescriptorForNode(projection, node);
  const at = d.getBounds(shown);
  const home = d.getBounds(documentPose(scene, node));
  return { dx: at.x - home.x, dy: at.y - home.y };
}

/** Every node above a dragged one that is not dragged itself. */
export function holdersOf({ scene, ids, startPoses }: Pick<MoveSession, 'scene' | 'ids' | 'startPoses'>): Set<NodeId> {
  const out = new Set<NodeId>();
  for (const id of ids) {
    for (let at = scene.get(id)?.parent ?? null; at !== null; at = scene.get(at)?.parent ?? null) if (!startPoses.has(at)) out.add(at);
  }
  return out;
}

/** Send this frame's reflow targets gliding and settle what stopped reflowing. One of `holders` goes there and back at
 *  once: what is dragged is stored in it, and is placed against it where it stands. */
export function stepGlide(
  reflow: ReflowTransition, gliding: Set<NodeId>, targets: ReadonlyMap<NodeId, unknown>, holders: ReadonlySet<NodeId>,
): void {
  for (const [id, pose] of targets) {
    reflow.glide(id as string, pose, holders.has(id) ? { from: pose } : undefined);
    gliding.add(id);
  }
  for (const id of gliding) {
    if (targets.has(id)) continue;
    if (holders.has(id)) reflow.stop(id as string);
    else reflow.settle(id as string);
    gliding.delete(id);
  }
}

/** Where a dragged id was shown when the gesture ended: that pose in world, in
 *  the plane of the layer it was on then. */
export interface Released {
  world: unknown;
  layer: string;
}

export function releasedPoses(session: MoveSession, previews: ReadonlyMap<NodeId, unknown>): Map<NodeId, Released> {
  const out = new Map<NodeId, Released>();
  const { scene, pc } = session;
  const base = sceneViewPoseAdapter(scene);
  const adapter = { ...base, getPose: (id: string) => previews.get(id as NodeId) ?? base.getPose(id) };
  for (const id of session.startPoses.keys()) {
    const local = previews.get(id);
    const node = scene.get(id);
    // One a dragged frame carries glides with it.
    if (local === undefined || node === undefined || session.carried.has(id)) continue;
    const frame = frameAtOrAbove(adapter, node.parent ?? null);
    const world = frame === null ? local : pc.compose(composeChildFrame(adapter, frame, pc.compose), local);
    out.set(id, { world, layer: node.layer });
  }
  return out;
}

/** Hand every dragged id to the reflow transition to glide from where it was
 *  let go onto the pose the document now holds, that release pose carried into
 *  the plane of the layer it landed on and stored in the frame it landed in,
 *  whichever parent that is. An id caught mid-glide that never moved resumes
 *  settling from where it was held. */
export function landReleased(
  session: MoveSession,
  reflow: ReflowTransition,
  released: Map<NodeId, Released>,
): void {
  const { scene, pc } = session;
  const adapter = sceneViewPoseAdapter(scene);
  for (const id of session.startPoses.keys()) {
    const r = released.get(id);
    if (!r) {
      if (session.caught.has(id)) reflow.settle(id as string);
      continue;
    }
    const node = scene.get(id);
    if (node === undefined) { reflow.settle(id as string); continue; }
    const world = node.layer === r.layer ? r.world
      : carryPose(session.descriptorOf(id), r.world, planeToPlane(planeOf(session.view, r.layer), planeOf(session.view, node.layer)));
    const from = rebaseLocalPose(adapter, world, node.parent ?? null, pc.compose, pc.decompose);
    if (from === null) reflow.settle(id as string);
    else reflow.settle(id as string, { from });
  }
}
