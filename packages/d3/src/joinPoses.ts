import type { NodeId, Scene } from '@weasel-js/core';

export interface JoinPose<TPose> {
  from: TPose;
  joined: TPose;
  owner: object;
}

const ownersByScene = new WeakMap<object, Map<NodeId, object>>();

export function captureJoinPoses<TPose>(
  scene: Scene<unknown, string, TPose>,
  touched: readonly NodeId[],
  prior: ReadonlyMap<NodeId, TPose>,
): { poses: Map<NodeId, JoinPose<TPose>>; rollback: () => void } {
  let owners = ownersByScene.get(scene);
  if (!owners) {
    owners = new Map();
    ownersByScene.set(scene, owners);
  }
  const table = owners;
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
  return ownersByScene.get(scene)?.get(id) === pose.owner;
}

export function takeJoinPose(scene: object, id: NodeId, pose: JoinPose<unknown>): void {
  if (ownsJoinPose(scene, id, pose)) ownersByScene.get(scene)?.delete(id);
}
