import type { Action, ActionDeps, InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import type { NodeId } from '@weasel-js/core';
import { createTransformPreview, finiteFrame, closeRun, runBehaviorCancel, inPlane, selectionLayer, recordTransform, forgetTransform } from '@weasel-js/core';
import { commitResize } from './commit';
import { nextFrame } from './frame';
import { beginResize, type ResizeFrame } from './session';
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
        const subject = [...(ctx.deps.operands?.get() ?? [])] as string[];
        const hold = session.scene.overrides.hold();
        const preview = createTransformPreview(ctx.deps, session.scene, () => frame.previews);
        let frame: ResizeFrame = { previews: new Map() };
        let pointer = ctx.world;
        session.lifecycle.start(session.writeIds as readonly string[]);
        const sample = (moveCtx: InvocationCtx): void => {
          pointer = moveCtx.world;
          frame = finiteFrame(frame, moveCtx, () => nextFrame(session, readers, moveCtx), (f) => f.previews);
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
            try {
              // A release past the last move gets a frame of its own, so the box lands where it let go.
              if (reason === 'commit' && endCtx.drag && (endCtx.world.x !== pointer.x || endCtx.world.y !== pointer.y)) sample(endCtx);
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
                  recordTransform(session.scene, { kind: 'scale', to, anchor: session.box.anchor }, subject);
                } else if (landed === 'constraint') {
                  // What landed is the constraint's, which no box repeats.
                  forgetTransform(session.scene);
                }
              } else runBehaviorCancel(session.constraints, session.gestureCtx);
            } finally {
              session.snap.end();
              closeRun({ hold, previews: frame.previews, behaviors: session.constraints, ctx: session.gestureCtx, lifecycle: session.lifecycle }, committed);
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

/** The resize that commits to the scene. */
export const resizeAction = createResizeAction();
