import { defineAction, type Action } from '@weasel-js/routing';
import { createEmitter } from '@weasel-js/registry';
import type { InvocationCtx } from '@weasel-js/routing';
import { createTransformPreview, finiteFrame, closeRun, runBehaviorCancel, inPlane, selectionLayer, recordTransform, forgetTransform } from '@weasel-js/core';
import { beginMove, type MoveFrame, type MoveSession } from './session';
import type { ReparentOnDrop } from '@weasel-js/core';
import { nextFrame } from './frame';
import { selectPressedBody } from './selectPressedBody';
import { commitMove } from './commit';
import { SNAP_ROLES } from '@weasel-js/core/engine';
import type {} from '@weasel-js/core';
export type { ReparentOnDrop };

/**
 * Drag-translates the selection.
 *
 * Each frame's poses go to the scene's ephemeral override table, not the
 * document: `Scene.setPose` records an undo entry per call, and the overrides
 * are what let a node deriving its geometry from a dragged one follow the
 * drag. Release commits one batch — at most one undo entry, none when the
 * binding's params make it transient — and cancel drops the overrides.
 *
 * Behaviors from the binding's `opts.behaviors` fold into each frame; on
 * release the first non-`undefined` answer wins (`Op[]` commits, `null`
 * aborts). `beginMove` appends the action's own: a layout drop, a page drop
 * in a paged scene, and reparent-on-drop.
 */
export const moveAction: Action = inPlane(defineAction({
  id: 'move',
  label: 'Move',
  // No hover `cursor`: pointing at a node shouldn't preemptively promise a move.
  activeCursor: 'move',
  // Ambient default targets `selected-body`, not a bare `{ kind: 'drag' }`,
  // which catches every drag in ambient scope and bleeds the move into
  // drawing-tool gestures wherever the higher-priority active match falls
  // through.
  defaultBinding: [{ spec: { kind: 'drag', target: 'selected-body' }, opts: { id: 'move.drag' } }],
  eligible: { capability: 'transforms-selection' },
  modifierRoles: SNAP_ROLES,
  requires: ['operands', 'scene', 'poseDescriptor', 'layout', 'applyOps', 'geometryProjection', 'nodeAtPoint', 'canDropInto', 'canSwap', 'view', 'boundsIncludeStroke', 'drawnBoxes', 'kitSettings', 'snap', 'transformFollowers', 'hitAt', 'selection', 'enteredGroup'],
  invoker: {
    timing: 'ongoing',
    start(ctx, opts) {
      const restore = selectPressedBody(ctx);
      let frame: MoveFrame = { delta: { dx: 0, dy: 0 }, previews: new Map(), opaque: new Set(), overlays: [] };
      const begun = beginMove(ctx, opts, () => frame);
      if (!begun) { restore(); return {}; }
      const { session, readers } = begun;
      const subject = [...(ctx.deps.operands?.get() ?? [])] as string[];
      const hold = session.scene.overrides.hold();
      const preview = createTransformPreview(ctx.deps, session.scene, () => frame.previews);
      // Whether a move came since the press.
      let engaged = false;
      // Where the last frame accepted put the pointer, and its move; null until one is accepted.
      let at: { x: number; y: number } | null = null;
      // Where the last frame was tried, accepted or not: a release there runs no frame again.
      let tried: { x: number; y: number } | null = null;
      let lastMove: InvocationCtx | null = null;
      const shown = createEmitter();
      const show = (moveCtx: InvocationCtx): void => {
        tried = moveCtx.world;
        const next = finiteFrame(frame, moveCtx, () => nextFrame(session, readers, moveCtx), (f) => f.previews);
        if (next !== frame) {
          at = moveCtx.world;
          lastMove = moveCtx;
        }
        frame = next;
        hold.set(preview.poses());
      };
      session.gestureCtx.refresh = () => {
        if (!lastMove) return;
        show(lastMove);
        shown.emit();
      };
      return {
        kind: 'move',
        autoPan: true,
        onMove(moveCtx: InvocationCtx): void {
          if (!moveCtx.drag) return;
          if (!engaged) session.lifecycle.start(session.ids as unknown as string[]);
          engaged = true;
          show(moveCtx);
        },
        subscribe: (changed) => shown.subscribe(changed),
        cursor: () => frame.cursor,
        onEnd(endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
          let committed = false;
          // Whether the behaviors were told the gesture ended, by onEnd or onCancel.
          let told = false;
          try {
            // A press that never moved was never a move: its behaviors
            // started, so they are canceled, not asked to commit.
            if (reason === 'commit' && engaged) {
              // A release past the last move gets a frame of its own, so every behavior judges the same point.
              if (endCtx.drag && (endCtx.world.x !== tried?.x || endCtx.world.y !== tried?.y)) show(endCtx);
              // With no frame accepted the delta is zero, so the press is where the pointer stands.
              const commit = commitMove({ session, delta: frame.delta, at: at ?? ctx.world, told: () => { told = true; } });
              committed = commit.committed;
              // A swap, a delete, or a slot or page placement moved nothing by the delta, so it cannot repeat as one.
              if (commit.translated) recordTransform(session.scene, { kind: 'translate', ...frame.delta }, subject);
              else if (committed) forgetTransform(session.scene);
            } else {
              told = true;
              runBehaviorCancel(session.behaviors, session.gestureCtx);
            }
          } catch (err) {
            // A release that threw before the behaviors heard of it cancels them, so their timers end with the gesture.
            if (!told) cancelQuietly(session);
            throw err;
          } finally {
            session.gestureCtx.refresh = undefined;
            session.snap?.end();
            // After the commit, so no frame can paint the pre-drag pose between
            // the override going away and the document catching up.
            closeRun({ hold, previews: frame.previews, behaviors: session.behaviors, ctx: session.gestureCtx, lifecycle: session.lifecycle }, committed);
          }
        },
        previewIds: preview.previewIds,
        previewData: preview.previewData,
        previewOpaqueIds: () => (frame.opaque.size === 0 ? null : frame.opaque),
        overlay: () => (frame.overlays.length === 0 ? null : frame.overlays),
      };
    },
  },
  /**
   * Always enabled: the dispatcher treats anything `!== true` as "fall
   * through to the next-best match", so a disabled reason here loses every
   * drag-on-selected-body to a lower-specificity binding (a shape tool's
   * insert drag).
   */
  enabled: () => true,
}), selectionLayer);

/** Cancels the behaviors while another error is already on its way out, which wins over theirs. */
function cancelQuietly(session: MoveSession): void {
  try {
    runBehaviorCancel(session.behaviors, session.gestureCtx);
  } catch {
    // The error that closed the gesture is the one reported.
  }
}
