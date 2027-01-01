import type { StaggerBuilder, StaggerDelay, StaggerFactory, StaggerOptions } from '../staggerTypes';
import type { TimelineHandle } from '../timeline/types';
import type { AnimationHandle, Animator } from '../types';

const noop = (): void => {};
const unsubscribe = () => noop;

function ended(id: number): AnimationHandle {
  return { id, cancel: noop, pause: noop, resume: noop, setTimeScale: noop, timeScale: () => 1, isPaused: () => false };
}

function endedTimeline(id: number): TimelineHandle {
  return {
    ...ended(id), seek: noop, setLoop: noop, loop: () => false, checkpoint: unsubscribe,
    time: () => 0, duration: () => 0, tracks: () => [], edit: noop,
    subscribe: unsubscribe, subscribePlayback: unsubscribe, isCanceled: () => true,
    advancing: () => false, playsBackward: () => false,
  };
}

/** Refuse starts before they can claim a target, cue playback, or report an event. */
export function guardStarts(api: Animator, blocked: () => boolean, nextId: () => number): Animator {
  const stop = () => ended(nextId());
  const guard = <F extends (...args: never[]) => unknown>(start: F, refuse: () => unknown = stop): F =>
    ((...args: Parameters<F>) => blocked() ? refuse() : start(...args)) as F;
  const hold = () => ({ ...stop(), touch: noop, release: noop });
  const stagger = <T,>(items: readonly T[], delay: StaggerDelay, factory?: StaggerFactory<T>, opts?: StaggerOptions) => {
    if (factory) return blocked() ? stop() : api.stagger(items, delay, factory, opts);
    const builder = api.stagger(items, delay);
    return { each: guard(builder.each), tween: guard(builder.tween), spring: guard(builder.spring) } satisfies StaggerBuilder<T>;
  };
  return {
    ...api,
    tween: guard(api.tween),
    spring: guard(api.spring),
    decay: guard(api.decay),
    physics: guard(api.physics, () => ({ ...stop(), setTarget: noop, setVelocity: noop })),
    hold: guard(api.hold, hold),
    holdRows: guard(api.holdRows, () => ({ ...hold(), values: new Float64Array(), weights: new Float64Array() })),
    loop: guard(api.loop),
    tweenLoop: guard(api.tweenLoop),
    stagger: stagger as Animator['stagger'],
    timeline: guard(api.timeline, () => endedTimeline(nextId())),
    keepAlive: guard(api.keepAlive, unsubscribe),
  };
}
