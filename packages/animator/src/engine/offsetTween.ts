import { easeOutQuad } from '@weasel-js/geom';
import { resolveKeyEasing } from '../timeline/keyEasing';
import { stateOf } from '../target';
import type { AnimationHandle, TargetTweenOptions } from '../types';
import { voiceMs } from './tweenAnimation';
import type { AnimationContext, AnimationSeed } from './context';
import { axesFor, comeOut, commitOffset, commitOver, goBehind, leaveTarget, requireShape, takeUp } from './offsets';
import { applyOffset, offsetBetween, withoutOffset } from './offsetMath';
import { createTweenVoices } from './tweenVoices';

/** A tween on a target: its destination is committed as it starts, and its voices are what is
 *  left to travel. Given `interrupted`, what holds its key was interrupted already, by that id,
 *  which it takes. */
export function startOffsetTween<T>(ctx: AnimationContext, o: TargetTweenOptions<T>, interrupted?: number): AnimationHandle {
  const { codec } = ctx;
  const s = stateOf(o.target);
  const ax = s.axes;
  const to = axesFor(ax, o.to, 'to');
  const given = o.from === undefined ? null : axesFor(ax, o.from, 'from');
  const id = interrupted ?? ctx.nextId();
  const interrupts = o.interrupt !== false;
  const seed = {
    id, kind: 'tween', cancelKey: o.cancelKey, label: o.label, target: s, keepExisting: !interrupts, targetOnly: o.interrupt === 'target',
  } as AnimationSeed;
  ctx.targets.check(s as never);
  const pathFrom = (from: T): ((u: number) => T) | null => (o.interpolator ? o.interpolator(from, o.to)
    : o.interpolate ? (u: number) => o.interpolate!(from, o.to, u)
      : null);
  // A factory that throws leaves what it would interrupt running, wherever its `from` is known first.
  const early = o.from === undefined ? undefined : pathFrom(o.from);
  // Ahead of reading the committed value: an interrupted animation commits where it stopped.
  if (interrupted === undefined && o.cancelKey != null && interrupts) ctx.interrupt(o.cancelKey, seed);
  s.handoff?.release();
  const committed = ax.to(s.get());
  const base = takeUp(s);
  const from = o.from === undefined ? ax.from(base) : o.from;
  const path = early === undefined ? pathFrom(from) : early;
  const easing = resolveKeyEasing(o.easing ?? easeOutQuad);
  const ms = voiceMs(o.ms);

  // One with no end starts at its start all the same.
  const atEnd = ctx.atEnd() && o.ms < Infinity;
  const offsetAt = (u: number): number[] => withoutOffset(ax, requireShape(ax, ax.to(path!(easing(u))), 'interpolator'), to);
  /** Its path's ends, read where a throw from them still finds the target as it was, and handed
   *  to its voice in place of reading them again once the target is taken. */
  const ends = new Map<number, number[]>();
  const pathAt = (u: number): number[] => {
    const end = ends.get(u);
    if (!end) return offsetAt(u);
    ends.delete(u);
    return end;
  };
  /** Its offset at its start, where a run backward ends. */
  const first = path ? offsetAt(0) : offsetBetween(ax, given ?? base, to);
  if (path) ends.set(0, first.slice());
  if (path && atEnd) ends.set(1, offsetAt(1));

  ctx.targets.attach(s as never);
  commitOver(ctx, s as never, o.to);
  ctx.seedClock();
  /** The move its destination made in the committed value, behind the holds; the rest of its
   *  offset shows on top of them. */
  const move = offsetBetween(ax, committed, to);
  const behind = goBehind(s, () => voices.moved(), () => voices.moved(), new Array<number>(ax.count).fill(1));
  const voices = createTweenVoices(codec, s as never, {
    id, nextId: ctx.nextId, ms, ease: easing, atEnd, behind, move, first, at: path ? pathAt : null, tag: o.cancelKey,
  });

  let left = false;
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
    o.onTick?.(atStart ? from : o.to);
    // That last onTick may have canceled it, which commits where it was and never completes.
    if (!ctx.has(id)) return true;
    leave(atStart, atStart);
    ctx.reportEnd(id);
    o.onDone?.();
    return true;
  };

  if (atEnd) seed.startAt = Math.max(o.ms, 0);
  seed.progress = (virtualNow) => (o.ms <= 0 ? 1 : Math.min(1, Math.max(0, virtualNow / o.ms)));
  // With no `onTick` to call it has nothing to do until it ends. One with no end is ticked all the
  // same, since played backward it ends at its start, which no `due` marks.
  if (!o.onTick && o.ms < Infinity) seed.due = Math.max(o.ms, 0);
  seed.onCancel = () => leave(true);
  seed.tick = (nowMs, scale) => {
    if (ctx.tripwire()) { leave(true); return true; }
    if (scale < 0 && (nowMs <= 0 || voices.rewound())) return end(true);
    if (o.ms <= 0 || (scale > 0 && nowMs >= o.ms)) return end(false);
    o.onTick?.(ax.from(applyOffset(ax, to, voices.own())));
    return false;
  };
  return ctx.register(seed);
}
