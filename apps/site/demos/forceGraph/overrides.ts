import type { PoseHold, Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';

interface Positioned { id: string; x: number; y: number }
type Pose = { x: number; y: number; width: number; height: number };
type GraphScene = Scene<{ group: number }, 'graph', Pose>;

/** The simulation's claim on the scene's overrides, and its pose buffer per node, per scene. */
const heldOf = new WeakMap<GraphScene, { hold: PoseHold<Pose>; poses: Map<NodeId, Pose> }>();

/**
 * Mirror the simulation's positions into the scene for **this frame only**.
 *
 * The frame goes out through one hold, so subscribers hear of it once, with every node in place. Each node's pose
 * buffer is mutated in place, so a settle allocates one pose per node rather than one per node per frame.
 */
export function syncGraphPoses(scene: GraphScene, nodes: readonly Positioned[], radius: number): void {
  let held = heldOf.get(scene);
  if (held === undefined) heldOf.set(scene, held = { hold: scene.overrides.hold(), poses: new Map() });
  const { hold, poses } = held;
  const frame: [NodeId, Pose][] = [];
  for (const n of nodes) {
    const id = n.id as NodeId;
    let pose = poses.get(id);
    if (pose === undefined) poses.set(id, pose = { x: 0, y: 0, width: 0, height: 0 });
    pose.x = n.x - radius;
    pose.y = n.y - radius;
    pose.width = pose.height = radius * 2;
    frame.push([id, pose]);
  }
  if (poses.size > frame.length) {
    const live = new Set(frame.map(([id]) => id));
    for (const id of poses.keys()) if (!live.has(id)) poses.delete(id);
  }
  hold.set(frame);
}

/** Promote the settled layout to document state: one undo entry, and the simulation's overrides gone, another writer's kept. */
export function bakeGraphPoses(scene: GraphScene, nodes: readonly Positioned[], radius: number): void {
  scene.batch('settle', () => {
    for (const n of nodes) {
      scene.setPose(n.id as NodeId, {
        x: n.x - radius,
        y: n.y - radius,
        width: radius * 2,
        height: radius * 2,
      });
    }
  });
  heldOf.get(scene)?.hold.drop();
  heldOf.delete(scene);
}
