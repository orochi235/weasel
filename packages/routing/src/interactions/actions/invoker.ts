/**
 * Invoker — pluggable invocation strategy for an Action.
 *
 * An Action's `invoker` field describes how it's run. `immediate` invokers
 * fire once (delete, align, undo). `ongoing` invokers open a phase machine
 * driven by the dispatcher (move, resize, pinch-zoom).
 */

import type { ModifierState, ResizeAnchor } from '../../vocabulary';
import type { ClaimableGesture, IngestItem } from '@weasel-js/gestures';
import type { Point } from '@weasel-js/geom';

import type { CursorSpec } from '@weasel-js/cursor';
import type { DepSchema } from '../../index';
import type { OngoingOverlay } from './overlay';
import type { ProposedNode } from './proposedNode';
import type { BindingOptions } from './bindingOpts';

export type { ModifierState } from '../../vocabulary';

/** A 2D point in either world or screen coordinates; geom's `Point`. */
export type Point2 = Point;

/**
 * A point in the space the dispatcher's `clientToWorld` maps the pointer into:
 * the world, on a 2D canvas. A host with a camera of its own, such as a
 * `@weasel-js/kernel3d` scene, passes identity, so there it is the pane's
 * screen point and the deps reading it cast a ray through the camera they
 * close over. Every world point the dispatcher hands out, and every dep
 * payload it reaches, is one of these.
 */
export type WorldPoint = Point2;

/** Exclusive hits can restrict which gestures they bar. */
export type AffordanceClaim =
  | { strength: 'exclusive'; claimedKinds?: readonly ClaimableGesture[] }
  | { strength?: 'shared'; claimedKinds?: undefined };

/**
 * Which UI affordance was hit at pointerdown. Populated by the dispatcher when
 * the `affordanceAt` thunk is provided to `useGestureDispatcher`.
 *
 * `kind` is a discriminator string:
 *   - `'handle:top-left'` / `'handle:top-right'` / `'handle:bottom-left'` /
 *     `'handle:bottom-right'` — corner resize handles.
 *   - `'handle:top'` / `'handle:right'` / `'handle:bottom'` / `'handle:left'` —
 *     edge resize handles.
 *   - `'rotate-handle'` — the rotation affordance.
 *   - `'anchor:N'` — a path anchor at index N.
 */
export type AffordanceHit = AffordanceClaim & {
  /** Discriminator string, e.g. `'handle:bottom-right'`. */
  kind: string;
  /** Id of whatever produced this hit — a kit affordance's `id`, or the
   *  registered layer's id. */
  owner?: string;
  /** UI floating over the canvas, a HUD, rather than chrome on its document: a binding targeting
   *  `THROUGH_CHROME` (the hand, the eyedropper) does not reach through it, so it takes the press under any tool. */
  floats?: boolean;
  /** World-space fixed/pivot point. For resize: opposite corner. For rotate: pivot. */
  fixedPoint?: { x: number; y: number };
  /** Which nodes this affordance belongs to. */
  targetIds?: string[];
  /** Set only when `kind` matches `'handle:*'`: which corner or edge stays
   *  fixed during a resize; `'free'` on the axis an edge handle leaves alone. */
  anchor?: ResizeAnchor;
  /** Cursor to show while the pointer hovers this affordance (no gesture in
   *  flight). Unset falls through to action-cursor prediction, then to the
   *  active tool's cursor. */
  cursor?: CursorSpec;
  /**
   * Free-form payload from whatever produced the hit, carried through to the
   * matching action untouched. Kit affordances set it to the region's `initialScratch` when
   * one exists; it also exists for
   * a registered layer's own chrome, where the hit-test already resolved
   * *which* of its pieces was hit.
   */
  payload?: unknown;
};

/**
 * One accumulated point on a drag trail: world-space position plus whatever
 * stylus state the originating `PointerEvent` carried.
 *
 * The stylus fields are absent for mouse/touch on browsers that don't report
 * them, and for synthetic events.
 */
export interface DragSample extends WorldPoint {
  /** 0..1. Mouse/touch report 0.5 while a button is held, per the spec. */
  pressure?: number;
  /** Degrees, ±90. Zero for mouse/touch. */
  tiltX?: number;
  /** Degrees, ±90. Zero for mouse/touch. */
  tiltY?: number;
}

