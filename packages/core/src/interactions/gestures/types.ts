import type { Rect } from '@weasel-js/geom';
import type { Op } from 'core/ops/types';
import type { SnapTarget } from 'core/adapters/types';
import type { Bounds } from 'core/viewport/fitViewToBounds';

import type { ModifierState, OngoingOverlay } from '@weasel-js/routing';
import type { CursorSpec } from '@weasel-js/cursor';
import type { GestureFrames } from './frames';
import type { GestureContext, GestureContextBase, InsertGestureContext, LassoSelectGestureContext, ResizeGestureContext } from './contexts';
export type { GestureFrames, ModifierState };
export type {
  GestureContext, GestureContextBase, InsertGestureContext, LassoSelectGestureContext, PointerState, ResizeGestureContext,
} from './contexts';

/**
 * Generalized base behavior. Each hook defines an alias that pins the
 * proposed-pose shape (TProposed) and the onMove return shape (TMoveResult).
 * onEnd runs on commit for every behavior, in order, and the first
 * non-undefined return wins (Op[] = commit those, null = abort, undefined =
 * defer); later answers are ignored. So a behavior holding state outside the
 * gesture (published guides, a timer) releases it in onEnd even when an
 * earlier behavior decides, or throws: every onEnd still runs, the first
 * error is rethrown after, and nothing commits. `end.answered` says the
 * commit is already decided, by an earlier behavior answering or throwing or
 * by the action claiming it before any behavior ran: a behavior that acts on
 * the scene itself from onEnd (starts an animation, applies ops) only cleans
 * up then. A canceled gesture (Esc, pointercancel) runs every
 * behavior's `onCancel` instead, which releases the same state. `TEnd` is
 * what `onEnd` is told; an action with more to offer than `BehaviorEnd`
 * extends it (`MoveEnd`). `TCtx` is the context every hook receives, which
 * each action fills in with what its gesture has (`GestureContext` for move,
 * clone, and rotate; `ResizeGestureContext`; `InsertGestureContext`;
 * `LassoSelectGestureContext`); it defaults to the fields they all share.
 */
export interface ActionBehavior<
  TPose,
  TProposed,
  TMoveResult,
  TEnd extends BehaviorEnd = BehaviorEnd,
  TCtx extends GestureContextBase<TPose> = GestureContextBase<TPose>,
> {
  onStart?(ctx: TCtx): void;
  onMove?(ctx: TCtx, proposed: TProposed): TMoveResult | void;
  onEnd?(ctx: TCtx, end: TEnd): Op[] | null | void;
  onCancel?(ctx: TCtx): void;
  /**
   * Called once per gesture, for every behavior the gesture started — each
   * one before any whose `onStart` threw, whether or not it has an `onStart`
   * of its own — after
   * the commit's ops have applied (or the cancel has run) and after the
   * gesture's preview overrides are dropped. `committed` is false when the
   * gesture was canceled, aborted by a behavior (`onEnd` returned `null`),
   * released with nothing to commit, or refused by a lock its ops met or a
   * container they dropped something into, and true otherwise: the action or
   * a behavior made the commit, a behavior claiming it with no ops
   * included. An empty insert claim restores the previous selection and
   * settles with false. For move, resize, and rotate it is the value `onRunEnd`
   * receives.
   */
  onSettled?(ctx: TCtx, committed: boolean): void;
}

/** The history preference a move, resize, rotate, or insert behavior can carry. */
export interface TransientBehavior {
  /** Defaults the gesture to an untracked commit when the binding leaves `transient` unset.
   *  Insert applies this preference only to a commit made by a behavior's ops. */
  defaultTransient?: boolean;
}

/** What a behavior's `onEnd` is told about the commit, beside the gesture. */
export interface BehaviorEnd {
  /** The commit is already decided, so this one's answer is ignored: an
   *  earlier behavior's `onEnd` answered or threw, or the action claimed the
   *  commit before any behavior ran (`runBehaviorEnd`), which tells even the
   *  first behavior so. */
  answered: boolean;
}

// ----- move -----

