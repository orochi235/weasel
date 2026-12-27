import type { InvocationCtx } from '@weasel-js/routing';
import type { SnapSession } from '@weasel-js/core/engine';
import { closeRun, finiteFrame, runBehaviorCancel, runBehaviorSettled } from '@weasel-js/core';
import type { ClosingRun } from '@weasel-js/core';
import type { Cancelable } from '../cancelQuietly';

/** The frames a run has tried, as its release reads them. */
export interface TriedFrames {
  readonly press: InvocationCtx;
  /** The move the last frame was tried for, a refused or throwing one included; null before any. */
  readonly tried: InvocationCtx | null;
  /** The move the last accepted frame was for; null before any. */
  readonly accepted: InvocationCtx | null;
}

/** What a committing release runs one last frame for, or null for none. The scene, the constraints, and what a behavior
 *  finds under the pointer may have changed since the last move, so a run that moved is always judged once more:
 *  at the release, or at the last accepted move when the release has no point of its own. A frame just refused or
 *  thrown is not tried again at the same point. */
export function releaseFrameAt({ press, tried, accepted }: TriedFrames, end: InvocationCtx): InvocationCtx | null {
  const ownPoint = end.drag !== undefined && end.unseenRelease !== true;
  if (ownPoint && releaseMoved(tried ?? press, end, tried !== null)) return end;
  return ownPoint && tried !== accepted ? null : accepted;
}

/** Whether a release at `end` differs from the frame `last` sampled: by its point, or, once a move has
 *  `sampled` one, by its modifiers. One the page never saw (`unseenRelease`) has only the point the pointer came
 *  back at, which is none of the drag's. */
function releaseMoved(last: InvocationCtx, end: InvocationCtx, sampled: boolean): boolean {
  if (end.world.x !== last.world.x || end.world.y !== last.world.y) return true;
  const a = last.modifiers;
  const b = end.modifiers;
  return sampled && (a.alt !== b.alt || a.shift !== b.shift || a.meta !== b.meta || a.ctrl !== b.ctrl);
}

/** {@link finiteFrame}, with the context's live field (`current`, a resize's `currentBox`) left at what the
 *  last accepted frame gave it when this one is refused. `next` gives `gctx` a new value there rather than
 *  writing into the one it has. */
export function acceptFrame<F, C, K extends keyof C>(
  prev: F,
  live: { gctx: C; key: K },
  moveCtx: InvocationCtx,
  next: () => F,
  shows: (frame: F) => unknown,
): F {
  const { gctx, key } = live;
  const accepted = gctx[key];
  const frame = finiteFrame(prev, moveCtx, next, shows);
  if (frame === prev) gctx[key] = accepted;
  return frame;
}

/** {@link closeRun} after the snap session ends, whether or not its end throws. */
export function closeSnappedRun<TCtx>(snap: SnapSession | null, run: ClosingRun<TCtx>, committed: boolean): void {
  try {
    snap?.end();
  } finally {
    closeRun(run, committed);
  }
}

/** Closes a run whose start threw after the press began it, with no handle yet to close it by: as a cancel
 *  would, every step running whatever the one before it throws. The start's own error is the one reported. A run
 *  with no pose hold or lifecycle (an insert) leaves them out. */
export function abandonStart<TCtx>(
  snap: Pick<SnapSession, 'end'> | null,
  run: Pick<ClosingRun<TCtx>, 'ctx'> & {
    behaviors: Cancelable<TCtx>;
    hold: ClosingRun<TCtx>['hold'] | undefined;
    lifecycle?: ClosingRun<TCtx>['lifecycle'];
  },
): void {
  const steps = [
    () => snap?.end(),
    () => runBehaviorCancel(run.behaviors, run.ctx),
    () => run.hold?.drop(),
    () => runBehaviorSettled(run.behaviors, run.ctx, false),
    () => run.lifecycle?.end(false),
  ];
  for (const step of steps) {
    try {
      step();
    } catch { /* as above */ }
  }
}
