import type { PoseDescriptor } from '../core/geometry/poseDescriptor';
import type { PoseOverride } from '../core/scene/types';
import { defaultMotionMs } from './motionMs';
import { axesMapPose, liveAxes, poseAxes } from './poseTarget';
import { createTarget, type Target } from '@weasel-js/animator';
import type { AnimationHandle, Animator } from '@weasel-js/animator';
import type { ReflowTransitionOptions } from './reflow';

/** One node's glide: the override it shows and the slot it is heading for. */
export interface Glide<TPose> {
  entry: PoseOverride<TPose>;
  /** Where the layout wants the node shown: what its target commits. */
  slot: TPose;
  /** The node it was claimed for, by `ReflowScene.incarnation`. */
  readonly born: number | undefined;
  /** Heading for the document pose, to let go of the node there. */
  settling: boolean;
  /** The descriptor its target maps poses by. */
  by: PoseDescriptor<TPose>;
  /** Null for a pose with no axes, which glides by `lerp`. */
  target: Target<TPose> | null;
  /** The latest animation carrying it. */
  handle: AnimationHandle | null;
  run: { starting: boolean; finished: boolean } | null;
}

/** A target over where `g` is shown, or null for a pose with no axes. */
function targetFor<TPose>(g: Glide<TPose>, feed: GlideFeed): Target<TPose> | null {
  let slot = g.slot;
  const axes = liveAxes(g.by, () => slot);
  if (!axes) return null;
  const target: Target<TPose> = createTarget<TPose>({
    axes,
    get: () => slot,
    set: (pose) => {
      slot = pose;
      if (g.target === target) g.slot = pose;
    },
    show: (pose) => {
      // One replaced since it was stopped is still owed the frame it came to rest on.
      if (g.target !== target) return;
      g.entry.pose = pose;
      if (!g.run?.starting) feed.mark();
    },
    publish: feed.publish,
  });
  return target;
}

/** A glide resting at `pose`, with an animation target when `by` gives the pose axes.
 *  The target marks and publishes through the shared feed. */
export function createGlide<TPose>(
  pose: TPose,
  by: PoseDescriptor<TPose>,
  feed: GlideFeed,
  born?: number,
): Glide<TPose> {
  const g: Glide<TPose> = { entry: { pose }, slot: pose, born, settling: false, by, target: null, handle: null, run: null };
  g.target = targetFor(g, feed);
  return g;
}

/** Gives a glide a fresh mapping without stopping the old animation until its replacement starts. */
export function restAt<TPose>(g: Glide<TPose>, pose: TPose, by: PoseDescriptor<TPose>, feed: GlideFeed): void {
  g.slot = pose;
  g.entry.pose = pose;
  g.by = by;
  g.target = targetFor(g, feed);
  g.handle = null;
}

/** How `g` gets from `start` to `to` by `by`: `'on'` as it is, or `'afresh'` on a target made for `start`. Null where
 *  the axes of the one do not map the other. Throws for a pose with neither axes nor `lerp`. */
export function wayTo<TPose>(
  g: Glide<TPose> | undefined, by: PoseDescriptor<TPose>, start: TPose, to: TPose,
): 'on' | 'afresh' | null {
  const startAxes = poseAxes(by, start);
  const on = g !== undefined && g.by === by && (!g.target || axesMapPose(g.target.axes, start, startAxes));
  const axes = on ? g.target?.axes : startAxes;
  if (!axes && !by.lerp) throw new Error('useAnimatedReflow: this pose has no axes; supply geometry: { ..., lerp }');
  if (axes && !(axesMapPose(axes, start, startAxes) && axesMapPose(axes, to, poseAxes(by, to)))) return null;
  return on ? 'on' : 'afresh';
}

/** Whether an animation is moving `g`. */
export function carried<TPose>(animator: Animator, g: Glide<TPose>): boolean {
  return anyCarried(animator, [g]);
}

/** Whether an animation is moving any of `glides`. */
export function anyCarried<TPose>(animator: Animator, glides: Iterable<Glide<TPose>>): boolean {
  const ids = new Set<number>();
  for (const { target, handle } of glides) {
    if (target?.active) return true;
    if (!target && handle) ids.add(handle.id);
  }
  return ids.size > 0 && animator.live().some(({ id }) => ids.has(id));
}

export interface GlideFeed {
  mark(): void;
  publish(): void;
  open(axisless: boolean): void;
  close(): void;
}

/** Targets share one publisher. Axisless glides batch their changes through the frame tick. */
export function createGlideFeed(
  overrides: { commit(): void },
  animator: Animator,
  moving: () => boolean,
  stopped?: (key: string) => void,
): GlideFeed {
  let dirty = false;
  let unwatch: (() => void) | undefined;
  let untick: (() => void) | undefined;
  const close = (): void => {
    untick?.();
    unwatch?.();
    untick = unwatch = undefined;
  };
  const publish = (): void => {
    if (dirty) {
      dirty = false;
      overrides.commit();
    }
    if ((untick || unwatch) && !moving()) close();
  };
  return {
    mark: () => { dirty = true; },
    publish,
    open(axisless) {
      if (axisless && !untick) untick = animator.onTick(publish);
      if ((axisless || stopped) && !unwatch) {
        unwatch = animator.watch(({ type, animation: { key } }) => {
          if (key === undefined || (type !== 'cancel' && type !== 'interrupt' && type !== 'error')) return;
          stopped?.(key);
          if (!moving()) publish();
        });
      }
    },
    close,
  };
}

/** Stops `g`'s own animations only: another reflow on the animator may glide a node of the same id. */
export function halt<TPose>(g: Glide<TPose>): void {
  if (g.target) g.target.stop();
  else g.handle?.cancel();
}

/** Start the animation carrying `g` from `from` to `to` under `cancelKey`, and answer it. */
export function animateGlide<TPose>(
  animator: Animator,
  g: Glide<TPose>,
  from: TPose,
  to: TPose,
  o: ReflowTransitionOptions<TPose>,
  cancelKey: string,
  onDone: () => void,
  shown: () => void,
): AnimationHandle {
  const lerp = o.geometry?.lerp;
  const label = o.label ?? 'reflow';
  if (g.target) {
    // A spring interrupts what is moving the node and takes its velocity; a timed glide adds to it.
    // Only on this glide's target: another reflow on the animator may glide a node of the same id.
    if (o.spring) return animator.spring<TPose>({ target: g.target, to, ...o.spring, cancelKey, interrupt: 'target', label, onDone });
    return animator.tween<TPose>({
      target: g.target, to, ms: o.ms ?? defaultMotionMs(), easing: o.easing, cancelKey, interrupt: false, label, onDone,
      interpolate: lerp && ((a, b, t) => lerp(a, b, t)),
    });
  }
  if (!lerp) throw new Error('reflow: a glide with no axes needs a lerp');
  g.slot = to;
  const run = g.run;
  const onTick = (p: number): void => {
    if (g.run !== run) return;
    g.entry.pose = lerp(from, to, p);
    shown();
  };
  // The new animation replaces this glide's own and leaves another reflow's under the same key.
  g.handle?.cancel();
  if (o.spring) return animator.spring<number>({ from: 0, to: 1, ...o.spring, cancelKey, interrupt: false, label, onTick, onDone });
  return animator.tween<number>({
    from: 0, to: 1, ms: o.ms ?? defaultMotionMs(), easing: o.easing, cancelKey, interrupt: false, label, onTick, onDone,
  });
}