/**
 * The translation a drag proposes and its behaviors shape, applied identically
 * to every dragged id so a multi-select gesture cannot drift apart. Resize and
 * rotate behaviors answer in their own terms (`ResizeMoveResult`,
 * `RotateMoveResult`), not through this.
 */
export type GroupTransform = { kind: 'translate'; dx: number; dy: number };

/**
 * Per-frame result a `MoveBehavior.onMove` can return. `snap` announces a
 * visual snap target.
 */
export interface BehaviorResult<TPose> {
  /** Replace the proposed transform. Applied uniformly to every id: one an
   *  earlier behavior posed moves by as much as this differs from the
   *  transform it was handed. */
  transform?: GroupTransform;
  /** Poses for individual ids, each in its node's stored frame. For a
   *  dragged id the pose stands in for the group transform: a behavior puts
   *  its nodes where one translation cannot, such as a slot each. The
   *  behaviors after it, the preview, and the default commit all read the id
   *  there, with what follows it moved as far — except a descendant a moving
   *  frame carries, which rides its frame whatever is posed for it. Any
   *  other id is shown there for this frame only, and committing it is the
   *  behavior's job; where a layout drop reflows the same id with no reflow
   *  transition, the layout's pose wins. A later behavior's pose for an id
   *  replaces an earlier one's. */
  poses?: ReadonlyMap<string, TPose>;
  /** Ids whose preview paints at full opacity this frame rather than as a
   *  ghost, added to those of the other behaviors. */
  opaque?: Iterable<string>;
  snap?: SnapTarget<TPose> | null;
  /** Chrome to paint beside the drag this frame, added to the other behaviors'. */
  overlays?: readonly OngoingOverlay[];
  /** The cursor the drag shows this frame, in place of the action's own. A
   *  later behavior's replaces an earlier one's. */
  cursor?: CursorSpec;
}

/** What a move behavior's `onEnd` is told. */
export interface MoveEnd extends BehaviorEnd {
  /** Withdraw a snap this behavior announced if its target no longer accepts the release. */
  withdrawSnap?(target: SnapTarget<unknown>): void;
  /** The action's default translate commit for the dragged roots in `ids`
   *  and the descendants that follow them, where the drag as the behaviors
   *  shaped it shows each. For a behavior that claims the commit but places only some of
   *  the nodes: it returns these beside its own ops. An id that is not a
   *  dragged root is ignored. */
  translateOps(ids: Iterable<string>): Op[];
  /** Where the pointer was let go, in world coordinates; without one on the
   *  release, the last move's. `ctx.pointer` holds the last evaluated frame's pointer,
   * including the release frame when one runs. */
  pointer: { x: number; y: number };
  /** Every node the move carries, by id: the dragged roots and the
   *  descendants that follow them, less any a moving frame carries. For a
   *  behavior that carries the drag on past the release, as `momentum` does.
   *  An action without frames may leave it out; a behavior then takes each
   *  dragged id in `ctx.current` as a root of its own whose stored pose is
   *  its world pose. */
  moved?: ReadonlyMap<string, MovedNode>;
}

/** One node a move carries, as {@link MoveEnd.moved} gives it. */
export interface MovedNode<TPose = unknown> {
  /** The dragged root it travels with: its own id for a root. */
  readonly root: string;
  /** Its pose as it stored it at press. */
  readonly origin: TPose;
  /** The pose it stores once the drag is carried a further world travel
   *  `(dx, dy)` past the release, through its frame and its layer's plane:
   *  `stored(0, 0)` is where the release leaves it. */
  stored(dx: number, dy: number): TPose;
  /** Its world pose after the same further travel, for measuring it against
   *  something in world, as bounds are. */
  world(dx: number, dy: number): TPose;
}

/** A behavior on a move — shapes the proposed transform during a drag.
 *  Behaviors receive a `GroupTransform` and return a `BehaviorResult` shaping
 *  it. The `proposed` each `onMove` is handed carries the transforms the
 *  behaviors before it returned, and its context's `current` holds each id
 *  where they leave it, single-id `poses` included. */