/** Per-invocation runtime context the dispatcher hands to an Invoker.
 *  Gesture-kind-specific fields (`drag`, `wheel`, `multiTouch`, `key`) are
 *  populated only for matching gesture kinds. `P` is the params the action reads. */
export interface InvocationCtx<P = Record<string, unknown>> {
  /** Where the input landed, or (0, 0) for one with no position: a key, a
   *  multitouch, a UI control. `gatePoint` tells the two apart. */
  world: WorldPoint;
  /** The point the action's `enabled` was asked at for this input: where it
   *  landed, but for a double-click its press. Absent where the gate had none. */
  gatePoint?: WorldPoint;
  /**
   * The pointer in client/screen pixels, for an action that has to place DOM
   * at the pointer. Absent on every invocation whose event carries no client
   * coordinates — a keystroke, a UI-driven trigger, a synthetic probe — so
   * read it with a fallback rather than assuming a point.
   *
   * A view-mutating drag wants `drag.screenDelta`, not the difference of two
   * of these: world deltas are self-referential mid-pan, and so is any delta
   * taken across a view change.
   */
  screen?: Point2;
  modifiers: ModifierState;
  /** The action's deps on `start`. A gesture's later callbacks are handed an
   *  empty bag. A UI control's updates and end carry the deps it began with,
   *  except when a cancel-all ends it, with an empty bag. So for both, a handle
   *  commits through the deps its `start` was given. */
  deps: ActionDeps;
  drag?: {
    start: WorldPoint;
    current: WorldPoint;
    delta: Point2;
    /**
     * Drag delta in the surface's own CSS pixels from the drag origin: client
     * pixels, or through the host's `clientToLocal` where it supplies one, so
     * a canvas under a scaled ancestor pans with the pointer. Use this — never
     * `delta` — for any action whose effect
     * mutates the viewport itself (pan, view-zoom), because world-space
     * deltas become self-referential as the view shifts mid-drag.
     *
     * Absent when the underlying pointer events carried no
     * `clientX`/`clientY`.
     */
    screenDelta?: Point2;
    affordance?: AffordanceHit;
    /**
     * Full pointermove history for the current drag, in world space, with
     * per-sample stylus state when the browser reported it. On a release it
     * ends at the point the pointer lifted, which has no stylus state of its
     * own unless a move had reached it.
     * Available only during `onMove` and `onEnd` calls (not on `start`).
     *
     * During `onMove` this is the dispatcher's live accumulator, and it grows
     * under you — read it, don't retain it. On `onEnd` it is a snapshot, so
     * that is where an action that keeps the trail should take it.
     */
    points?: DragSample[];
    /** What the action's {@link OngoingInvoker.watch} opened for this drag, from `start` on. */
    watch?: DragWatch;
  };
  wheel?: { deltaX: number; deltaY: number; deltaZ: number };
  /** One `pinch` sample: `scale` is a multiplier since the previous sample,
   *  `rotation` degrees since it. See `PinchEvent`. */
  pinch?: { scale: number; rotation: number };
  multiTouch?: {
    /** CSS pixels from the top-left of the view the gesture runs in — the
     *  canvas, or a `<CanvasView>`'s rect. Neither `world` nor `screen`: it is
     *  the space that view's camera (`view`) anchors `zoomAt` in, so passing it
     *  through `clientToWorld` removes the origin twice. */
    centroid: Point2;
    /** Distance between the two primary pointers, in CSS pixels. */
    spread: number;
    /** Degrees the line between the two primary pointers has turned since
     *  the gesture began, clockwise positive. It keeps counting past a half
     *  turn. Zero where the events carry no `MultiTouchEvent.angle`. */
    rotation: number;
    /**
     * Pinch-zoom geometry, populated while a multitouch handle is in flight.
     * `startSpread` is the spread at the moment the gesture began.
     */
    pinch?: {
      startSpread: number;
      currentSpread: number;
      /** View-local, same as the enclosing `centroid`. */
      centroid: Point2;
    };
  };
  key?: { key: string; repeat: boolean };
  /**
   * Set on the end of a pointer drag whose release the page never saw, read off a later move with no button held (and
   * on that release where it is fed to the drag as a move first): where the button came up is unknown, and `world` is
   * where the pointer came back, not where it was let go. Absent on every other event.
   */
  unseenRelease?: true;
  /** What a carry over the surface brings: its payload, as `startCarry` was
   *  handed it. Present for every event of a `carry` binding's gesture. */
  carry?: { type: string; value: unknown };
  /** What a drop or a paste brings, and which of the two brought it: the `items` an immediate action's params carry. */
  arrival?: { items: readonly IngestItem[]; via: 'drop' | 'paste' };
  /**
   * The view the input landed in, as the surface's view resolver assigned it:
   * a view id, or `null` for the surface's own camera. Absent where no
   * surface routed the input — a UI-driven trigger, a bare dispatcher.
   */
  viewId?: string | null;
  /**
   * Per-invocation parameters. Populated by `ActionsRegistry.begin()` for
   * UI-driven ongoing actions (color picker, opacity slider), on `start` even
   * when begun with none. The gesture
   * dispatcher does not populate this field; gesture-driven actions receive
   * params via `BindingOptions.params` on `start` (the `opts` arg).
   */
  params?: Partial<P>;
  /**
   * Which of the action's `modifierRoles` are held for this event, by role
   * id. The dispatcher fills it on every event of a gesture whose action
   * declares roles; absent otherwise. Read it through `roleReader`, which
   * falls back to the roles' default keys where it is absent.
   */
  roles?: Readonly<Record<string, boolean>>;
}

