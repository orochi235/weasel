import type { Action, ActionDeps, InvocationCtx, OngoingHandle, NodeId } from '@weasel-js/routing';
import { createTransformPreview, runBehaviorCancel, runBehaviorEnd, inPlane, selectionLayer, recordTransform, forgetTransform } from '@weasel-js/core';
import type { PoseHold } from '@weasel-js/core';
import type { FramedRect as Bounds } from '@weasel-js/geom';
import { cancelQuietly } from '../../cancelQuietly';
import { abandonStart, acceptFrame, closeSnappedRun, releaseFrameAt } from '../endRun';
import { anyLocked } from '../lockedWrites';
import { commitResize } from './commit';
import { nextFrame } from './frame';
import { beginResize, type ResizeFrame, type ResizeSession } from './session';
import { unitsOfBox } from './replay';
import { SNAP_ROLES } from '@weasel-js/core/engine';

/** Options for {@link createResizeAction}. */
export interface ResizeActionOptions {
  /** Runs in place of the scene commit, handed each resized node's pose at
   *  release, so a host keeping the geometry as data can store it. The scene
   *  is left as it was, and no undo entry is made. The constraints' `onEnd`
   *  runs first, with `end.answered` true and its answer ignored; when one
   *  throws, or a node the resize poses has been locked since the press,
   *  `commit` is not called. */
  commit?: (poses: ReadonlyMap<NodeId, unknown>, deps: ActionDeps) => void;
}

/**
 * Anchor-relative drag resize, committed as one batch on release. It needs
 * `InvocationCtx.drag.affordance` with a `handle:*` kind.
 *
 * The dragged corner or edge snaps through the `snap` dep's session before
 * the box is resized, held to the handle's axis, and to the box's diagonal
 * while `snap.constrain` (Shift) is held; the `snap` dep supplies every snap
 * target. The optional `resizePolicy` dep carries the constraints and
 * `expandIds`; absent, the invoker runs no constraints and `ids => ids`
 * expansion.
 */
export function createResizeAction(opts: ResizeActionOptions = {}): Action & { requires: string[] } {
  const { commit } = opts;
  return inPlane({
    id: 'resize',
    label: 'Resize',
    // No default binding: a bare `{ kind: 'drag' }` claims every drag at ambient
    // scope. The resize handles bind it (`selectionResizeBindings`).
    eligible: { capability: 'selection.transform' },
    modifierRoles: SNAP_ROLES,
    requires: [
      'operands', 'scene', 'resizePolicy', 'poseDescriptor', 'applyOps', 'geometryProjection', 'view',
      'boundsIncludeStroke', 'drawnBoxes', 'kitSettings', 'snap', 'transformFollowers',
    ],
    invoker: {
      timing: 'ongoing',
      start(ctx: InvocationCtx, _opts): OngoingHandle {
        const begun = beginResize(ctx);
        if (!begun) return {};
        const { session, readers } = begun;
        let frame: ResizeFrame = { previews: new Map() };
        // The last move sampled, and the last whose frame was accepted; null until the first.
        let last: InvocationCtx | null = null;
        let accepted: InvocationCtx | null = null;
        const { subject, hold, preview } = openRun(ctx, session, () => frame.previews);
        const sample = (moveCtx: InvocationCtx): void => {
          last = moveCtx;
          const next = acceptFrame(frame, { gctx: session.gestureCtx, key: 'currentBox' }, moveCtx, () => nextFrame(session, readers, moveCtx), (f) => f.previews);
          if (next !== frame) accepted = moveCtx;
          frame = next;
          preview.publish(hold.set);
        };
        return {
          kind: 'resize',
          autoPan: true,
          onMove(moveCtx: InvocationCtx): void {
            if (moveCtx.drag) sample(moveCtx);
          },
          onEnd(endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
            let committed = false;
            // Whether the constraints were told the gesture ended, by onEnd or onCancel.
            let told = false;
            try {
              const at = reason === 'commit' ? releaseFrameAt({ press: ctx, tried: last, accepted }, endCtx) : null;
              if (at) sample(at);
              told = true;
              if (reason === 'commit' && commit !== undefined) {
                runBehaviorEnd(session.constraints, session.gestureCtx);
                if (frame.previews.size > 0 && !anyLocked(session.scene, [...frame.previews.keys()])) {
                  commit(new Map(frame.previews), ctx.deps);
                  committed = true;
                  // The host stored the geometry, so the scene has no box a repeat could scale again.
                  forgetTransform(session.scene);
                }
              } else if (reason === 'commit') {
                const landed = commitResize(session, frame);
                committed = landed !== 'none';
                if (landed === 'box' && frame.proposed && reopens(session.box.bounds, frame.proposed)) {
                  // A repeat scales the box, and no scale of a flat axis reopens it.
                  forgetTransform(session.scene);
                } else if (landed === 'box' && frame.proposed) {
                  const to = unitsOfBox(session.box.bounds, frame.proposed);
                  recordTransform(session.scene, { kind: 'scale', to, anchor: session.box.anchor, ...(frame.aspect ? { aspect: true } : {}) }, subject);
                } else if (landed === 'constraint') {
                  // What landed is the constraint's, which no box repeats.
                  forgetTransform(session.scene);
                }
              } else runBehaviorCancel(session.constraints, session.gestureCtx);
            } catch (err) {
              // A release whose last frame threw cancels the constraints, so what they started ends with the gesture.
              if (!told) cancelQuietly(session.constraints, session.gestureCtx);
              throw err;
            } finally {
              closeSnappedRun(session.snap, { hold, previews: frame.previews, behaviors: session.constraints, ctx: session.gestureCtx, lifecycle: session.lifecycle }, committed);
            }
          },
          previewIds: preview.previewIds,
          previewData: preview.previewData,
          previewAdds: preview.previewAdds,
          previewRemoves: preview.previewRemoves,
        };
      },
    },
    /**
     * Always enabled: the dispatcher treats anything `!== true` as "skip and
     * try the next match", so a disabled reason here makes the resize binding
     * silently lose to lower-specificity matches (e.g. ambient `insertAction`).
     */
    enabled: () => true,
  }, selectionLayer);
}

/** Whether `to` has an extent on an axis where `from` is flat. */
function reopens(from: Bounds, to: Bounds): boolean {
  return (from.width === 0 && to.width !== 0) || (from.height === 0 && to.height !== 0);
}

/** What a begun resize holds open until it ends, its `onRunStart` fired. */
function openRun(ctx: InvocationCtx, session: ResizeSession, previews: () => Map<NodeId, unknown>) {
  let hold: PoseHold<unknown> | undefined;
  try {
    const subject = [...(ctx.deps.operands?.get() ?? [])] as string[];
    hold = session.scene.overrides.hold();
    const preview = createTransformPreview(ctx.deps, session.scene, previews, session.box.anchor);
    session.lifecycle.start(session.writeIds as readonly string[]);
    return { subject, hold, preview };
  } catch (err) {
    abandonStart(session.snap, { hold, behaviors: session.constraints, ctx: session.gestureCtx, lifecycle: session.lifecycle });
    throw err;
  }
}

/** The resize that commits to the scene. */
export const resizeAction = createResizeAction();