export interface MoveBehavior<TPose> extends ActionBehavior<TPose, GroupTransform, BehaviorResult<TPose>, MoveEnd, GestureContext<TPose>>, TransientBehavior {
  /** What this behavior does on an Alt-drag clone of the selection, whose
   *  binding the select tool gives the move's behaviors through this. A
   *  behavior without one does not run on a clone. */
  clone?: CloneBehavior<TPose>;
}

// ----- resize -----

/** Which corner/edge of the rect stays fixed during a resize. */
import type { ResizeAnchor } from '@weasel-js/routing';
export type { ResizeAnchor };

/** Per-frame proposed resize: pose plus the anchor pinning the opposite corner. */
export interface ResizeProposed {
  pose: Bounds;
  anchor: ResizeAnchor;
  /** Whether the drag holds the box to its starting aspect (`snap.constrain`, Shift), so a
   *  constraint that reshapes the box keeps the aspect too. */
  aspect?: boolean;
}

/** Per-frame result a `BoundsConstraint.onMove` can return to override the proposed pose. */
export interface ResizeMoveResult {
  /** Replaces the four bounds fields and keeps the box frame. */
  pose?: Rect;
}

/** A bounds-frame constraint plugged into `resizeAction`.
 *  Reads/writes `{x,y,width,height}` and can override the proposed pose
 *  on each frame (e.g. lock-aspect, clamp-min-size, snap-to-grid). Its
 *  context holds the one box the resize shapes (`startBox`, `currentBox`). */
export interface BoundsConstraint extends TransientBehavior {
  onStart?: (ctx: ResizeGestureContext) => void;
  onMove?: (ctx: ResizeGestureContext, proposed: ResizeProposed) => ResizeMoveResult | void;
  onEnd?: (ctx: ResizeGestureContext, end: BehaviorEnd) => Op[] | null | void;
  onCancel?: (ctx: ResizeGestureContext) => void;
  onSettled?: (ctx: ResizeGestureContext, committed: boolean) => void;
}

/** Live overlay state for rendering the in-flight resize ghost. */
export interface ResizeOverlay<TPose> {
  id: string;
  currentPose: TPose;
  targetPose: TPose;
  anchor: ResizeAnchor;
  /** Per-leaf scaled poses when the gesture is resizing a group, keyed by
   *  the expanded leaf ids (from `expandIds`). Absent for single-leaf
   *  resizes. */
  leafPoses?: Map<string, TPose>;
}

// ----- rotate -----

export type { RotatedPose } from 'core/geometry/poseDescriptor';

/** Per-frame proposed rotation: pose plus the candidate angle in radians. */
export interface RotateProposed<TPose> {
  pose: TPose;
  /** Proposed rotation angle (radians). */
  rotation: number;
}

/** Per-frame result a `RotateBehavior.onMove` can return to override the proposed turn. */
export interface RotateMoveResult<TPose> {
  /** A pose whose rotation, read through its descriptor, the selection turns to. */
  pose?: TPose;
  /** The angle to turn to, in radians, for a behavior that changes only the
   *  angle. Wins over `pose`. */
  rotation?: number;
}

/** A behavior on a rotate. Its context's `origin` and `current` hold each
 *  turned node's world pose, in the plane the pointer's angle is read in, so a
 *  behavior does not pass them through `frames.toWorld`. */
export type RotateBehavior<TPose> = ActionBehavior<
  TPose,
  RotateProposed<TPose>,
  RotateMoveResult<TPose>,
  BehaviorEnd,
  GestureContext<TPose>
> & TransientBehavior;

/** Live overlay state for rendering the in-flight rotation ghost. */
export interface RotateOverlay<TPose> {
  id: string;
  currentPose: TPose;
  targetPose: TPose;
  /** Origin pose at gesture start. */
  originPose: TPose;
}

// ----- insert -----

/** A single world-space point. Insert tracks two of these (start + current);
 *  bounds and pose are derived per-frame. */
export interface InsertPoint {
  x: number;
  y: number;
}

/** Per-frame proposed insert: the two world points plus their derived bounds and pose. */
export interface InsertProposed<TPose> {
  start: InsertPoint;
  current: InsertPoint;
  bounds: Bounds;
  pose: TPose;
}

