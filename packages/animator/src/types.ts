import type { ColorOverrideRegistry } from './colorRegistry';
import type { TrimOverrideRegistry } from './trimRegistry';
import type { TimelineHandle, TimelineOptions } from './timeline/types';
import type { AnimatorListener, LiveAnimation } from './animatorEvents';
import type { SpringPresetName } from '@weasel-js/geom';
import type { KeyEasing } from './timeline/keyEasing';
import type { AxisName } from './axisNames';
import type { Target } from './target';
import type { StaggerBuilder, StaggerDelay, StaggerFactory, StaggerOptions } from './staggerTypes';
import type {
  HoldHandle, HoldOptions, HoldRowsOptions, OnTarget, RowsHoldHandle, TargetDecayOptions, TargetPhysicsOptions, TargetSpringOptions,
  TargetTweenOptions,
} from './targetTypes';

export type { BezierEasing, EasingFn, EasingSpec, SpringPreset, SpringPresetName } from '@weasel-js/geom';
export type {
  HoldHandle, HoldOptions, HoldRowsOptions, OnTarget, RowsHoldHandle, TargetDecayOptions, TargetPhysicsOptions, TargetSpringOptions,
  TargetTweenOptions,
};
export type * from './staggerTypes';
export type * from './animatorEvents';

/** Blends two `T` values at eased progress `t`: the easing's answer, which an overshooting easing
 *  (`easeOutBack`, a spring-like curve) takes outside 0..1. Called once per frame; see
 *  {@link InterpolatorFactory} when the blend has setup worth hoisting. */
export type Interpolate<T> = (from: T, to: T, t: number) => T;

/** Built ONCE at tween start with (from, to); the returned function is called each frame with the
 *  eased progress `t`, 0 at `from` and 1 at `to`, which an overshooting easing takes outside 0..1,
 *  so clamp it before indexing anything sampled only over that range. Use for interpolators with expensive setup (color-space conversion, path-string
 *  parsing) — d3-interpolate's shape exactly. */
export type InterpolatorFactory<T> = (from: T, to: T) => (t: number) => T;


/** Options for `AnimationHandle.cancel`. */
export interface CancelOptions {
  /** Default true: an animation moving a {@link Target} commits where it was, so the value on screen
   *  stays. False leaves the committed value as it stands and drops what the animation had left to
   *  travel; the target's other animations go on. A composite passes it to its children, and an
   *  animation that hands its values to `onTick` commits nothing either way. */
  commit?: boolean;
}

/** A running animation. Cancel it, or bend its time — pausing and time-scaling
 *  act on this animation's own virtual clock, independent of the animator's. */
export interface AnimationHandle {
  /** Monotonic id assigned by the animator. */
  id: number;
  /** Cancel this animation. Idempotent — no-op once already finished/canceled. */
  cancel(opts?: CancelOptions): void;
  /** Freeze this animation's virtual clock. Idempotent. */
  pause(): void;
  /** Resume this animation's virtual clock. Idempotent. */
  resume(): void;
  /** Multiply this animation's virtual-clock rate by `scale`. 1 = normal, 0 holds it still, and
   *  below 0 plays it backward: run back to its start, it ends there holding its start value,
   *  as it ends holding its destination going forward, and `onDone` runs. */
  setTimeScale(scale: number): void;
  /** This animation's own time scale. 1 once it has finished, since the
   *  animator no longer holds an entry to read. An item of a stagger or a pass
   *  of a loop runs at this times theirs. */
  timeScale(): number;
  /** True iff this handle is currently paused. A stagger or a loop that is paused
   *  holds its items or passes still without pausing them. */
  isPaused(): boolean;
}

/** A duration-based animation from `from` to `to` over `ms`, shaped by an
 *  easing curve. Reach for a spring instead when the motion should respond to
 *  where the value already is rather than restart from a fixed duration. */
