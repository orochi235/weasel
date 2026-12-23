import type { PoseDescriptor } from '../core/geometry/poseDescriptor';
import type { PoseOverride } from '../core/scene/types';
import { defaultMotionMs } from './motionMs';
import { liveAxes, poseAxes } from './poseTarget';
import { createTarget, type Target, type TargetAxes } from '@weasel-js/animator';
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
}

/** Whether `pose` has a finite number on every one of `axes`: a polygon with a point more than they map has not. */
function mapsTo<TPose>(axes: TargetAxes<TPose>, pose: TPose): boolean {
  const flat = axes.to(pose);
  return flat.length === axes.count && flat.every(Number.isFinite);
}

/** A target over where `g` is shown, or null for a pose with no axes. */
function targetFor<TPose>(g: Glide<TPose>, shown: () => void): Target<TPose> | null {
  const axes = liveAxes(g.by, () => g.slot);
  if (!axes) return null;
  const target: Target<TPose> = createTarget<TPose>({
    axes,
    get: () => g.slot,
    set: (slot) => { g.slot = slot; },
    show: (pose) => {
      // One replaced since it was stopped is still owed the frame it came to rest on.
      if (g.target !== target) return;
      g.entry.pose = pose;
      shown();
    },
  });
  return target;
}

/** A glide resting at `pose`, with an animation target when `by` gives the pose axes.
 *  `shown` runs whenever the target moves the pose on screen. */
export function createGlide<TPose>(
  pose: TPose,
  by: PoseDescriptor<TPose>,
  shown: () => void,
  born?: number,
): Glide<TPose> {
  const g: Glide<TPose> = { entry: { pose }, slot: pose, born, settling: false, by, target: null, handle: null };
  g.target = targetFor(g, shown);
  return g;
}

/** Stops `g` and rests it at `pose`, on a target made again where the one it has does not map `pose` by `by`. */
export function standAt<TPose>(g: Glide<TPose>, pose: TPose, by: PoseDescriptor<TPose>, shown: () => void): void {
  halt(g);
  g.slot = pose;
  g.entry.pose = pose;
  if (g.target && g.by === by && mapsTo(g.target.axes, pose)) return;
  g.by = by;
  g.target = targetFor(g, shown);
}

/** How `g` gets from `start` to `to` by `by`: `'on'` as it is, or `'afresh'` on a target made for `start`. Null where
 *  the axes of the one do not map the other. Throws for a pose with neither axes nor `lerp`. */
export function wayTo<TPose>(
  g: Glide<TPose> | undefined, by: PoseDescriptor<TPose>, start: TPose, to: TPose,
): 'on' | 'afresh' | null {
  const on = g !== undefined && g.by === by && (!g.target || mapsTo(g.target.axes, start));
  const axes = on ? g.target?.axes : poseAxes(by, start);
  if (!axes && !by.lerp) throw new Error('useAnimatedReflow: this pose has no axes; supply geometry: { ..., lerp }');
  if (axes && !(mapsTo(axes, start) && mapsTo(axes, to))) return null;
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

/** What a transition hears of the animator, from `open` until a frame finds nothing `moving` or `close`: each frame,
 *  to commit once for every override marked in it, and through `stopped` the key of each animation that was stopped. */
export function createGlideFeed(
  overrides: { commit(): void },
  animator: Animator,
  moving: () => boolean,
  stopped?: (key: string) => void,
): { mark(): void; open(): void; close(): void } {
  let dirty = false;
  let offs: (() => void)[] = [];
  const close = (): void => {
    for (const off of offs.splice(0)) off();
  };
  return {
    mark: () => { dirty = true; },
    open() {
      if (offs.length > 0) return;
      offs = [animator.onTick(() => {
        if (dirty) {
          dirty = false;
          overrides.commit();
        }
        // Here and not as an animation ends: its last pose is shown after that, and committed above.
        if (!moving()) close();
      })];
      if (stopped) {
        offs.push(animator.watch(({ type, animation: { key } }) => {
          if (key !== undefined && (type === 'cancel' || type === 'interrupt' || type === 'error')) stopped(key);
        }));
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
