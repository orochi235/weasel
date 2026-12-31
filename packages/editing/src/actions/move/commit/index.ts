import type { NodeId } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import type { GestureContext, MoveBehavior, MoveEnd, MovedNode } from '@weasel-js/core/engine';
import { commitRunOps, reduceBehaviorEnd } from '@weasel-js/core';
import { draggedStoredPose } from '../delta';
import { isDeparture, movedRiders } from './departure';
import { landingDataOps } from './geometryData';
import type { MoveDelta, MoveSession } from '../session';
import { rootTranslateOps, translateOps } from '../translate';

export interface CommitInput {
  session: MoveSession;
  delta: MoveDelta;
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
  delta: MoveDelta,
  at: { x: number; y: number },
  told: (() => void) | undefined,
): { answer: Op[] | null | undefined; by: MoveBehavior<unknown> | undefined } {
  const gctx = session.gestureCtx;
  const current = new Map(gctx.current);
  for (const [id, ori] of session.startPoses) current.set(id, draggedStoredPose(session, id, ori, delta));
  gctx.current = current;
  let by: MoveBehavior<unknown> | undefined;
  const heard = session.behaviors.map((b) => ({
    onEnd(ctx: GestureContext<unknown>, end: MoveEnd): Op[] | null | void {
      const r = b.onEnd?.(ctx, end);
      if (r !== undefined && !end.answered) by = b;
      return r;
    },
  }));
  const end: Omit<MoveEnd, 'answered'> = {
    withdrawSnap: (target) => { if (gctx.snap === target) gctx.snap = null; },
    translateOps: (ids) => rootTranslateOps(session, ids, delta),
    pointer: at,
    moved: movedNodes(session, delta),
  };
  told?.();
  const answer = reduceBehaviorEnd(heard, gctx, end);
  return { answer, by: answer === undefined ? undefined : by };
}

/**
 * Every node the default commit moves by the drag, for a behavior that carries it on: the dragged
 * roots and the descendants that follow them, each with the outermost dragged root it travels with
 * and its stored pose for a further world travel. A node a moving frame carries is left out, since
 * its frame's move already takes it.
 */
function movedNodes(session: MoveSession, delta: MoveDelta): Map<string, MovedNode> {
  const selected = new Set<string>(session.ids);
  const parentOf = (id: string): string | null => session.scene.get(id as NodeId)?.parent ?? null;
  const rootOf = (id: string): string => {
    let root = id;
    for (let at: string | null = id; at !== null; at = parentOf(at)) if (selected.has(at)) root = at;
    return root;
  };
  const frames = session.gestureCtx.frames;
  const moved = new Map<string, MovedNode>();
  for (const id of new Set([...session.ids, ...session.cascadeIds])) {
    const origin = session.startPoses.get(id);
    if (origin === undefined || session.carried.has(id)) continue;
    const stored = (dx: number, dy: number): unknown => draggedStoredPose(session, id, origin, { ...delta, dx: delta.dx + dx, dy: delta.dy + dy });
    moved.set(id, {
      root: rootOf(id),
      origin,
      stored,
      world: (dx, dy) => (frames ? frames.toWorld(id, stored(dx, dy)) : stored(dx, dy)),
    });
  }
  return moved;
}

/** What a commit did: whether anything reached the document (false when there
 *  was nothing to write, or a container refused what it was sent), and whether
 *  it moved every dragged root by the drag's translation, so the move repeats as a translate. */
export interface MoveCommit {
  committed: boolean;
  translated: boolean;
}

/** Commit the drag. */
export function commitMove(input: CommitInput): MoveCommit {
  const { session, delta, at } = input;
  // One batch, so one undo entry.
  const commitOps = (ops: Op[]): boolean => {
    const riders = movedRiders(session, ops, delta);
    if (riders === null) return false;
    const moved = [...ops.filter((op) => !isDeparture(op)), ...riders, ...ops.filter(isDeparture)];
    return commitRunOps(session, session.lifecycle, [...moved, ...landingDataOps(session, moved, session.lifecycle.label)]);
  };

  // Behavior pipeline owns the commit if any behavior returns non-undefined.
  const { answer, by } = endBehaviors(session, delta, at, input.told);
  if (answer === null) return { committed: false, translated: false }; // abort (e.g. snap-back)
  if (answer !== undefined) {
    const committed = commitOps(answer);
    return { committed, translated: committed && by === session.translatingDrop && delta.posed.size === 0 };
  }

  // No-op if no movement (sub-threshold drag or zero delta).
  if (delta.dx === 0 && delta.dy === 0 && delta.posed.size === 0) return { committed: false, translated: false };

  // No behavior claimed it — translate-only commit, emitted as transform ops
  // so it routes through the consumer `applyOps` hook when present. A
  // descendant a moving frame carries is left out; one under an envelope is
  // translated with it.
  const ops = translateOps(session, [...session.ids, ...session.cascadeIds], delta);
  const committed = ops.length > 0 && commitOps(ops);
  return { committed, translated: committed && delta.posed.size === 0 };
}