export interface TweenOptions<T> {
  /** Absent: this form hands values to `onTick`. The `Target` form of these options moves a target. */
  target?: undefined;
  from: T;
  to: T;
  ms: number;
  easing?: KeyEasing;
  /** Required when T is not a number, an array of numbers, or a plain object of numeric fields
   *  with `to` in `from`'s shape; those default to a straight lerp of each number. */
  interpolate?: Interpolate<T>;
  /** Factory interpolator built once at tween start; takes precedence over `interpolate`. */
  interpolator?: InterpolatorFactory<T>;
  onTick: (value: T) => void;
  onDone?: () => void;
  /** Runs, in place of `onDone`, when the tween is canceled by any route or retired for a throw. */
  onCancel?: () => void;
  /** Any new animation passed the same cancelKey cancels the prior one in flight. */
  cancelKey?: string;
  /** Names this animation in {@link AnimatorEvent}s and `animator.live()`. */
  label?: string;
}

/** A spring animation: runs until the value settles on `to` rather than for a
 *  set duration, so it absorbs an initial velocity naturally. `T` is a number, an
 *  array of numbers, or a plain object of numeric fields, and `to` and `velocity` take
 *  `from`'s shape; any other value throws. */
export interface SpringOptions<T> {
  /** Absent: this form hands values to `onTick`. The `Target` form of these options moves a target. */
  target?: undefined;
  from: T;
  to: T;
  /** Initial velocity in T-units per second. Default: zero (T-shape-aware). */
  velocity?: T;
  preset?: SpringPresetName;
  stiffness?: number;
  damping?: number;
  mass?: number;
  /** @deprecated No spring reads it: a spring moves each of its numbers on its own, and setting this has no effect. It
   *  goes at the next major. */
  interpolate?: Interpolate<T>;
  /** Distance from the target and speed below which the spring is considered settled: both must be
   *  under it, each measured as a length across the value's numbers. Default 0.01. */
  restThreshold?: number;
  onTick: (value: T) => void;
  onDone?: () => void;
  cancelKey?: string;
  /** Names this animation in {@link AnimatorEvent}s and `animator.live()`. */
  label?: string;
}

/** Spring and decay as one animation. With a `to`, a spring pulls toward it;
 *  with `to: null`, the value coasts on its velocity. Either can become the
 *  other mid-flight through the handle. `T` is as {@link SpringOptions}'. */
export interface PhysicsOptions<T> {
  /** Absent: this form hands values to `onTick`. The `Target` form of these options moves a target. */
  target?: undefined;
  from: T;
  /** Target. `null` ⇒ no spring force (decay-mode). */
  to?: T | null;
  /** Initial velocity in T-units per second. */
  velocity?: T;
  preset?: SpringPresetName;
  stiffness?: number;
  damping?: number;
  mass?: number;
  /** As {@link SpringOptions.restThreshold}; a coast settles on its speed alone. */
  restThreshold?: number;
  onTick: (value: T) => void;
  onDone?: () => void;
  cancelKey?: string;
  /** Names this animation in {@link AnimatorEvent}s and `animator.live()`. */
  label?: string;
}

/** An `AnimationHandle` that can also be steered while it runs — the point of
 *  the physics primitive. */
export interface PhysicsHandle<T = unknown> extends AnimationHandle {
  /** Retarget mid-flight. `null` ⇒ switch to decay-mode (no spring force). */
  setTarget(to: T | null): void;
  /** Replace the current velocity in T-units per second. */
  setVelocity(v: T): void;
}

/** Momentum: coast from `from` at `velocity`, slowing by `friction` each
 *  second until below `threshold`. What a flick-to-pan leaves behind. `T` is as
 *  {@link SpringOptions}'. */
export interface DecayOptions<T> {
  /** Absent: this form hands values to `onTick`. The `Target` form of these options moves a target. */
  target?: undefined;
  from: T;
  velocity: T;
  /** Per-second velocity multiplier in (0, 1]; at 1 it coasts on for good. Default 0.95. */
  friction?: number;
  /** Speed below which decay stops, measured as a length across the value's numbers. Default 0.5. */
  threshold?: number;
  onTick: (value: T) => void;
  onDone?: () => void;
  cancelKey?: string;
  /** Names this animation in {@link AnimatorEvent}s and `animator.live()`. */
  label?: string;
}

/**
 * Owns every running animation on a canvas and drives them from one rAF loop,
 * or from its `clock` when one is given.
 * Beyond the primitives (`tween`, `spring`, `decay`, `physics`) it offers
 * composition — `loop`, `stagger` — and bulk control by handle, by cancel-key,
 * or over everything at once.
 *
 * An animator does not know about the scene. An animation either reports values
 * through `onTick` and the caller decides what to do with them, or moves a
 * {@link Target}, where several on one target add.
 */
