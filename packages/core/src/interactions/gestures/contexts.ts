/**
 * The contexts each action hands its behaviors: the fields every action shares,
 * and what each action's gesture adds to them.
 */
import type { PlaneMap } from 'core/viewport/parallax';
import type { Op } from 'core/ops/types';
import type { LassoSelectAdapter, MoveAdapter, SnapTarget } from 'core/adapters/types';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { View } from 'core/viewport/view';
import type { KitSettingsStore } from '@weasel-js/react';
import type { ModifierState } from '@weasel-js/routing';
import type { GestureFrames } from './frames';
import type { InsertPoint, LassoSelectPose } from './types';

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
  readonly snap: SnapTarget<TPose> | null;
  readonly modifiers: Readonly<ModifierState>;
  readonly pointer: Readonly<PointerState>;
  /**
   * Camera of the view the input landed in (a `<CanvasView>`'s own, not the
   * surface's), current as of this frame; under a parallax `plane`, the view
   * derived for that plane, so a screen-pixel length read through it is in the
   * plane's units. `null` where no view answered; a screen-pixel length then
   * reads as one world unit.
   */
  readonly view: View | null;
  /**
   * How the camera's world maps into the world this gesture's poses are in,
   * when that is a parallax plane; absent or null otherwise. The camera draws
   * its guides and grid in its own world, so a snap strategy carries them
   * through this before comparing them with a pose.
   */
  readonly plane?: PlaneMap | null;
  /**
   * The kit settings of the canvas the gesture runs on (its `kitSettings` dep),
   * for a behavior or snap strategy to read a reach or threshold the moment it
   * uses one. Absent or null where nothing published a store.
   */
  readonly kitSettings?: KitSettingsStore | null;
  /**
   * Per-gesture mutable store, fresh at every gesture start. Keys should be
   * namespaced by behavior name to avoid collisions: `'behaviorName'` for a
   * single value, `'behaviorName.field'` for sub-keys. Two behaviors sharing a
   * key will silently clobber each other.
   */
  readonly scratch: Record<string, unknown>;
}

/**
 * The context move, clone, and rotate behaviors receive: a pose per dragged
 * id. Behaviors shape the gesture by what `onMove` returns, not by writing
 * here.
 */
export interface GestureContext<TPose, TNode extends { id: string } = { id: string }> extends GestureContextBase<TPose> {
  readonly draggedIds: readonly string[];
  /**
   * Each id's pose at the start. A move's is as the node stores it, which
   * `frames.toWorld` reads in world; a clone's and a rotate's are already in
   * world, in the plane the gesture is measured in, and go through no frame.
   */
  readonly origin: ReadonlyMap<string, TPose>;
  /**
   * Each id's pose where the gesture shows it, in the same frame as `origin`.
   * During `onMove` that is where the behaviors before this one leave it:
   * under the translation or turn the behavior is handed as `proposed`, or,
   * for a move's or a clone's id, at the pose one of them gave it. During
   * `onEnd` it holds each id where the shaped gesture leaves it, which is
   * where the default commit puts it.
   */
  readonly current: ReadonlyMap<string, TPose>;
  /**
   * Frame math over the scene the gesture edits; see {@link GestureFrames}.
   * Set by move, rotate, and clone.
   */
  readonly frames?: GestureFrames<TPose>;
  /**
   * The translation that carries one pose's bounds onto another's, measured by
   * the canvas's pose descriptor. Set by move and clone; a behavior that knows where a
   * node should land returns it as its `transform`.
   */
  readonly offset?: (from: TPose, to: TPose) => { dx: number; dy: number };
  /**
   * The ops that move the followers (nodes whose `dependsOn` places them) whose
   * page changes when each id in `landed` is reparented under its value, read
   * before the edit applies. Set by move; a behavior that reparents appends them.
   * A follower nested under a landed id moves with it by that id's entry in
   * `carriedBy`, the world translation the behavior gives it, or stays where it
   * is without one; the behavior then writes neither it nor what it holds.
   * `null` when a follower would land in a singular frame, where it cannot
   * keep its place: the behavior refuses its commit then.
   */
  readonly followerOps?: (
    landed: ReadonlyMap<string, string | null>, label?: string,
    carriedBy?: ReadonlyMap<string, { dx: number; dy: number }>,
  ) => Op[] | null;
  readonly adapter: MoveAdapter<TNode, TPose>;
  /**
   * Whether the container `parentId` takes what this gesture would put in it
   * (`childVerdict`), as the scene and the `canDropInto` dep stand now: the
   * dragged roots on a move, and on a clone the copies, which it is told of as `arriving`. Set by move and
   * clone; a behavior that drops into a container of its own finding asks it.
   */
  readonly admits?: (parentId: string) => boolean;
  /**
   * Run the gesture's frame again at the pointer's last place and show it, for
   * a behavior whose answer changed with no input to carry it: a dwell timer
   * elapsing while the pointer is held still. Set by move and clone; a no-op
   * before the first move.
   */
  readonly refresh?: () => void;
}

/**
 * The context a resize's constraints receive. A resize shapes one box for the
 * whole selection, so the context holds that box, not a pose per id.
 */
export interface ResizeGestureContext extends GestureContextBase<Bounds> {
  /** The selection the resize was pressed on, not the ids it writes. */
  readonly draggedIds: readonly string[];
  /**
   * The box the constraints rule, at the start: a lone target's bounds in the
   * frame it is drawn in, or the box around every target, either outset by the
   * stroke as drawn. One box for the whole selection.
   */
  readonly startBox: Readonly<Bounds>;
  /** The box as the last frame landed it, after the constraints, in the frame of `startBox`. */
  readonly currentBox: Readonly<Bounds>;
  /** Frame math over the scene, read in the nodes' stored poses, not in boxes. */
  readonly frames: GestureFrames<unknown>;
  /** Reads the scene. Its poses are the nodes' stored ones, whatever they are. */
  readonly adapter: MoveAdapter<{ id: string }, unknown>;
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
  readonly current: Readonly<InsertPoint>;
  /**
   * Reads the scene. Absent when the insert runs with no scene, where the
   * `insert` dep mints the node itself; its poses are the nodes' stored ones.
   */
  readonly adapter?: MoveAdapter<{ id: string }, unknown>;
}

/** The context a lasso-select's behaviors receive: the gesture's start and
 *  live pose, and an adapter over the `lassoSelect` dep. The live vertex array
 *  is in `scratch` under `'lassoSelect.vertices'`. */
export interface LassoSelectGestureContext extends GestureContextBase<LassoSelectPose> {
  /** The pointer and Shift as they were at the press. */
  readonly start: Readonly<LassoSelectPose>;
  /** The pointer at the last sample, with Shift as held at the start. */
  readonly current: Readonly<LassoSelectPose>;
  /** Under `lassoSelectAction`, answers `getSelection`, `setSelection`,
   *  `hitTestArea`, `hitTestLasso`, and `applyOps` from the `lassoSelect` dep. */
  readonly adapter: LassoSelectAdapter;
}