export { resolveParams, type BindingOptions } from './bindingOpts';

/** The deps an action receives, composed per call from what it `requires`.
 *  Each name resolves to its {@link DepSchema} entry, and is absent when no
 *  source registered it; a name nothing has declared passes through as
 *  `unknown`. */
export interface ActionDeps extends Partial<DepSchema> {
  [k: string]: unknown;
}

export type { OngoingOverlay, OverlayRole } from './overlay';
export type { ProposedNode } from './proposedNode';

/** Node data proposed by a gesture, and the data it used to build the proposal. */
export interface PreviewData {
  readonly base: unknown;
  readonly value: unknown;
}

/** Handle returned from an `OngoingInvoker.start`. The dispatcher pumps
 *  `onMove` on subsequent input events of the same gesture and calls
 *  `onEnd` exactly once (with `'commit'` on natural completion or `'cancel'`
 *  on pointercancel, blur, escape, a hand-off, `cancelAll` (a tool switch or
 *  unmount), or a finger landing mid-multitouch). */
export interface OngoingHandle<P = Record<string, unknown>> {
  /**
   * Optional logical action kind — a stable, human-readable tag the
   * dispatcher exposes via `getActiveAction()`, e.g. `'marquee'`, `'move'`,
   * `'resize'`, `'pan'`.
   *
   * When omitted, `getActiveAction().kind` reports `null` even though a
   * handle is in flight.
   */
  kind?: string;

  /**
   * Whether the view scrolls while this drag holds the pointer near the
   * canvas's edge, with the drag seeing its world point move as it does: for
   * a drag that places or reaches content, such as a move, a resize, an
   * insert, or a marquee. A canvas without edge panning ignores it.
   */
  autoPan?: boolean;

  /**
   * The cursor this gesture shows now, read after every move. Wins over the
   * action's `activeCursor`, for a cursor that follows the gesture — the
   * rotate glyph turning about its pivot. `undefined` defers to the action.
   */
  cursor?(): CursorSpec | undefined;

  /**
   * A move of the gesture. Return `'pass'` from a pointer drag's move to hand
   * the drag off: the dispatcher ends this handle with `'cancel'`, offers the
   * drag as it was pressed to every other candidate in rank order, and the one
   * that takes it starts as if it had won the press, then sees this move. With
   * no taker the drag is over. A drag never returns to an action that passed it.
   */
  onMove?(ctx: InvocationCtx<P>): void | 'pass';
  onEnd?(ctx: InvocationCtx<P>, reason: 'commit' | 'cancel'): void;