/** Per-frame result an `InsertBehavior.onMove` can return to override the start/current points. */
export interface InsertMoveResult {
  /** Override the start point (e.g. snap-to-grid on the anchor). */
  start?: InsertPoint;
  /** Override the current point (e.g. snap the live edge). */
  current?: InsertPoint;
}

/** Behaviors operate over the two world points; bounds and pose are derived
 *  from the (possibly modified) points each frame. Its context's `adapter` is
 *  absent when the insert has no scene. */
export type InsertBehavior<TPose> = ActionBehavior<
  TPose,
  InsertProposed<TPose>,
  InsertMoveResult,
  BehaviorEnd,
  InsertGestureContext<TPose>
> & TransientBehavior;

/** Live overlay state for rendering the in-flight insert preview. */
export interface InsertOverlay<TPose> {
  start: InsertPoint;
  current: InsertPoint;
  /** Axis-aligned bounding rect derived from `start`/`current`. */
  bounds: Bounds;
  /** TPose constructed from `bounds`. */
  pose: TPose;
}

/** Live overlay state for rendering the marquee. */
export interface AreaSelectOverlay {
  start: { worldX: number; worldY: number };
  current: { worldX: number; worldY: number };
  shiftHeld: boolean;
}

// ----- lasso-select -----

/** Pose carried through lasso-select gestures: the world point under the
 *  cursor at gesture start, plus the shift-key state at start. */
export interface LassoSelectPose {
  worldX: number;
  worldY: number;
  shiftHeld: boolean;
}

/** Per-frame proposed lasso state: full vertex history + shift policy. */
export interface LassoSelectProposed {
  vertices: ReadonlyArray<{ x: number; y: number }>;
  shiftHeld: boolean;
}

/** onMove for lasso-select doesn't shape ops; behaviors only need to react
 *  in onEnd. We return void from onMove. */
export type LassoSelectMoveResult = void;

/** A behavior on a lasso-select. */
export type LassoSelectBehavior = ActionBehavior<
  LassoSelectPose,
  LassoSelectProposed,
  LassoSelectMoveResult,
  BehaviorEnd,
  LassoSelectGestureContext
>;

/** Live overlay state for rendering the in-progress polyline + dashed
 *  close-line. */
export interface LassoSelectOverlay {
  vertices: ReadonlyArray<{ x: number; y: number }>;
  current: { worldX: number; worldY: number };
  shiftHeld: boolean;
}

// ----- clone -----

/** What a `CloneBehavior.onMove` can return: the translation to use for
 *  every copy, a pose for individual ones, a snap target to announce, and
 *  the cursor, overlays, and opacity for the drag preview.
 *  `poses` is keyed by the original's id, each in that node's stored frame. */
export type CloneBehaviorResult<TPose> = BehaviorResult<TPose>;

/**
 * A behavior on the `clone` action's binding. It is told the originals: the
 * selected roots as `draggedIds`, with `origin` and `current` holding the
 * world pose of each node a copy is placed from, before and after the drag.
 * `onMove` reshapes the translation; `onEnd` may claim the commit with ops of
 * its own, which land in place of the copies, or abort it with `null`. A move
 * behavior that only reshapes the translation is one of these.
 */
export type CloneBehavior<TPose> = ActionBehavior<TPose, GroupTransform, CloneBehaviorResult<TPose>, CloneEnd<TPose>, GestureContext<TPose>>;

/** What a clone behavior's `onEnd` is told. */
export interface CloneEnd<TPose = unknown> extends BehaviorEnd {
  /** Withdraw a snap this behavior announced if its target no longer accepts the release. */
  withdrawSnap?(target: SnapTarget<unknown>): void;
  /** The ops that make the copies, select them, and put each copied root under
   *  `parentId`: at its pose in `poses`, or where the drag left it when it has
   *  none there. Poses are keyed by the original's id and use the destination
   *  layer's world plane. Convert poses from `ctx.origin` or `ctx.current`
   *  when the destination and edited layers have different parallax. For a behavior that
   *  claims the commit to drop the copies into a container. `null` when a copy
   *  would land in a singular frame, where it cannot keep its place. */
  copyOps(placement: { parentId: string | null; poses: ReadonlyMap<string, TPose> }): Op[] | null;
}
