import type { PoseAnimationAdapter } from '../poseHelpers';

/** Whether the node `id` names now is still in the document, as `incarnation` tells it from a later one of the same
 *  id. Always true for an adapter without one. */
export function lifetimeOf(adapter: { incarnation?(id: string): unknown }, id: string): () => boolean {
  const born = adapter.incarnation?.(id);
  return () => !adapter.incarnation || adapter.incarnation(id) === born;
}

/** `adapter` for a tween that writes each frame: it writes nothing once `alive` is false, and calls `gone` instead. */
export function writingWhile<TPose>(
  adapter: PoseAnimationAdapter<TPose>, alive: () => boolean, gone: () => void,
): PoseAnimationAdapter<TPose> {
  return {
    getPose: (id) => adapter.getPose(id),
    setPose: (id, pose) => {
      if (alive()) adapter.setPose(id, pose);
      else gone();
    },
  };
}
