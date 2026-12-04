import { easeOutQuad } from '@weasel-js/geom';
import { resolveKeyEasing } from '../timeline/keyEasing';
import type { AnimationHandle, TweenOptions } from '../types';
import { axesOf } from './axes';
import type { AnimationContext } from './context';

/** Refuses a tween's `ms` that is NaN at the call: the codec would throw it out of every frame
 *  after, stopping every other animation. 0 or less finishes at once, and Infinity never does. */
export function checkTweenMs(ms: number): void {
  if (Number.isNaN(ms)) throw new RangeError('tween: ms is a time, not NaN');
}

/** The length of a tween's voice: its own, where blits can time one, as a voice of no length
 *  cannot be. A tween of 0 or less ends on its first tick, so its voice's length shows nowhere. */
export function voiceMs(ms: number): number {
  return ms > 0 ? ms : 1;
}

/** A tween that hands each frame's value to the caller's `onTick`. */
export function startTween<T>(ctx: AnimationContext, o: TweenOptions<T>): AnimationHandle {
  const { codec } = ctx;
  // blits blends in a straight line, which a caller's own function may not do.
  const fromAxes = o.interpolate || o.interpolator ? null : axesOf(o.from);
  const toAxes = fromAxes && axesOf(o.to);
  const axes = fromAxes && toAxes && toAxes.shape === fromAxes.shape ? fromAxes : null;
  // Refused here rather than on a tick, where a throw would stop every other animation.
  if (!axes && !o.interpolate && !o.interpolator) {
    throw new Error('tween: interpolate or interpolator is required for non-numeric T');
  }
  const id = ctx.nextId();
  const easing = resolveKeyEasing(o.easing ?? easeOutQuad);
  // Precedence: factory > per-tick. Factory is built once at tween start so
  // expensive setup (color space conversion etc.) doesn't repeat per frame.
  const factoryFn = o.interpolator ? o.interpolator(o.from, o.to) : null;
  let lastValueEmitted = false;
  // One with no end starts at its start all the same.
  const atEnd = ctx.atEnd() && o.ms < Infinity;
  ctx.seedClock();
  // Started ahead of `register`, whose `start` listeners may already cancel it.
  const reader = codec.tween({
    id, ms: voiceMs(o.ms), ease: easing,
    from: axes ? axes.to(o.from) : [0],
    to: axes ? axes.to(o.to) : [1],
    atEnd,
    tag: o.cancelKey,
  });
  return ctx.register({
    id,
    kind: 'tween',
    cancelKey: o.cancelKey,
    label: o.label,
    onCancel() {
      codec.stop(id);
      // Canceled from its own `onDone`, it ended all the same, and `onCancel` runs in its place only.
      if (!lastValueEmitted) o.onCancel?.();
    },
    startAt: atEnd ? Math.max(o.ms, 0) : 0,
    progress: (virtualNow) => (o.ms <= 0 ? 1 : Math.min(1, Math.max(0, virtualNow / o.ms))),
    // `nowMs` is the call's own virtual time, so it still decides when the tween ends; the codec
    // supplies only the value in between.
    tick(nowMs, scale) {
      if (ctx.tripwire()) { codec.stop(id); return true; }
      // Played backward, it ends at its start as it ends at its end going forward.
      const atStart = scale < 0 && (nowMs <= 0 || codec.rewound(id));
      const t = atStart ? 0 : o.ms <= 0 ? 1 : Math.min(1, nowMs / o.ms);
      // Played backward from its end, or held still there, it is not done there.
      const ends = atStart || (t >= 1 && (scale > 0 || o.ms <= 0));
      let value: T;
      if (axes) {
        value = ends ? (atStart ? o.from : o.to) : axes.from(reader.cols, reader.at);
      } else {
        // An end is the end of the curve whatever the easing answers there, as the axes path above ends at `to`.
        const eased = ends ? (atStart ? 0 : 1) : reader.cols[reader.at]!;
        value = factoryFn ? factoryFn(eased) : o.interpolate!(o.from, o.to, eased);
      }
      o.onTick(value);
      if (ends && !lastValueEmitted) {
        lastValueEmitted = true;
        codec.stop(id);
        // That last onTick may have canceled us — deregistering the id.
        // A canceled tween never completes, whenever the cancel landed.
        if (ctx.has(id)) {
          ctx.reportEnd(id);
          o.onDone?.();
        }
        return true;
      }
      return false;
    },
  });
}
