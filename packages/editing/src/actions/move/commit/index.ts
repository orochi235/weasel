import type { Op } from '@weasel-js/core';
import type { GestureContext, MoveBehavior, MoveEnd } from '@weasel-js/core/engine';
import { commitRunOps, reduceBehaviorEnd } from '@weasel-js/core';
import { draggedStoredPose } from '../delta';
import { landedDescendantOps } from '../landedDescendants';
import { landingDataOps } from './geometryData';
import type { MoveSession } from '../session';
import { rootTranslateOps, translateOps } from '../translate';

export interface CommitInput {
  session: MoveSession;
  delta: { dx: number; dy: number };
  /** Where the pointer was let go, or the last move's point when the end carried none. */
  at: { x: number; y: number };
  /** Called once the behaviors are about to hear `onEnd`. */
  told?: () => void;
}

/** What the behaviors answer for the commit: ops, `null` to abort, or
 *  `undefined` when every one of them leaves it to the default translate;
 *  and the behavior whose answer it is. */
function endBehaviors(
  session: MoveSession,
  delta: { dx: number; dy: number },
  at: { x: number; y: number },
  told: (() => void) | undefined,
): { answer: Op[] | null | undefined; by: MoveBehavior<unknown> | undefined } {
  const { dx, dy } = delta;
  const gctx = session.gestureCtx;
  for (const [id, ori] of session.startPoses) {
    gctx.current.set(id as string, draggedStoredPose(session, id, ori, dx, dy));
  }
  told?.();
  let by: MoveBehavior<unknown> | undefined;
  const heard = session.behaviors.map((b) => ({
    onEnd(ctx: GestureContext<unknown>, end: MoveEnd): Op[] | null | void {
      const r = b.onEnd?.(ctx, end);
      if (r !== undefined && !end.answered) by = b;
      return r;
    },
  }));
  const answer = reduceBehaviorEnd(heard, gctx, {
    translateOps: (ids) => rootTranslateOps(session, ids, delta),
    pointer: at,
  });
  return { answer, by: answer === undefined ? undefined : by };
}

/** What a commit did: whether anything reached the document (false when there
 *  was nothing to write, or a container refused what it was sent), and whether
 *  it moved the dragged roots by the drag, so the move repeats as a translate. */
export interface MoveCommit {
  committed: boolean;
  translated: boolean;
}

/** Commit the drag. */
export function commitMove(input: CommitInput): MoveCommit {
  const { session, at } = input;
  // Apply the final delta as a single batch → one undo entry.
  const { dx, dy } = input.delta;
  const commitOps = (ops: Op[]): boolean => {
    const followers = landedDescendantOps(
      {
        scene: session.scene,
        descriptorOf: session.descriptorOf,
        startPoses: session.startPoses,
        caught: session.caught,
        label: session.lifecycle.label,
      },
      ops,
    );
    const moved = [...ops, ...followers];
    return commitRunOps(session, session.lifecycle, [...moved, ...landingDataOps(session, moved, session.lifecycle.label)]);
  };

  // Behavior pipeline owns the commit if any behavior returns non-undefined.
  const { answer, by } = endBehaviors(session, { dx, dy }, at, input.told);
  if (answer === null) return { committed: false, translated: false }; // abort (e.g. snap-back)
  if (answer !== undefined) {
    const committed = commitOps(answer);
    return { committed, translated: committed && by === session.translatingDrop };
  }

  // No-op if no movement (sub-threshold drag or zero delta).
  if (dx === 0 && dy === 0) return { committed: false, translated: false };

  // No behavior claimed it — translate-only commit, emitted as transform ops
  // so it routes through the consumer `applyOps` hook when present. A
  // descendant a moving frame carries is left out; one under an envelope is
  // translated with it.
  const ops = translateOps(session, [...session.ids, ...session.cascadeIds], { dx, dy });
  const committed = ops.length > 0 && commitOps(ops);
  return { committed, translated: committed };
}
