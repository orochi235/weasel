import type { Op } from '@weasel-js/core';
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
 *  `undefined` when every one of them leaves it to the default translate. */
function endBehaviors(
  session: MoveSession,
  delta: { dx: number; dy: number },
  at: { x: number; y: number },
  told: (() => void) | undefined,
): Op[] | null | undefined {
  const { dx, dy } = delta;
  const gctx = session.gestureCtx;
  for (const [id, ori] of session.startPoses) {
    gctx.current.set(id as string, draggedStoredPose(session, id, ori, dx, dy));
  }
  told?.();
  return reduceBehaviorEnd(session.behaviors, gctx, {
    translateOps: (ids) => rootTranslateOps(session, ids, delta),
    pointer: at,
  });
}

/** Commit the drag. Returns whether anything reached the document: false
 *  when there was nothing to write, or a container refused what it was sent. */
export function commitMove(input: CommitInput): boolean {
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
  const answer = endBehaviors(session, { dx, dy }, at, input.told);
  if (answer === null) return false;           // abort (e.g. snap-back)
  if (answer !== undefined) return commitOps(answer);

  // No-op if no movement (sub-threshold drag or zero delta).
  if (dx === 0 && dy === 0) return false;

  // No behavior claimed it — translate-only commit, emitted as transform ops
  // so it routes through the consumer `applyOps` hook when present. A
  // descendant a moving frame carries is left out; one under an envelope is
  // translated with it.
  const ops = translateOps(session, [...session.ids, ...session.cascadeIds], { dx, dy });
  return ops.length > 0 && commitOps(ops);
}
