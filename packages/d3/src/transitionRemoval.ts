import type { Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { registerRemoval } from './pendingRemovals';

/** A transition's `.remove()`: each node it deletes once the transition ends on it. */
export interface StageRemoval {
  /** Register every node's pending removal, once. */
  arm(): void;
  /** Give up the pending removal of `id`. */
  release(id: NodeId): void;
  releaseAll(): void;
}

/** How a removal reaches the transition it belongs to. */
export interface RemovalHooks {
  /** Stop item `i` through the whole chain, as a later join reclaiming its node does. */
  cancelItem(i: number): void;
  whenItemDone(i: number, fn: () => void): void;
  /** Whether item `i` was interrupted or lost, so it is never removed. */
  dropped(i: number): boolean;
  /** Whether item `i`'s node is still the one the transition was made on. */
  present(i: number): boolean;
}

export function createStageRemoval<TPose>(
  scene: Scene<unknown, string, TPose>,
  ids: readonly NodeId[],
  hooks: RemovalHooks,
): StageRemoval {
  let armed = false;
  const releases: Array<[NodeId, () => void]> = [];
  return {
    arm() {
      if (armed) return;
      armed = true;
      ids.forEach((id, i) => {
        if (hooks.dropped(i)) return;
        const release = registerRemoval(scene, id, () => hooks.cancelItem(i));
        releases.push([id, release]);
        hooks.whenItemDone(i, () => {
          if (release() && hooks.present(i)) removeOrWarn(scene, id);
        });
      });
    },
    release(id) {
      releases.find(([held]) => held === id)?.[1]();
    },
    releaseAll() {
      for (const [, release] of releases) release();
      releases.length = 0;
    },
  };
}

/** Delete `id`, as an undoable edit. A delete the scene refuses (its layer is locked) leaves the
 *  node where it stands, reported rather than thrown into the frame that ended the transition. */
function removeOrWarn<TPose>(scene: Scene<unknown, string, TPose>, id: NodeId): void {
  try {
    scene.remove(id);
  } catch (err) {
    console.error(`d3Bind.transition.remove: the scene refused to remove "${id}"; leaving it`, err);
  }
}
