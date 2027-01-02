import { defineAction, type Action } from '@weasel-js/routing';
import { createEmitter } from '@weasel-js/registry';
import type { InvocationCtx, NodeId } from '@weasel-js/routing';
import { createTransformPreview, runBehaviorCancel, inPlane, selectionLayer, captureTransformStart, recordTransform, forgetTransform } from '@weasel-js/core';
import { cancelQuietly } from '../../cancelQuietly';
import { abandonStart, acceptFrame, closeSnappedRun, releaseFrameAt } from '../endRun';
import { beginMove, UNMOVED, type MoveFrame, type MoveSession } from './session';
import type { PoseHold, ReparentOnDrop } from '@weasel-js/core';
import { nextFrame } from './frame';
import { worldLeadOf } from './delta';
import { onPressedBody } from './selectPressedBody';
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
 * aborts). `beginMove` appends the action's own: a swap when the `swapOnDrop`
 * param turns one on, a layout drop, a page drop in a paged scene, and
 * reparent-on-drop.
 */
// The pressed body is selected outside the plane seam, so its hit test reads the press in the camera's world and the
// plane is picked from the selection it leaves.
export const moveAction: Action = onPressedBody(inPlane(defineAction({
  id: 'move',
  label: 'Move',
  // No hover `cursor`: pointing at a node shouldn't preemptively promise a move.
  activeCursor: 'move',
  // Ambient default targets `selected-body`, not a bare `{ kind: 'drag' }`,
  // which catches every drag in ambient scope and bleeds the move into
  // drawing-tool gestures wherever the higher-priority active match falls
  // through.
  defaultBinding: [{ spec: { kind: 'drag', target: 'selected-body' }, opts: { id: 'move.drag' } }],
  eligible: { capability: 'selection.transform' },
  modifierRoles: SNAP_ROLES,
  requires: ['operands', 'scene', 'poseDescriptor', 'layout', 'applyOps', 'geometryProjection', 'nodeAtPoint', 'canDropInto', 'canSwap', 'view', 'boundsIncludeStroke', 'drawnBoxes', 'kitSettings', 'snap', 'transformFollowers', 'hitAt', 'selection', 'enteredGroup'],
  invoker: {
    timing: 'ongoing',
    // A start that goes nowhere answers an empty handle, so the drag passes on and `onPressedBody` puts the selection back.
    start: (ctx, opts) => (() => {
        let frame: MoveFrame = { delta: UNMOVED, dragged: false, previews: new Map(), holders: new Set(), opaque: new Set(), overlays: [] };
        // How many frames were tried, a refused or throwing one included.
        let tries = 0;
        const begun = beginMove(ctx, opts, { frame: () => frame, tries: () => tries });
        if (!begun) return null;
        const { session, readers } = begun;
        const { subject, hold, preview } = openRun(ctx, session, () => frame.previews);
        // Whether a move came since the press.
        let engaged = false;
        // Set as the drag ends, which a consumer's callback can do from inside a move: nothing is published after.
        let ended = false;
        // Where the last frame accepted put the pointer, and its move; null until one is accepted.
        let at: { x: number; y: number } | null = null;
        // The move the last frame was tried for, accepted or not: a release there runs no frame again.
        let tried: InvocationCtx | null = null;
        let lastMove: InvocationCtx | null = null;
        const shown = createEmitter();
        const show = (moveCtx: InvocationCtx): void => {
          tried = moveCtx;
          tries += 1;
          const next = acceptFrame(frame, { gctx: session.gestureCtx, key: 'current' }, moveCtx, () => nextFrame(session, readers, moveCtx), (f) => f.previews);
          if (next !== frame) {
            at = moveCtx.world;
            lastMove = moveCtx;
          }
          if (ended) return;
          frame = next;
          preview.publish(hold.set);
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
            if (ended) return;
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
                const last = releaseFrameAt({ press: ctx, tried, accepted: lastMove }, endCtx);
                if (last) show(last);
                // With no frame accepted the delta is zero, so the press is where the pointer stands.
                const before = captureTransformStart(session.scene, subject);
                const commit = commitMove({ session, delta: frame.delta, at: at ?? ctx.world, told: () => { told = true; } });
                committed = commit.committed;
                // A swap, a delete, or a slot or page placement moved nothing by the delta, so it cannot repeat as one.
                if (commit.translated) {
                  const { dx, dy } = frame.delta;
                  const lead = worldLeadOf(session, dx, dy);
                  recordTransform(session.scene, { kind: 'translate', dx, dy, ...(lead ? { lead } : {}) }, subject, ctx.deps, before);
                }
                else if (committed) forgetTransform(session.scene);
              } else {
                told = true;
                runBehaviorCancel(session.behaviors, session.gestureCtx);
              }
            } catch (err) {
              // A release that threw before the behaviors heard of it cancels them, so their timers end with the gesture.
              if (!told) cancelQuietly(session.behaviors, session.gestureCtx);
              throw err;
            } finally {
              ended = true;
              session.gestureCtx.refresh = undefined;
              // After the commit, so no frame can paint the pre-drag pose between
              // the override going away and the document catching up.
              closeSnappedRun(session.snap, { hold, previews: frame.previews, behaviors: session.behaviors, ctx: session.gestureCtx, lifecycle: session.lifecycle }, committed);
            }
          },
          previewIds: () => (frame.holders.size === 0 ? preview.previewIds()
            : [...preview.previewIds()].filter((id) => !frame.holders.has(id as NodeId))),
          previewData: preview.previewData,
          previewAdds: preview.previewAdds,
          previewRemoves: preview.previewRemoves,
          previewOpaqueIds: () => (frame.opaque.size === 0 ? null : frame.opaque),
          overlay: () => (frame.overlays.length === 0 ? null : frame.overlays),
        };
    })() ?? {},
  },
  /**
   * Always enabled: the dispatcher treats anything `!== true` as "fall
   * through to the next-best match", so a disabled reason here loses every
   * drag-on-selected-body to a lower-specificity binding (a shape tool's
   * insert drag).
   */
  enabled: () => true,
}), selectionLayer));

/** What a begun move holds open until it ends. */
function openRun(ctx: InvocationCtx, session: MoveSession, previews: () => Map<NodeId, unknown>) {
  let hold: PoseHold<unknown> | undefined;
  try {
    const subject = [...(ctx.deps.operands?.get() ?? [])] as string[];
    hold = session.scene.overrides.hold();
    return { subject, hold, preview: createTransformPreview(ctx.deps, session.scene, previews) };
  } catch (err) {
    abandonStart(session.snap, { hold, behaviors: session.behaviors, ctx: session.gestureCtx, lifecycle: session.lifecycle });
    throw err;
  }
}
