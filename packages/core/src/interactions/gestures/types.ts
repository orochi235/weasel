import type { PlaneMap } from 'core/viewport/parallax';
import type { Op } from 'core/ops/types';
import type { LassoSelectAdapter, MoveAdapter, SnapTarget } from 'core/adapters/types';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { View } from 'core/viewport/view';
import type { KitSettingsStore } from '@weasel-js/react';

import type { ModifierState, OngoingOverlay } from '@weasel-js/routing';
import type { CursorSpec } from '@weasel-js/cursor';
import type { GestureFrames } from './frames';
export type { GestureFrames, ModifierState };

/** Pointer position in world coords, and in client coords when the event carried them
 *  (a keystroke, a UI-driven trigger, and a synthetic probe do not). */
export interface PointerState {
  worldX: number;
  worldY: number;
  clientX?: number;
  clientY?: number;
}

/**
 * What every action's behavior context carries, whatever the action: the
 * input as of this frame, the camera it landed in, and a per-gesture store.
 * Each action's behaviors get a context of their own that extends this one
 * with what that action's gesture has: {@link GestureContext} for move,
 * clone, and rotate; {@link ResizeGestureContext}; {@link InsertGestureContext};
 * {@link LassoSelectGestureContext}.
 */
export interface GestureContextBase<TPose> {
  /** The container slot a behavior announced through its `onMove` result's
   *  `snap`, not the `snap` dep's answer. Only move and clone behaviors
   *  announce one; it stays `null` elsewhere. */
  snap: SnapTarget<TPose> | null;
  modifiers: ModifierState;
  pointer: PointerState;
  /**
   * Camera of the view the input landed in (a `<CanvasView>`'s own, not the
   * surface's), current as of this frame; under a parallax `plane`, the view
   * derived for that plane, so a screen-pixel length read through it is in the
   * plane's units. `null` where no view answered; a screen-pixel length then
   * reads as one world unit.
   */
  view: View | null;
  /**
   * How the camera's world maps into the world this gesture's poses are in,
   * when that is a parallax plane; absent or null otherwise. The camera draws
   * its guides and grid in its own world, so a snap strategy carries them
   * through this before comparing them with a pose.
   */
  plane?: PlaneMap | null;
  /**
   * The kit settings of the canvas the gesture runs on (its `kitSettings` dep),
   * for a behavior or snap strategy to read a reach or threshold the moment it
   * uses one. Absent or null where nothing published a store.
   */
  kitSettings?: KitSettingsStore | null;
  /**
   * Per-gesture mutable store, fresh at every gesture start. Keys should be
   * namespaced by behavior name to avoid collisions: `'behaviorName'` for a
   * single value, `'behaviorName.field'` for sub-keys. Two behaviors sharing a
   * key will silently clobber each other.
   */
  scratch: Record<string, unknown>;
}

/**
 * The context move, clone, and rotate behaviors receive: a pose per dragged
 * id. Behaviors shape the gesture by what `onMove` returns, not by writing
 * here.
 */
