import type { NodeId, PoseDescriptor } from '@weasel-js/core';
import type { Animator } from '@weasel-js/animator';

/**
 * Configuration for a `d3Bind` binding: how data keys map to scene nodes, and
 * what the binding needs in order to place and animate them.
 */
export interface D3BindOptions<TData, TPose> {
  /** Stable id derivation per datum — the binding diffs old vs new state by this key. `join()` throws on two data sharing one, and on a key the scene already gives a node other than a mark on the binding's layer. */
  key: (d: TData, i: number) => string;
  /** Which scene layer the binding enters, updates and exits leaves on. Defaults to the one a top-level insert goes on (`insertLayerOf`): the first unlocked and shown. */
  layer?: string;
  /** Animator used by `.transition()` chains. Optional — only required if a
   *  transition is actually spawned. Calling `.transition()` without it throws. */
  animator?: Animator;
  /** Pose descriptor with `lerp(from, to, t)`. Default `RECT_POSE_DESCRIPTOR`
   *  (lerps x/y/width/height, turns rotation the short way, lerps a linear matrix). Override for non-rect poses
   *  (e.g. `pathPoseDescriptor`). */
  poseDescriptor?: PoseDescriptor<TPose>;
}

/**
 * Builder produced by `d3Bind`. Configure with `.pose()` / `.payload()` / `.enterFrom()`,
 * then call `.join()` to emit the diff as one batched scene mutation and receive
 * a chainable `D3Selection`. `TPayload` is the scene's node data type, which
 * `d3Bind` infers from the scene it is given; `TPayloadMapped` is whether `.payload()`
 * has been called, which `.join()` requires unless an empty object is a `TPayload`.
 */
export interface D3Binding<TData, TPose, TPayload = Record<string, unknown>, TPayloadMapped extends boolean = false> {
  /** Per-datum pose. Called for both enter (initial scene pose) and update (target). */
  pose(fn: (d: TData, i: number) => TPose): this;

  /** Per-datum data payload. Replaces the leaf's existing data on update. Without it,
   *  an entering leaf's data is `{}`, so `.join()` requires it where `{}` is no `TPayload`. */
  payload(fn: (d: TData, i: number) => TPayload): D3Binding<TData, TPose, TPayload, true>;

  /** Optional initial pose for ENTER nodes — `.transition()` will animate from this
   *  to the declared `.pose()`. Defaults to the same pose (entries snap in). */
  enterFrom(fn: (d: TData, i: number) => TPose): this;

  /** Take over the EXIT set (d3's `join(enter, update, exit)` exit callback).
   *  Without it, `.join()` removes exiting leaves in its own batch. With it,
   *  they stay in the scene and `fn` receives them as a selection whose data
   *  is each node's scene payload — typically to run
   *  `exit.transition()…remove().end()`. A key that comes back in a later
   *  join while its node is still exiting cancels that node's pending
   *  removal and rebinds it as an UPDATE. */
  exit(fn: (exit: D3Selection<TPayload, TPose>) => void): this;

  /** Emit the diff against the scene as one batched op group. Returns the merged
   *  selection (enter + update). Order of the selection matches the order of the
   *  bound `data` array. A hole in a sparse array is no datum: it is skipped, and the
   *  index every mapper and the selection see counts only the data present.
   *  To keep the joined pose when a transition is already running, call
   *  `.join().interrupt()` (or pass the running transition's name to `interrupt`). */
  join(
    this: [TPayloadMapped] extends [true] ? unknown
      : Record<never, never> extends TPayload ? unknown
      : { readonly 'd3Bind: .join() needs .payload() to map the node data this scene requires': never },
  ): D3Selection<TData, TPose>;
}

/**
 * The bound, post-join set of leaves. Carries per-node prior poses, which the first
 * `.transition()` to start on a node tweens it from, and a stable id-per-datum mapping.
 */
export interface D3Selection<TData, TPose> {
  /** Node ids in the same order as the bound data. */
  readonly ids: readonly NodeId[];
  /** Bound data, in registration order. */
  readonly data: readonly TData[];

  /** Filter to a subset by predicate. The returned selection shares the prior
   *  poses: a transition on either that starts on a node first tweens it from there. */
  filter(pred: (d: TData, i: number) => boolean): D3Selection<TData, TPose>;

  /** Iterate. Returns this for chaining. */
  each(fn: (d: TData, id: NodeId, i: number) => void): this;

  /** Spawn a transition. Throws if `D3BindOptions.animator` wasn't supplied. */
  transition(name?: string): D3Transition<TData, TPose>;

  /** Interrupt the transitions named `name` (the unnamed ones if omitted) running or waiting
   *  to run on these nodes, as each transition's own `interrupt()` does for them. */
  interrupt(name?: string): this;
}

/**
 * Transition handle backed by an `Animator` (`useAnimator`'s or `createHostedAnimator`'s). Nothing runs until
 * `.end()` is called on this transition or on any transition chained to it;
 * starting one starts the whole chain.
 */
export interface D3Transition<TData, TPose = unknown> {
  /** How long each item's tweens run, in ms; 250 unless set. Throws a `RangeError` on `NaN`. */
  duration(ms: number): this;
  ease(fn: (t: number) => number): this;
  /** Per-item delay, in ms. On a chained transition it counts from the moment that
   *  item's previous transition ended. An infinite delay never starts the item. Throws a
   *  `RangeError` on `NaN`; a function answering `NaN` for an item warns and starts it at once. */
  delay(ms: number | ((d: TData, i: number) => number)): this;
  /** Per-item target pose. The first transition to start on a node after its join
   *  tweens it from its prior pose, by default to the pose `.join()` set; any other
   *  tweens from where the node stands, and without `.pose()` leaves the pose alone. */
  pose(fn: (d: TData, i: number) => TPose): this;
  /** A custom tween, applied each frame by `apply`. A transition runs one tween per `name`:
   *  another of the same name replaces it, as in d3. Without `interpolate`, a number, numeric
   *  array or numeric record tweens as the animator tweens it; any other value interrupts its item. */
  tween<TValue>(opts: {
    name: string;
    from: (d: TData, i: number) => TValue;
    to: (d: TData, i: number) => TValue;
    interpolate?: (from: TValue, to: TValue) => (t: number) => TValue;
    apply: (d: TData, id: NodeId, value: TValue) => void;
  }): this;
  /** `'end'` once every item has finished; `'interrupt'` instead once any was interrupted,
   *  by `interrupt()`, a selection's `interrupt`, or a transition of the same name starting
   *  on its node. */
  on(event: 'start' | 'end' | 'interrupt', fn: () => void): this;
  /** A transition that starts on each item once this one finishes that item,
   *  with the same name and this one's duration and ease (d3's
   *  `transition.transition()`). Interrupting this one interrupts it too. */
  transition(): D3Transition<TData, TPose>;
  /** Remove each node from the scene when this transition ends on it (d3's
   *  `transition.remove()`), as an undoable delete. An interrupted node is
   *  not removed, nor one that left the scene mid-transition — even if
   *  another node has since taken its id. */
  remove(): this;
  end(): Promise<void>;
  interrupt(): void;
}
