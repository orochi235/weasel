import { type RectPose, type Scene } from '@weasel-js/core';
import { defineAction, type NodeId } from '@weasel-js/routing';

/** The `scene` dep erases the scene's types; Stoat's poses are rects, so the action casts it back. */
type MovedScene = Scene<unknown, string, RectPose>;

/** Drags the selection by the pointer's travel. While the drag runs, the handle proposes each node's pose as a
 *  preview and writes nothing; letting go writes every pose in one batch, one undo entry, and a cancel writes none.
 *  It adds the world delta to the pose each node stores, which is right only for a node whose parent is not turned. */
export const moveBoxesAction = defineAction({
  id: 'stoat.move',
  label: 'Move',
  defaultBinding: [{ spec: { kind: 'drag', target: 'selected-body' }, opts: { id: 'stoat.move.drag' } }],
  requires: ['scene', 'operands'],
  invoker: {
    timing: 'ongoing',
    start(ctx) {
      // Deps arrive with `start` only: `onMove` and `onEnd` get an empty bag, so the handle keeps what it reads.
      const scene = ctx.deps.scene as MovedScene | undefined;
      const ids = ctx.deps.operands?.get() ?? [];
      // An empty handle declines the drag, and the dispatcher offers it to the next binding.
      if (!scene || ids.length === 0) return {};
      // Where each node stood at the press: every frame's poses are worked out from these, never from the last frame.
      const from = new Map<NodeId, RectPose>();
      for (const id of ids) from.set(id, scene.get(id)!.pose);
      let delta = { x: 0, y: 0 };
      const movedPose = (id: NodeId): RectPose => {
        const pose = from.get(id)!;
        return { ...pose, x: pose.x + delta.x, y: pose.y + delta.y };
      };
      return {
        kind: 'move',
        // A release the page never saw (`unseenRelease`) reports where the pointer came back, not where it was let
        // go, on the end and on the move fed just before it, so the drag keeps the travel it last held.
        onMove(move) {
          if (move.drag && !move.unseenRelease) delta = move.drag.delta;
        },
        previewIds: () => ids,
        previewPose: (id) => (from.has(id as NodeId) ? movedPose(id as NodeId) : null),
        onEnd(end, reason) {
          if (reason === 'cancel') return;
          if (end.drag && !end.unseenRelease) delta = end.drag.delta;
          scene.batch('Move', () => {
            for (const id of ids) scene.setPose(id, movedPose(id));
          });
        },
      };
    },
  },
});
