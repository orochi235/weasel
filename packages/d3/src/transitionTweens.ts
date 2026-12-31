import type { NodeId } from '@weasel-js/routing';
import type { Animator, AnimationHandle, EasingFn } from '@weasel-js/animator';

/** A `.tween()` registered on a transition. */
export interface CustomTween<TData> {
  name: string;
  from: (d: TData, i: number) => unknown;
  to: (d: TData, i: number) => unknown;
  interpolate?: (from: unknown, to: unknown) => (t: number) => unknown;
  apply: (d: TData, id: NodeId, value: unknown) => void;
}

/** A transition's duration and ease, read when each tween spawns. */
export interface TweenTiming {
  readonly duration: number;
  readonly easing: EasingFn | undefined;
}

/** One tween an item runs: started with what to call when it finishes and when it is stopped
 *  short of its end (canceled, from anywhere, or retired for a tick that threw), returning its handle. */
export type TweenJob = (done: () => void, canceled: () => void) => AnimationHandle;

/** The job tweening a node's pose from `from` to `to`, calling `onTick` with each pose. A pair
 *  `lerpPose` cannot tween (it throws, as `pathPoseDescriptor` does for two polygons of different
 *  vertex counts) lands on `to` at the first frame and still lasts the duration, as d3 treats a
 *  value it cannot interpolate. */
export function poseTweenJob<TPose>(
  animator: Animator,
  timing: TweenTiming,
  cancelKey: string,
  from: TPose,
  to: TPose,
  lerpPose: (a: TPose, b: TPose, t: number) => TPose,
  onTick: (pose: TPose) => void,
): TweenJob {
  let unpaired = false;
  const between = (a: TPose, b: TPose, t: number): TPose => {
    if (unpaired) return b;
    try {
      return lerpPose(a, b, t);
    } catch (err) {
      console.warn('d3Bind.transition: the pose descriptor cannot tween between these poses; landing on the new one', err);
      unpaired = true;
      return b;
    }
  };
  return (done, canceled) => animator.tween<TPose>({
    from,
    to,
    ms: timing.duration,
    easing: timing.easing,
    cancelKey,
    interpolate: (a, b, t) => (t === 1 ? b : t === 0 ? a : between(a, b, t)),
    onTick,
    onDone: done,
    onCancel: canceled,
  });
}

/** A custom tween from `from` to `to`, calling `onTick` with each value. */
export function customTweenJob(
  animator: Animator,
  timing: TweenTiming,
  cancelKey: string,
  from: unknown,
  to: unknown,
  interpolate: ((t: number) => unknown) | undefined,
  onTick: (value: unknown) => void,
): TweenJob {
  return (done, canceled) => animator.tween({
    from,
    to,
    ms: timing.duration,
    easing: timing.easing,
    cancelKey,
    // With none, the animator tweens a number, or a numeric array or record, itself.
    interpolator: interpolate && (() => interpolate),
    onTick,
    onDone: done,
    onCancel: canceled,
  });
}

/** The job that only lasts the transition's duration, for an item with nothing to tween,
 *  calling `onTick` each frame. */
export function holdJob(animator: Animator, timing: TweenTiming, cancelKey: string, onTick: () => void): TweenJob {
  return (done, canceled) => animator.tween({
    from: 0,
    to: 1,
    ms: timing.duration,
    cancelKey,
    onTick,
    onDone: done,
    onCancel: canceled,
  });
}
