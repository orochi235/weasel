import { easeOutQuad } from '@weasel-js/geom';
import { resolveKeyEasing } from '../timeline/keyEasing';
import { stateOf } from '../target';
import type { AnimationHandle, TargetTweenOptions } from '../types';
import { voiceMs } from './tweenAnimation';
import type { AnimationContext, AnimationSeed } from './context';
import { axesFor, comeOut, commitOffset, commitOver, goBehind, leaveTarget, stoppedAt, takeUp } from './offsets';
import { standsAt, tweenPath } from './tweenPath';
import { applyOffset, offsetBetween, withoutOffset } from './offsetMath';
import { createTweenVoices } from './tweenVoices';

/** A tween on a target: its destination is committed as it starts, and its voices are what is
 *  left to travel. Given `interrupted`, what holds its key was interrupted already, by that id,
 *  which it takes. */
export function startOffsetTween<T>(ctx: AnimationContext, o: TargetTweenOptions<T>, interrupted?: number): AnimationHandle {
  const { codec } = ctx;
  const s = stateOf(o.target);
  const ax = s.axes;
  axesFor(ax, o.to, 'to');
  const given = o.from === undefined ? null : axesFor(ax, o.from, 'from');
  const id = interrupted ?? ctx.nextId();
  const interrupts = o.interrupt !== false;
  const seed = {
    id, kind: 'tween', cancelKey: o.cancelKey, label: o.label, target: s, keepExisting: !interrupts, targetOnly: o.interrupt === 'target',
  } as AnimationSeed;
  ctx.targets.check(s as never);
  const easing = resolveKeyEasing(o.easing ?? easeOutQuad);
  const ms = voiceMs(o.ms);
  // One with no end starts at its start all the same.
  const atEnd = ctx.atEnd() && o.ms < Infinity;
  const pathFrom = (from: T) => tweenPath(ax, o, from, easing, atEnd);
  const claims = interrupted === undefined && o.cancelKey != null && interrupts;
  // Ahead of the interrupt, so a path that throws leaves what it would stop running: from its `from`, or from where
  // the interrupt will leave the target.
  const standing = o.from === undefined && claims && (o.interpolator || o.interpolate) ? ctx.standing(o.cancelKey!, s as never) : null;
  const early = o.from !== undefined ? pathFrom(o.from) : standing && pathFrom(ax.from(standing));
  // Ahead of reading the committed value: an interrupted animation commits where it stopped.
  if (claims) ctx.interrupt(o.cancelKey!, seed);
  s.handoff?.release();
  const committed = ax.to(s.get());
  const base = takeUp(s);
  const from = o.from === undefined ? ax.from(base) : o.from;
  const path = o.from !== undefined || (standing && standsAt(standing, base)) ? early : pathFrom(from);

  ctx.targets.attach(s as never);
  commitOver(ctx, s as never, o.to);
  ctx.seedClock();
  /** The destination as the target stored it, which its setter may have rounded: what every offset is from. */
  const dest = ax.to(s.get());
  /** Its offset at its start, where a run backward ends. */
  const first = path ? withoutOffset(ax, path.first, dest) : offsetBetween(ax, given ?? base, dest);
  /** The move its destination made in the committed value, behind the holds; the rest of its
   *  offset shows on top of them. */
  const move = offsetBetween(ax, committed, dest);
  const behind = goBehind(s, {
    own: () => voices.moved(), left: () => voices.moved(), leaving: () => voices.leaving(), share: new Array<number>(ax.count).fill(1), tag: o.cancelKey,
  });
  const voices = createTweenVoices(codec, s as never, {
    id, nextId: ctx.nextId, ms, ease: easing, atEnd, behind, move, first, at: path && ((u) => withoutOffset(ax, path.at(u), dest)), tag: o.cancelKey,
  });

  let left = false;
  /** Its tick ended it, at either end: the frame runs its `onDone` once every animation has ticked. */
  let done = false;
  /** Takes its voices off the target, committing what it had left to travel when `commit`, or
   *  played back to its start, its offset there in its place. */
  const leave = (commit: boolean, atStart = false): void => {
    if (left) return;
    left = true;
    const live = codec.own(id) !== undefined;
    const value = atStart ? first : voices.own();
    const moveLeft = atStart ? move : voices.moved();
    const shown = comeOut(s, behind, moveLeft);
    leaveTarget(ctx, s as never, live && commit ? () => commitOffset(s, value, moveLeft, shown) : null, () => voices.stop());
  };
  /** Ends it at its destination, or played backward, at its start. */
  const end = (atStart: boolean): true => {
    o.onTick?.(atStart ? from : ax.from(dest));
    // That last onTick may have canceled it, which commits where it was and never completes.
    if (!ctx.has(id)) return true;
    leave(atStart, atStart);
    done = true;
    return true;
  };

  if (atEnd) seed.startAt = Math.max(o.ms, 0);
  seed.progress = (virtualNow) => (o.ms <= 0 ? 1 : Math.min(1, Math.max(0, virtualNow / o.ms)));
  // With no `onTick` to call it has nothing to do until it ends. One with no end is ticked all the
  // same, since played backward it ends at its start, which no `due` marks.
  if (!o.onTick && o.ms < Infinity) seed.due = Math.max(o.ms, 0);
  seed.onCancel = (commit = true) => leave(commit);
  seed.onFinish = () => { if (done) o.onDone?.(); };
  seed.stopsAt = (at) => (left || codec.own(id) === undefined ? at : stoppedAt(s as never, at, behind, voices.own(), voices.moved()));
  seed.tick = (nowMs, scale) => {
    if (ctx.tripwire()) { leave(true); return true; }
    if (scale < 0 && (nowMs <= 0 || voices.rewound())) return end(true);
    if (o.ms <= 0 || (scale > 0 && nowMs >= o.ms)) return end(false);
    o.onTick?.(ax.from(applyOffset(ax, dest, voices.own())));
    return false;
  };
  return ctx.register(seed);
}
