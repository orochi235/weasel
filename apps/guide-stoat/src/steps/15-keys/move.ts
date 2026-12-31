import { scenePoseFrame, targetTransformOf, worldDeltaToLocal, type RectPose, type Scene } from '@weasel-js/core';
import { defineAction, type NodeId } from '@weasel-js/routing';

/** The `scene` dep erases the scene's types; Stoat's poses are rects, so the action casts it back. */
type MovedScene = Scene<unknown, string, RectPose>;

/** Drags the selection by the pointer's travel. While the drag runs, the handle proposes each node's pose as a
 *  preview and writes nothing; letting go writes every pose in one batch, one undo entry, and a cancel writes none. */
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
      // The node each id named at the press: an undo or a load can put another node under the same id.
      const pressed = new Map<string, number | undefined>(ids.map((id) => [id, scene.incarnation(id)]));
      let delta = { x: 0, y: 0 };
      // Worked out from the scene as it is now, so an edit made mid-drag stands, and a node removed, locked, or hidden
      // since the press stays where it is.
      const movedPose = (id: string): RectPose | null => {
        const incarnation = pressed.get(id);
        if (incarnation === undefined || scene.incarnation(id as NodeId) !== incarnation) return null;
        if (scene.isLocked(id as NodeId) || scene.isHidden(id as NodeId)) return null;
        const local = worldDeltaToLocal(targetTransformOf(scenePoseFrame(scene).parentWorld(id as NodeId)), delta.x, delta.y);
        if (!local) return null;
        const pose = scene.get(id as NodeId)!.pose;
        return { ...pose, x: pose.x + local.x, y: pose.y + local.y };
      };
      if (ids.every((id) => movedPose(id) === null)) return {};
      return {
        kind: 'move',
        // A release the page never saw (`unseenRelease`) reports where the pointer came back, not where it was let
        // go, on the end and on the move fed just before it, so the drag keeps the travel it last held.
        onMove(move) {
          if (move.drag && !move.unseenRelease) delta = move.drag.delta;
        },
        previewIds: () => ids.filter((id) => movedPose(id) !== null),
        previewPose: movedPose,
        onEnd(end, reason) {
          if (reason === 'cancel') return;
          if (end.drag && !end.unseenRelease) delta = end.drag.delta;
          const moved = ids.flatMap((id) => {
            const pose = movedPose(id);
            return pose ? [{ id, pose }] : [];
          });
          if (moved.length === 0) return;
          scene.batch('Move', () => {
            for (const { id, pose } of moved) scene.setPose(id, pose);
          });
        },
      };
    },
  },
});
