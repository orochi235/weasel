import type { Scene } from '../../core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { composeWorldPose, rebaseLocalPose, type PoseAdapter, type PoseComposition } from '../../core/scene/posing/composePose';
import { scenePoseAdapter } from '../../core/scene/store/scenePoseAdapter';

/** The part of a scene a rig reads: its nodes, and how a container's pose carries what is in it. */
export interface RigNodeSource<TPose> {
  get(id: NodeId): { pose: TPose; parent: NodeId | null; data?: unknown } | undefined;
  childrenOf(id: NodeId): readonly NodeId[];
  readonly composition: PoseComposition<TPose>;
}

/** World reads and stored writes for the nodes a rig moves. */
export interface RigFrames<TPose> {
  /** `id`'s document pose in the scene's space. */
  world(id: NodeId): TPose;
  /** Start a frame: forget where `stored` put each container in the last one. */
  begin(): void;
  /** `pose`, in the scene's space, as `id` stores it: in the frame of the container above it, taken where
   *  this frame put that container if the rig moves it too, so containers go first. `null` under a container
   *  flattened to nothing, where no stored pose reaches `pose`. */
  stored(id: NodeId, pose: TPose): TPose | null;
}

/** {@link RigFrames} over the document, not what is shown: a gesture moving a container above the rig carries
 *  the rig along instead of being undone by it. */
export function rigFrames<TPose>(scene: RigNodeSource<TPose>): RigFrames<TPose> {
  const { compose, decompose } = scene.composition;
  const document = scenePoseAdapter(scene as unknown as Scene<unknown, string, unknown>) as PoseAdapter<TPose>;
  const put = new Map<string, TPose>();
  const moved: PoseAdapter<TPose> = { ...document, getPose: (id) => put.get(id) ?? document.getPose(id) };
  return {
    world: (id) => composeWorldPose(document, id, compose),
    begin: () => put.clear(),
    stored(id, pose) {
      const at = rebaseLocalPose(moved, pose, document.getParent(id), compose, decompose);
      if (at !== null) put.set(id, at);
      return at;
    },
  };
}

/** How many containers `id` is under. */
function depthOf(scene: Pick<RigNodeSource<unknown>, 'get'>, id: NodeId): number {
  let depth = 0;
  for (let at = scene.get(id)?.parent ?? null; at !== null; at = scene.get(at)?.parent ?? null) depth++;
  return depth;
}

/** What puts `members` in the order {@link RigFrames.stored} needs, a container ahead of the nodes in it, as the tree
 *  now stands. Asked every frame, it sorts only once a member has moved to another depth. */
export function containersFirst(scene: Pick<RigNodeSource<unknown>, 'get'>, members: { node: NodeId }[]): () => void {
  const depths = new Map<NodeId, number>();
  return () => {
    let moved = false;
    for (const { node } of members) {
      const depth = depthOf(scene, node);
      if (depths.get(node) === depth) continue;
      depths.set(node, depth);
      moved = true;
    }
    if (moved) members.sort((a, b) => depths.get(a.node)! - depths.get(b.node)!);
  };
}
