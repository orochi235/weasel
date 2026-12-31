import type { Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { PoseDescriptor, ReflowTransition } from '@weasel-js/core/engine';
import { documentPose, planeToPlane, poseDescriptorForNode, scenePoseFrame } from '@weasel-js/core/engine';
import { carryPose, planeOf, runEvery } from '@weasel-js/core';
import { outermostFirst } from '../../resize/held';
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

/** Settle `id`, or stop showing it anywhere else when the transition cannot, so no failed glide keeps its override. */
function settleOrStop(reflow: ReflowTransition, id: NodeId, ...opts: [] | [{ from: unknown }]): void {
  try {
    reflow.settle(id as string, ...opts);
  } catch (err) {
    reflow.stop(id as string);
    throw err;
  }
}

/** Settle every one of `ids`, one that throws included, then rethrow the first error. */
export function settleAll(reflow: ReflowTransition, ids: Iterable<NodeId>): void {
  runEvery(ids, (id) => settleOrStop(reflow, id));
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
  const done = [...gliding].filter((id) => !targets.has(id));
  for (const id of done) gliding.delete(id);
  runEvery(done, (id) => (holders.has(id) ? reflow.stop(id as string) : settleOrStop(reflow, id)));
}

/** Where a dragged id was shown when the gesture ended: that pose in world, in
 *  the plane of the layer it was on then. */
export interface Released {
  world: unknown;
  layer: string;
}

export function releasedPoses(session: MoveSession, previews: ReadonlyMap<NodeId, unknown>): Map<NodeId, Released> {
  const out = new Map<NodeId, Released>();
  const { scene } = session;
  // A dragged frame is shown at its preview, and what it holds with it.
  const shown = scenePoseFrame(scene, previews);
  for (const id of session.startPoses.keys()) {
    const node = scene.get(id);
    // One a dragged frame carries glides with it.
    if (!previews.has(id) || node === undefined || session.carried.has(id)) continue;
    out.set(id, { world: shown.world(id), layer: node.layer });
  }
  return out;
}

/** The transition that lands `id`: the one that caught it while that still shows it, else `live`, the canvas's now. */
function landerOf(session: MoveSession, live: ReflowTransition | null, id: NodeId): ReflowTransition | null {
  const { catcher } = session;
  return catcher !== null && session.caught.has(id) && catcher.poseOf(id as string) !== undefined ? catcher : live;
}

/** Hand every dragged id to its reflow transition to glide from where it was
 *  let go onto the pose the document now holds, that release pose carried into
 *  the plane of the layer it landed on and stored in the frame it landed in,
 *  whichever parent that is, where that frame is shown as its own glide starts. An id caught mid-glide that never moved resumes
 *  settling from where it was held. One that throws does not stop the rest; its
 *  error is rethrown after. */
export function landReleased(
  session: MoveSession,
  live: ReflowTransition | null,
  released: Map<NodeId, Released>,
): void {
  const { scene } = session;
  const startsAt = new Map<NodeId, unknown>();
  const shown = scenePoseFrame(scene, startsAt);
  runEvery(outermostFirst(shown, [...session.startPoses.keys()]), (id) => {
    const reflow = landerOf(session, live, id);
    if (reflow === null) return;
    const r = released.get(id);
    if (!r) {
      if (session.caught.has(id)) settleOrStop(reflow, id);
      return;
    }
    const node = scene.get(id);
    if (node === undefined) return settleOrStop(reflow, id);
    const world = node.layer === r.layer ? r.world
      : carryPose(session.descriptorOf(id), r.world, planeToPlane(planeOf(session.view, r.layer), planeOf(session.view, node.layer)));
    const from = shown.localUnder(node.parent ?? null, world);
    if (from === null) return settleOrStop(reflow, id);
    startsAt.set(id, from);
    settleOrStop(reflow, id, { from });
  });
}