export interface Animator {
  tween<T>(opts: TweenOptions<T> | TargetTweenOptions<T>): AnimationHandle;
  spring<T>(opts: SpringOptions<T> | TargetSpringOptions<T>): AnimationHandle;
  decay<T>(opts: DecayOptions<T> | TargetDecayOptions<T>): AnimationHandle;
  /** With `to` set, behaves as a spring; with `to: null`, as a velocity-driven decay.
   *  Retarget mid-flight via the returned handle's `setTarget`. */
  physics<T>(opts: PhysicsOptions<T> | TargetPhysicsOptions<T>): PhysicsHandle<T>;
  /** Shows a value on a {@link Target} in place of its committed one until canceled or released.
   *  It covers an animation's move to a destination; a coast, push, or `from` offset adds on top. */
  hold<T, N extends string = AxisName<T>>(opts: HoldOptions<T, N>): HoldHandle;
  /** Holds rows of a target table at values and weights the caller writes into flat arrays: a
   *  hold on each row, as `hold` would put there, with no function asked for any of them. */
  holdRows(opts: HoldRowsOptions): RowsHoldHandle;
  /** Cancel a specific animation by handle, as `handle.cancel()` does. Pose stays at current value (no jump),
   *  unless `commit` is false. */
  cancel(handle: AnimationHandle, opts?: CancelOptions): void;
  /** Cancel every animation currently active under `key`. */
  cancelKey(key: string): void;
  /** Cancel everything. Useful from a destructor or "reset scene" path. */
  cancelAll(): void;
  /** True iff at least one animation is active. With `key`, scoped to that cancelKey. */
  isActive(key?: string): boolean;
  /** Whether an animation can start on `target` here: false while another animator is moving it,
   *  or once the target has been removed or released. */
  canMove<T>(target: Target<T, string>): boolean;
  /**
   * True while the animator is executing an animation tick. Lets an adapter wrapper detect a
   * `setPose` called from inside another animation's onTick and avoid scheduling a new
   * animation that would fight the caller.
   */
  isTicking(): boolean;
  /** Freeze every animation managed by this animator. */
  pause(): void;
  /** Resume every animation managed by this animator. */
  resume(): void;
  /** True iff the animator is currently globally paused. */
  isPaused(): boolean;
  /** Multiply every animation's virtual-clock rate by `scale`. Below 0 plays every one backward,
   *  as each handle's `setTimeScale` does, while the animator's own clock goes on forward: one
   *  started meanwhile is at its start already, and ends at once. */
  setTimeScale(scale: number): void;
  /** The global time scale. Per-animation scales multiply on top of it. */
  timeScale(): number;
  /** Direction of the animator’s clock, including the host’s playback direction. */
  playbackDirection?(): number;
  /** Freeze every animation whose `cancelKey` matches. */
  pauseKey(key: string): void;
  /** Resume every animation whose `cancelKey` matches. */
  resumeKey(key: string): void;
  /** Set per-animation timeScale for every animation whose `cancelKey` matches. */
  setTimeScaleByKey(key: string, scale: number): void;
  /**
   * Repeatedly invokes `factory` to produce a child animation. The factory must wire its
   * returned handle's `onDone` to call `next` so the loop advances. The returned handle's
   * cancel stops the in-flight child, its pause holds the child still, its time scale multiplies the child's, and
   * `animator.cancel(handle)`, `animator.cancelKey(opts.cancelKey)`, and
   * `animator.isActive(opts.cancelKey)` all work for it.
   */
  loop(factory: LoopFactory, opts?: LoopOptions): AnimationHandle;
  /** Sugar over `loop`: a tween between two values, repeated per `direction`. Registered
   *  with the animator like `loop`. */
  tweenLoop<T>(opts: TweenLoopOptions<T>): AnimationHandle;
  /**
   * Schedules a per-item animation, offset by `delay` ms per index (or a custom function of
   * the index). Pass `factory` and get a composite `AnimationHandle`; omit it and get a
   * `StaggerBuilder` for fluent `.each` / `.tween` / `.spring` calls, the last two of which
   * move the items themselves where they are targets. The items are read as the call starts,
   * so a factory that changes the array changes nothing; a sparse array's holes are no items.
   *
   * The composite handle's `cancel` cancels the items still waiting AND the in-flight
   * children. The delays run on the animator's clock, not the wall's: a pause or a time
   * scale holds or stretches the waiting items along with the children, and a hidden tab
   * holds both. `animator.cancel(handle)`, `animator.cancelKey(opts.cancelKey)`, and
   * `animator.isActive(opts.cancelKey)` all work for it.
   */
  stagger<TItem>(items: readonly TItem[], delay: StaggerDelay): StaggerBuilder<TItem>;
  stagger<TItem>(
    items: readonly TItem[],
    delay: StaggerDelay,
    factory: StaggerFactory<TItem>,
    opts?: StaggerOptions,
  ): AnimationHandle;
  /**
   * Keyframe timeline. Registered like any other animation, so its playhead
   * responds to `pause`, `setTimeScale` and `cancelKey`. Sampled tracks are a
   * pure function of the playhead; event tracks fire only on forward playback.
   */
  timeline(opts: TimelineOptions): TimelineHandle;
  /** Per-node, per-channel color override registry, painted onto scene nodes by
   *  `<SceneCanvas animator>` and read by `createPathLayer`. Only this animator can move its
   *  per-node targets. Cleared automatically on animator unmount. */
  colorOverrides: ColorOverrideRegistry;
  /** Per-node stroke trim override registry, painted onto scene nodes by `<SceneCanvas animator>`:
   *  a draw-on with no op and no undo entry. Picking still reads the authored `Stroke.trim`.
   *  Cleared automatically on animator unmount. */
  trimOverrides: TrimOverrideRegistry;
  /**
   * Subscribe to a callback fired once per RAF frame while any animation is active; returns
   * an unsubscribe. For consumers that repaint from a non-scene channel such as
   * `colorOverrides`, whose writes do not trigger a repaint the way scene mutations do.
   * Fires AFTER the frame's animations have ticked.
   */
  onTick(cb: () => void): () => void;
  /**
   * Keeps the animator's RAF loop running, and `onTick` firing, until the returned function is
   * called: for effects read every frame with no progress of their own. `onCancel` hears the
   * entry end, by that function or from outside (`cancelAll`), so the effect can end with it.
   */
  keepAlive(onCancel?: () => void): () => void;
  /**
   * Subscribe to the lifecycle of every animation this animator runs, the
   * composites and timelines included. Returns an unsubscribe. Events arrive
   * synchronously, as each thing happens — see {@link AnimatorEvent} for the
   * order. With no listener attached nothing is built or delivered, so an
   * unwatched animator pays nothing for this.
   */
  watch(listener: AnimatorListener): () => void;
  /** What is running right now, in registration order: a fresh snapshot per
   *  call, for a debug overlay to draw. */
  live(): LiveAnimation[];
}

