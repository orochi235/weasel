import type { Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { createPart } from '@weasel-js/registry';

export interface JoinPose<TPose> {
  from: TPose;
  joined: TPose;
  owner: object;
}

const ownersOf = createPart((_scene: object) => new Map<NodeId, object>());

export function captureJoinPoses<TPose>(
  scene: Scene<unknown, string, TPose>,
  touched: readonly NodeId[],
  prior: ReadonlyMap<NodeId, TPose>,
): { poses: Map<NodeId, JoinPose<TPose>>; rollback: () => void } {
  const table = ownersOf(scene);
  const owner = {};
  const poses = new Map<NodeId, JoinPose<TPose>>();
  const previous = new Map<NodeId, object>();
  for (const id of touched) {
    const old = table.get(id);
    if (old) previous.set(id, old);
    const from = prior.get(id);
    const joined = scene.get(id)?.pose;
    if (from !== undefined && joined !== undefined && from !== joined) {
      poses.set(id, { from, joined, owner });
      table.set(id, owner);
    } else {
      table.delete(id);
    }
  }
  return {
    poses,
    rollback() {
      for (const id of touched) {
        if (table.get(id) !== (poses.has(id) ? owner : undefined)) continue;
        const old = previous.get(id);
        if (old) table.set(id, old);
        else table.delete(id);
      }
    },
  };
}

export function ownsJoinPose(scene: object, id: NodeId, pose: JoinPose<unknown>): boolean {
  return ownersOf(scene).get(id) === pose.owner;
}

/** Use up `pose` for node `id`; the answer gives it back, unless a later join has posed the node. */
export function takeJoinPose(scene: object, id: NodeId, pose: JoinPose<unknown>): () => void {
  const table = ownersOf(scene);
  if (!ownsJoinPose(scene, id, pose)) return () => {};
  table.delete(id);
  return () => {
    if (!table.has(id)) table.set(id, pose.owner);
  };
}