export interface GestureContext<TPose, TNode extends { id: string } = { id: string }> extends GestureContextBase<TPose> {
  draggedIds: string[];
  /**
   * Each id's pose at the start. A move's is as the node stores it, which
   * `frames.toWorld` reads in world; a clone's and a rotate's are already in
   * world, in the plane the gesture is measured in, and go through no frame.
   */
  origin: Map<string, TPose>;
  /**
   * Each id's pose as the action proposes it this frame, in the same frame as
   * `origin`. During `onMove` it is the pose before any behavior answered: it
   * is set once per frame, ahead of the behaviors, and does not follow what an
   * earlier behavior returned. A behavior that must account for earlier
   * behaviors' answers reads the `proposed` argument `onMove` is handed, which
   * carries them. During `onEnd` it holds each id where the shaped gesture
   * leaves it.
   */
  current: Map<string, TPose>;
  /**
   * Frame math over the scene the gesture edits; see {@link GestureFrames}.
   * Set by move, rotate, and clone.
   */
  frames?: GestureFrames<TPose>;
  /**
   * The translation that carries one pose's bounds onto another's, measured by
   * the canvas's pose descriptor. Set by move and clone; a behavior that knows where a
   * node should land returns it as its `transform`.
   */
  offset?: (from: TPose, to: TPose) => { dx: number; dy: number };
  /**
   * The ops that move the followers (nodes whose `dependsOn` places them) whose
   * page changes when each id in `landed` is reparented under its value, read
   * before the edit applies. Set by move; a behavior that reparents appends them.
   * `null` when a follower would land in a singular frame, where it cannot
   * keep its place: the behavior refuses its commit then.
   */
  followerOps?: (landed: ReadonlyMap<string, string | null>, label?: string) => Op[] | null;
  adapter: MoveAdapter<TNode, TPose>;
  /**
   * Run the gesture's frame again at the pointer's last place and show it, for
   * a behavior whose answer changed with no input to carry it: a dwell timer
   * elapsing while the pointer is held still. Set by move and clone; a no-op
   * before the first move.
   */
  refresh?: () => void;
}

/**
 * The context a resize's constraints receive. A resize shapes one box for the
 * whole selection, so the context holds that box, not a pose per id.
 */
export interface ResizeGestureContext<TPose extends Bounds = Bounds> extends GestureContextBase<TPose> {
  /** The selection the resize was pressed on, not the ids it writes. */
  draggedIds: string[];
  /**
   * The box the constraints rule, at the start: a lone target's bounds in the
   * frame it is drawn in, or the box around every target, either outset by the
   * stroke as drawn. One box for the whole selection.
   */
  startBox: TPose;
  /** The box as the last frame landed it, after the constraints, in the frame of `startBox`. */
  currentBox: TPose;
  /** Frame math over the scene, read in the nodes' stored poses, not in boxes. */
  frames: GestureFrames<unknown>;
  /** Reads the scene. Its poses are the nodes' stored ones, whatever they are. */
  adapter: MoveAdapter<{ id: string }, unknown>;
}

/**
 * The context an insert's behaviors receive. The node has no id until the
 * commit, so the context holds the gesture's points, not a pose per id.
 */
export interface InsertGestureContext<TPose = unknown> extends GestureContextBase<TPose> {
  /**
   * The drag's start point, in world. An `onStart` may move it by assigning a
   * new point, unless a snap target in range holds it; at release it is the
   * start the shape is drawn from, the behaviors' `onMove` answers included.
   */
  start: InsertPoint;
  /** The drag's live end point, in world, as the behaviors before this one left it this frame. */
  current: InsertPoint;
  /**
   * Reads the scene. Absent when the insert runs with no scene, where the
   * `insert` dep mints the node itself; its poses are the nodes' stored ones.
   */
  adapter?: MoveAdapter<{ id: string }, unknown>;
}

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
 *
 * `defaultTransient`: when one behavior of a move, resize, rotate or insert
 * sets it and the binding leaves `transient` unset, the gesture commits
 * through `scene.untracked` (no history entry); insert honors it only for
 * a commit a behavior's ops make. An explicit `transient` wins.
 */
export interface ActionBehavior<
  TPose,
  TProposed,
  TMoveResult,
  TEnd extends BehaviorEnd = BehaviorEnd,
  TCtx extends GestureContextBase<TPose> = GestureContextBase<TPose>,
