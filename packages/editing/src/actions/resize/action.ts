import type { Action, ActionDeps, InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import type { NodeId } from '@weasel-js/core';
import { createTransformPreview, finiteFrame, closeRun, runBehaviorCancel, runBehaviorSettled, inPlane, selectionLayer, recordTransform, forgetTransform } from '@weasel-js/core';
import type { PoseHold } from '@weasel-js/core';
import { commitResize } from './commit';
import { nextFrame } from './frame';
import { beginResize, type ResizeFrame, type ResizeSession } from './session';
import { unitsOfBox } from './replay';
import { SNAP_ROLES } from '@weasel-js/core/engine';

/** Options for {@link createResizeAction}. */
export interface ResizeActionOptions {
  /** Runs in place of the scene commit, handed each resized node's pose at
   *  release, so a host keeping the geometry as data can store it. The scene
   *  is left as it was, and no undo entry is made; the constraints' `onEnd`
   *  answers are not asked for. */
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
    eligible: { capability: 'transforms-selection' },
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
        // The last move sampled; null until the first.
        let last: InvocationCtx | null = null;
        const { subject, hold, preview } = openRun(ctx, session, () => frame.previews);
        const sample = (moveCtx: InvocationCtx): void => {
          last = moveCtx;
          const accepted = session.gestureCtx.current;
          const next = finiteFrame(frame, moveCtx, () => nextFrame(session, readers, moveCtx), (f) => f.previews);
          // A frame refused as nonfinite leaves the constraints reading the box the last one accepted.
          if (next === frame) session.gestureCtx.current = accepted;
          frame = next;
          hold.set(preview.poses());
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
              // A release past the last move, or with other modifiers held, gets a frame of its own, so the box
              // lands where and as it let go.
              if (reason === 'commit' && endCtx.drag && releaseMoved(last ?? ctx, endCtx, last !== null)) sample(endCtx);
              told = true;
              if (reason === 'commit' && commit !== undefined) {
                if (frame.previews.size > 0) {
                  commit(new Map(frame.previews), ctx.deps);
                  committed = true;
                  // The host stored the geometry, so the scene has no box a repeat could scale again.
                  forgetTransform(session.scene);
                }
              } else if (reason === 'commit') {
                const landed = commitResize(session, frame);
                committed = landed !== 'none';
                if (landed === 'box' && frame.proposed) {
                  const to = unitsOfBox(session.box.bounds, frame.proposed);
                  recordTransform(session.scene, { kind: 'scale', to, anchor: session.box.anchor, ...(frame.aspect ? { aspect: true } : {}) }, subject);
                } else if (landed === 'constraint') {
                  // What landed is the constraint's, which no box repeats.
                  forgetTransform(session.scene);
                }
              } else runBehaviorCancel(session.constraints, session.gestureCtx);
            } catch (err) {
              // A release whose last frame threw cancels the constraints, so what they started ends with the gesture.
              if (!told) cancelQuietly(session);
              throw err;
            } finally {
              try {
                session.snap.end();
              } finally {
                closeRun({ hold, previews: frame.previews, behaviors: session.constraints, ctx: session.gestureCtx, lifecycle: session.lifecycle }, committed);
              }
            }
          },
          previewIds: preview.previewIds,
          previewData: preview.previewData,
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

/** Whether a release at `end` differs from the frame `last` sampled: by its point, or, once a move has
 *  sampled one, by its modifiers. */
function releaseMoved(last: InvocationCtx, end: InvocationCtx, sampled: boolean): boolean {
  if (end.world.x !== last.world.x || end.world.y !== last.world.y) return true;
  const a = last.modifiers;
  const b = end.modifiers;
  return sampled && (a.alt !== b.alt || a.shift !== b.shift || a.meta !== b.meta || a.ctrl !== b.ctrl);
}

/** Cancels the constraints while another error is already on its way out, which wins over theirs. */
function cancelQuietly(session: ResizeSession): void {
  try {
    runBehaviorCancel(session.constraints, session.gestureCtx);
  } catch { /* the error that closed the gesture is the one reported */ }
}

/** What a begun resize holds open until it ends, its `onRunStart` fired. */
function openRun(ctx: InvocationCtx, session: ResizeSession, previews: () => Map<NodeId, unknown>) {
  let hold: PoseHold<unknown> | undefined;
  try {
    const subject = [...(ctx.deps.operands?.get() ?? [])] as string[];
    hold = session.scene.overrides.hold();
    const preview = createTransformPreview(ctx.deps, session.scene, previews);
    session.lifecycle.start(session.writeIds as readonly string[]);
    return { subject, hold, preview };
  } catch (err) {
    abandonStart(session, hold);
    throw err;
  }
}

/** Closes a resize whose start threw after the press began it, with no handle yet to close it by: as a cancel
 *  would, every step running whatever the one before it throws. The start's own error is the one reported. */
function abandonStart(session: ResizeSession, hold: PoseHold<unknown> | undefined): void {
  const steps = [
    () => session.snap.end(),
    () => runBehaviorCancel(session.constraints, session.gestureCtx),
    () => hold?.drop(),
    () => runBehaviorSettled(session.constraints, session.gestureCtx, false),
    () => session.lifecycle.end(false),
  ];
  for (const step of steps) {
    try {
      step();
    } catch { /* as above */ }
  }
}

/** The resize that commits to the scene. */
export const resizeAction = createResizeAction();
