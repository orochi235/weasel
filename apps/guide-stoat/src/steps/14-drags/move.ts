import { defineAction, type NodeId, type RectPose, type Scene } from '@weasel-js/core';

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
      const selected = new Set(ctx.deps.operands?.get());
      // An empty handle declines the drag, and the dispatcher offers it to the next binding.
      if (!scene) return {};
      const ids = [...selected].filter((id) => scene.get(id) && !scene.isLocked(id)
        && !scene.ancestorsOf(id).some((ancestor) => selected.has(ancestor)));
      if (ids.length === 0) return {};
      // Where each node stood at the press: every frame's poses are worked out from these, never from the last frame.
      const from = new Map<NodeId, RectPose>();
      const incarnations = new Map<NodeId, number | undefined>();
      for (const id of ids) {
        from.set(id, scene.get(id)!.pose);
        incarnations.set(id, scene.incarnation(id));
      }
      const canMove = (id: NodeId) => scene.get(id) && scene.incarnation(id) === incarnations.get(id)
        && !scene.isLocked(id);
      let delta = { x: 0, y: 0 };
      const movedPose = (id: NodeId): RectPose => {
        const pose = from.get(id)!;
        return { ...pose, x: pose.x + delta.x, y: pose.y + delta.y };
      };
      return {
        kind: 'move',
        onMove(move) {
          if (move.drag) delta = move.drag.delta;
        },
        previewIds: () => ids.filter(canMove),
        previewPose: (id) => (from.has(id as NodeId) ? movedPose(id as NodeId) : null),
        onEnd(end, reason) {
          if (reason === 'cancel') return;
          if (end.drag) delta = end.drag.delta;
          scene.batch('Move', () => {
            for (const id of ids.filter(canMove)) scene.setPose(id, movedPose(id));
          });
        },
      };
    },
  },
});