  /**
   * Commit this gesture again, as it ended, with `params` in place of the ones it read: what lets a drag of an
   * action declaring `params` be the tree's last operation, kept when its `onEnd('commit')` leaves one history
   * entry. The keeper calls it after undoing that entry and putting back the selection the gesture started on.
   * Recompute the commit from what the gesture recorded (its start state, the pointer as it ended or every move
   * when the path taken matters, the modifiers held), never the live pointer, and commit one entry as `onEnd`
   * did. `params` is every param the gesture resolved at its end with the panel's values laid over them; read
   * them instead of `opts.params`. It may run any number of times. A gesture that cannot be recomputed
   * faithfully leaves it out, and its action gets no panel. Answer `false` when the replay committed nothing (a
   * dep declined the new params): the keeper then redoes the entry it undid, so the operation stays as it was.
   */
  replay?(params: Partial<P>): void | false;

  /**
   * Params this gesture's commit took from what it edited rather than from its binding, read once it has ended:
   * a held warp's own grid and tolerance, say, which the binding's settings do not reach. The last-operation
   * panel shows them over the resolved params, and `replay` is handed them, so a change to one field leaves the
   * rest as the gesture found them.
   */
  params?(): Readonly<Partial<P>>;

  /**
   * Optional preview surface: the in-flight state the canvas's preview-ghost
   * layer renders on top of the committed scene during the gesture.
   *
   * `previewIds()` enumerates the displaced node ids; `previewPose(id)`
   * returns the interim pose for one of them (shape opaque — the canvas
   * casts to its `TPose` parameter). `previewIds` returning `null`, or
   * omitted, means "no preview this gesture". An id with no `previewPose`
   * is shown at its effective pose: an action that publishes its poses to
   * the scene's pose overrides, as move, resize and rotate do, leaves
   * `previewPose` out rather than answering the same pose twice. `<SceneCanvas>`
   * also shows both answers to the scene as overrides (core's
   * `publishPreviews`), so what derives from a previewed node follows it.
   */
  /** Each reader gets the full membership, including when several readers ask in one frame. */
  previewIds?(): Iterable<string> | null;
  previewPose?(id: string): unknown | null;

  /**
   * Ids of nodes the gesture's commit would delete, shown gone while it is in flight: the preview ghost leaves
   * them out, and `<SceneCanvas>` hides them in the scene (core's `publishPreviews`), so nothing paints, picks or
   * measures them until the gesture ends. A canceled gesture shows them again.
   */
  previewRemoves?(): Iterable<string> | null;

  /**
   * Hear that what the handle shows changed with no input to carry it, as a
   * behavior's dwell elapsing with the pointer held still does. The
   * dispatcher listens while the handle is in flight and notifies its own
   * subscribers, so the host redraws. Changes during nested input or UI steps
   * are delivered when the outermost step finishes. Returns the unsubscribe.
   */
  subscribe?(changed: () => void): () => void;

  /**
   * Subset of `previewIds()` the ghost layer paints at full opacity. The
   * ghost alpha says "this is in flight under the pointer"; a node the
   * gesture merely displaces — a layout sibling reflowing into its
   * destination slot — is not, and reads better settled. Honored at
   * subtree-root granularity.
   */
  previewOpaqueIds?(): Iterable<string> | null;

  /**
   * When `false`, the preview-ghost layer paints the ghost AND the source
   * node stays visible at its committed pose, as a clone wants. Defaults to
   * `true`: the ghost replaces the source during the gesture.
   */
  previewHidesSource?: boolean;

  /**
   * Per-id data preview. Give the data used to build it as `base`, whether captured at the press or
   * read live. Its changes are applied to the data currently shown. Return `undefined` for no proposal.
   */
  previewData?(id: string): PreviewData | undefined;

  /**
   * The nodes this gesture would add, as it would add them: the part of a
   * preview `previewIds` cannot name, since the scene holds no such node. The
   * gesture's view draws them with its ghost, each in its place among its
   * siblings' ghosts, and `publishPreviews` shows them to every other view of
   * the scene. `previewPose` and `previewData` are not asked about one;
   * `previewOpaqueIds` may name it. Answer the same object for a node that
   * has not changed, so what paints it can keep its work.
   */
  previewAdds?(): Iterable<ProposedNode> | null;

