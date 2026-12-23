import type { PoseDescriptor } from '../core/geometry/poseDescriptor';
import type { PoseOverride } from '../core/scene/types';
import { defaultMotionMs } from './motionMs';
import { liveAxes } from './poseTarget';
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
  settling: boolean;
  /** Null for a pose with no axes, which glides by `lerp`. */
  target: Target<TPose> | null;
  /** The latest animation carrying it. */
  handle: AnimationHandle | null;
}


/** A glide resting at `pose`, with an animation target when `descriptor` gives the pose axes.
 *  `shown` runs whenever the target moves the pose on screen. */
export function createGlide<TPose>(
  pose: TPose,
  descriptor: PoseDescriptor<TPose>,
  shown: () => void,
  born?: number,
): Glide<TPose> {
  const g: Glide<TPose> = { entry: { pose }, slot: pose, born, settling: false, target: null, handle: null };
  const axes = liveAxes(descriptor, () => g.slot);
  if (axes) {
    g.target = createTarget<TPose>({
      axes,
      get: () => g.slot,
      set: (slot) => { g.slot = slot; },
      show: (pose) => {
        g.entry.pose = pose;
        shown();
      },
    });
  }
  return g;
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
  if (!lerp) throw new Error('useAnimatedReflow: this pose has no axes; supply geometry: { ..., lerp }');
  g.slot = to;
  const onTick = (p: number): void => {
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
