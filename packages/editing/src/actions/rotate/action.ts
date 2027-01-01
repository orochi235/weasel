import { defineAction, type Action } from '@weasel-js/routing';
import type { InvocationCtx } from '@weasel-js/routing';
import { createTransformPreview, runBehaviorCancel, inPlane, selectionLayer, recordTransform, forgetTransform, withoutPageStructure } from '@weasel-js/core';
import type { NodeId, PoseHold } from '@weasel-js/core';
import { cancelQuietly } from '../../cancelQuietly';
import { abandonStart, acceptFrame, closeSnappedRun, releaseFrameAt } from '../endRun';
import { commitRotate } from './commit';
import { nextFrame } from './frame';
import { beginRotate, type RotateFrame, type RotateSession } from './session';
import { SNAP_ROLES } from '@weasel-js/core/engine';
import { rotateCursorAt } from '../../chrome/affordances/rotateCursor';

/**
 * Pointer-driven rotation of the selection, committed as one undo entry.
 *
 * A pose whose descriptor has no `withRotation`, or reports
 * `supportsRotation` false, is left alone. The first rotated node's angle
 * snaps through the `snap` dep's session — quarter turns and other nodes'
 * angles, 15 degree steps while `snap.constrain` (Shift) is held — and the
 * rest of the selection turns by the same amount. Behaviors
 * (`opts.behaviors`) then see that node's turned pose; a pose one returns
 * from `onMove` sets the rotation for the whole selection.
 */
export const rotateAction: Action = inPlane(defineAction({
  id: 'rotate',
  label: 'Rotate',
  // No default binding: a bare `{ kind: 'drag' }` makes any drag no active
  // tool claimed rotate a non-empty selection. The rotation handle binds it
  // (`selectionRotateBindings`).
  eligible: { capability: 'selection.transform' },
  modifierRoles: SNAP_ROLES,
  requires: ['operands', 'scene', 'applyOps', 'poseDescriptor', 'view', 'boundsIncludeStroke', 'drawnBoxes', 'kitSettings', 'snap', 'transformFollowers'],
  invoker: {
    timing: 'ongoing',
    start(ctx, opts) {
      const begun = beginRotate(ctx, opts);
      if (!begun) return {};
      const { session, readers } = begun;
      let frame: RotateFrame = { swept: 0, delta: 0, previews: new Map() };
      // The last move sampled, and the last whose frame was accepted; null until the first.
      let last: InvocationCtx | null = null;
      let accepted: InvocationCtx | null = null;
      const { subject, hold, preview } = openRun(ctx, session, () => frame.previews);
      const sample = (moveCtx: InvocationCtx): void => {
        last = moveCtx;
        const next = acceptFrame(frame, { gctx: session.gestureCtx, key: 'current' }, moveCtx, () => nextFrame(session, readers, moveCtx, frame.swept), (f) => f.previews);
        if (next !== frame) accepted = moveCtx;
        frame = next;
        preview.publish(hold.set);
      };
      return {
        kind: 'rotate',
        cursor: () => {
          const scale = ctx.deps.view?.get().scale;
          return scale ? rotateCursorAt(session.turn.pivot, (last ?? ctx).world, scale) : undefined;
        },
        onMove: sample,
        onEnd(endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
          let committed = false;
          // Whether the behaviors were told the gesture ended, by onEnd or onCancel.
          let told = false;
          try {
            const at = reason === 'commit' ? releaseFrameAt({ press: ctx, tried: last, accepted }, endCtx) : null;
            if (at) sample(at);
            told = true;
            if (reason === 'commit') {
              const commit = commitRotate(session, frame);
              committed = commit.committed;
              if (commit.own) {
                recordTransform(session.scene, { kind: 'rotate', angle: frame.delta, pivot: session.pivot }, subject);
              } else if (committed) forgetTransform(session.scene);
            } else runBehaviorCancel(session.behaviors, session.gestureCtx);
          } catch (err) {
            // A release whose last frame threw cancels the behaviors, so what they started ends with the gesture.
            if (!told) cancelQuietly(session.behaviors, session.gestureCtx);
            throw err;
          } finally {
            closeSnappedRun(session.snap, { hold, previews: frame.previews, behaviors: session.behaviors, ctx: session.gestureCtx, lifecycle: session.lifecycle }, committed);
          }
        },
        previewIds: preview.previewIds,
        previewData: preview.previewData,
        previewAdds: preview.previewAdds,
        previewRemoves: preview.previewRemoves,
      };
    },
  },
  enabled: () => true,
}), selectionLayer);

/** What a begun rotate holds open until it ends, its `onRunStart` fired. */
function openRun(ctx: InvocationCtx, session: RotateSession, previews: () => Map<NodeId, unknown>) {
  let hold: PoseHold<unknown> | undefined;
  try {
    const subject = [...withoutPageStructure(session.scene, ctx.deps.operands?.get() ?? [])] as string[];
    hold = session.scene.overrides.hold();
    const preview = createTransformPreview(ctx.deps, session.scene, previews);
    session.lifecycle.start(session.gestureCtx.draggedIds);
    return { subject, hold, preview };
  } catch (err) {
    abandonStart(session.snap, { hold, behaviors: session.behaviors, ctx: session.gestureCtx, lifecycle: session.lifecycle });
    throw err;
  }
}