  /**
   * Optional chrome surface: a non-ghost visual (marquee rectangle, lasso
   * polyline) painted while the gesture is in flight — one, or a list for a
   * gesture showing several runs at once. Returning `null`, or omitting the
   * method, means "no overlay this gesture". Read it through
   * {@link overlaysOf}, which answers a list either way.
   */
  overlay?(): OngoingOverlay | readonly OngoingOverlay[] | null;

  /**
   * A wheel turned while this gesture is in flight — scrubbing a value the
   * drag is using, say. Return `true` to claim the wheel, so no wheel binding
   * (the viewport's zoom or pan) sees it; anything else lets it through.
   * Omit it and the wheel goes to the bindings as usual.
   */
  onWheel?(ctx: InvocationCtx<P>): boolean | void;
}

/** Fire-once invocation. Runs to completion synchronously (or fires off an
 *  async side-effect; the registry doesn't wait). `P` is the params the
 *  action reads: each may be absent, since a tuning, a binding and a palette
 *  each pass what they pass. */
export interface ImmediateInvoker<P = Record<string, unknown>> {
  timing: 'immediate';
  /** `params` can come from a matched binding, a command palette variant, an explicit
   *  registry call, or a tuning. Supply sensible defaults for omitted values.
   *
   *  Return `'pass'` when, having looked at the event, there is nothing to do
   *  with it — a scroll already at the end of its range — and the dispatcher
   *  walks on to the next matching binding, as for a declined `enabled()`.
   *  From a binding an exclusive claim admitted, it passes the claim on too:
   *  once every admitted binding has had the input, those the claim barred do.
   *  Prediction cannot run the invoker, so it still names this action. */
  run(deps: ActionDeps, params?: Partial<P>): void | 'pass';
}

/** Phase-machine invocation. `start` opens the phase and returns the handle
 *  the dispatcher pumps. A one-shot input (a key, a click, a wheel, a pinch, a
 *  drop or a paste: anything but a press, a held key, a multitouch or a carry)
 *  has nothing to pump, so its handle's `onEnd` commits right after `start`. */
export interface OngoingInvoker<P = Record<string, unknown>> {
  timing: 'ongoing';
  /** This invoker may return a handle with `replay`. Last Operation seals history before its start. */
  replays?: true;
  start(ctx: InvocationCtx<P>, opts?: BindingOptions<Partial<P>>): OngoingHandle<P>;
  /**
   * Screen travel, in CSS pixels, a pointer drag makes before the dispatcher calls `start`; a
   * binding's own `dragThresholdPx` wins over it. Until then the gesture is held for this action and
   * nothing else takes it, and a release short of it ends the gesture with `start` never called.
   * A drag whose input carries no client point (a programmatic one) starts at its first move.
   * Unset, the action starts once the press is a drag at all (`gestures.dragPx`). An action bound to
   * the press itself (`pointerDown`) starts there, whatever this says.
   */
  dragThresholdPx?: number;
  /**
   * Opened at a pointer drag's press, with the press's context, before a drag threshold holds `start` back; and at a
   * hand-off, for the action taking the drag, with the trail drawn so far. What it returns is told of every sample the
   * dispatcher adds to the drag's trail, whether or not the handle has an `onMove` to hear it, and reaches `start` and
   * each callback after as `ctx.drag.watch`. For an action whose samples mean something only under state read as each
   * arrives, such as the camera a sample's world point was measured by.
   */
  watch?(ctx: InvocationCtx<P>): DragWatch | undefined;
}

/** What an action keeps of a pointer drag's trail as it is drawn: {@link OngoingInvoker.watch}. */
export interface DragWatch {
  /** `trail`, the drag's trail as it is now, gained the samples past the length it had when last told: the press's own
   *  first (or the trail a hand-off went on from), and a release's last. Read it, don't retain it. */
  sampled(trail: readonly DragSample[]): void;
}

/** Pluggable invocation strategy for an Action, reading params `P`. */
export type Invoker<P = Record<string, unknown>> = ImmediateInvoker<P> | OngoingInvoker<P>;