/** Options for `Animator.loop`. */
export interface LoopOptions {
  /** Maximum number of iterations: a whole number, or Infinity (the default); else a `RangeError`. */
  count?: number;
  /** Invoked when the loop reaches `count` iterations naturally (not on cancel). */
  onDone?: () => void;
  /** Any new animation passed the same cancelKey cancels the prior one in flight.
   *  Also enables `animator.cancelKey` / `animator.isActive(key)` for this loop. */
  cancelKey?: string;
  /** Names this loop in {@link AnimatorEvent}s and `animator.live()`. */
  label?: string;
}

/** Produces one iteration of a loop. Must arrange for `next` to be called when
 *  the animation it returns finishes, or the loop stalls after one pass. */
export type LoopFactory = (iteration: number, next: () => void) => AnimationHandle;

/** Options for `Animator.tweenLoop` — a tween's options plus how each
 *  iteration relates to the last. */
export interface TweenLoopOptions<T> {
  from: T;
  to: T;
  ms: number;
  easing?: KeyEasing;
  /** `restart` (default): from→to every iteration.
   *  `reverse`: to→from every iteration.
   *  `alternate`: even iterations from→to, odd iterations to→from. */
  direction?: 'restart' | 'reverse' | 'alternate';
  count?: number;
  interpolate?: Interpolate<T>;
  onTick: (value: T) => void;
  onDone?: () => void;
  cancelKey?: string;
  /** Names this animation in {@link AnimatorEvent}s and `animator.live()`. */
  label?: string;
}