> {
  defaultTransient?: boolean;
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
   * released with nothing to commit, or refused by a container its ops
   * dropped something into, and true otherwise: the action or
   * a behavior made the commit, a behavior claiming it with no ops
   * included. For move, resize, and rotate it is the value `onRunEnd`
   * receives.
   */
  onSettled?(ctx: TCtx, committed: boolean): void;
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
  /** Replace the proposed transform. Applied uniformly to every id. */
  transform?: GroupTransform;
  /** Preview poses for individual ids, each in its node's stored frame. For
   *  a dragged id the pose replaces the group transform this frame: a
   *  behavior that will commit its nodes where one translation cannot put
   *  them, such as a slot each — except a descendant a moving frame
   *  carries, which rides its frame whatever is posed for it. Any other id
   *  is shown there for this frame only, and committing it is the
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
  /** The action's default translate commit for the dragged roots in `ids`
   *  and the descendants that follow them, by the drag as the behaviors
   *  shaped it. For a behavior that claims the commit but places only some of
   *  the nodes: it returns these beside its own ops. An id that is not a
   *  dragged root is ignored. */
  translateOps(ids: Iterable<string>): Op[];
  /** Where the pointer was let go, in world coordinates; without one on the
   *  release, the last move's. `ctx.pointer` always holds the last move's. */
  pointer: { x: number; y: number };
}

/** A behavior on a move — shapes the proposed transform during a drag.
 *  Behaviors receive a `GroupTransform` and return a `BehaviorResult` shaping
 *  it. The `proposed` each `onMove` is handed carries the answers of the
 *  behaviors before it; its context's `current` does not. */
export interface MoveBehavior<TPose> extends ActionBehavior<TPose, GroupTransform, BehaviorResult<TPose>, MoveEnd, GestureContext<TPose>> {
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
export interface ResizeProposed<TPose extends Bounds> {
  pose: TPose;
  anchor: ResizeAnchor;
  /** Whether the drag holds the box to its starting aspect (`snap.constrain`, Shift), so a
   *  constraint that reshapes the box keeps the aspect too. */
  aspect?: boolean;
}

/** Per-frame result a `BoundsConstraint.onMove` can return to override the proposed pose. */
export interface ResizeMoveResult<TPose extends Bounds> {
  pose?: TPose;
}

/** A bounds-frame constraint plugged into `resizeAction`.
 *  Reads/writes `{x,y,width,height}` and can override the proposed pose
 *  on each frame (e.g. lock-aspect, clamp-min-size, snap-to-grid). Its
 *  context holds the one box the resize shapes (`startBox`, `currentBox`). */
export type BoundsConstraint<TPose extends Bounds> = ActionBehavior<
  TPose,
  ResizeProposed<TPose>,
  ResizeMoveResult<TPose>,
  BehaviorEnd,
  ResizeGestureContext<TPose>
>;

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
>;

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
>;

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

/** The context a lasso-select's behaviors receive: the gesture's start and
 *  live pose, and an adapter over the `lassoSelect` dep. The live vertex array
 *  is in `scratch` under `'lassoSelect.vertices'`. */
export interface LassoSelectGestureContext extends GestureContextBase<LassoSelectPose> {
  /** The pointer and Shift as they were at the press. */
  start: LassoSelectPose;
  /** The pointer at the last sample, with Shift as held at the start. */
  current: LassoSelectPose;
  /** Under `lassoSelectAction`, answers `getSelection`, `setSelection`,
   *  `hitTestArea`, `hitTestLasso`, and `applyOps` from the `lassoSelect` dep. */
  adapter: LassoSelectAdapter;
}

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
 *  every copy, and a snap target to announce. */
export type CloneBehaviorResult<TPose> = Pick<BehaviorResult<TPose>, 'transform' | 'snap'>;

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
  /** The ops that make the copies, select them, and put each copied root under
   *  `parentId`: at its pose in `poses`, in world, or where the drag left it
   *  when it has none there. Keyed by the original's id. For a behavior that
   *  claims the commit to drop the copies into a container. `null` when a copy
   *  would land in a singular frame, where it cannot keep its place. */
  copyOps(placement: { parentId: string | null; poses: ReadonlyMap<string, TPose> }): Op[] | null;
}
