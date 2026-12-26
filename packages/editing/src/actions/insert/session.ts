import type { BindingOptions, DragSample, InvocationCtx } from '@weasel-js/routing';
import { operandMethods, poseDescriptorOf, SNAP_ANGLE_STEP, snapMods, type PoseDescriptor } from '@weasel-js/core/engine';
import type { OperandsDep, InsertGestureContext, InsertBehavior, InsertPoint, InsertDep, CommitSelection, PlaneMap } from '@weasel-js/core/engine';
import { resolveParams } from '@weasel-js/routing';
import type { InsertParams, Op, NodeId, Scene } from '@weasel-js/core';
import { runBehaviorStart } from '@weasel-js/core';
import { createSpanSnap, type SpanSnap, pointerStateOf, gestureReaders, type GestureReaders, insertSite, type LayerPlaneOf } from '@weasel-js/core';
import { moveGestureAdapter } from '../move/gestureAdapter';
import { insertKind } from './shape';

/** What an insert captured at press. Nothing here changes during the drag.
 *  The deps are captured because the dispatcher builds the deps bag once, on
 *  `start`: every later pump event carries `deps: {}`. */
export interface InsertSession {
  readonly dep: InsertDep;
  /** For the text kind's drop-into-the-caret step. */
  /** Snaps the drag's start and current point, so the live preview and the
   *  committed geometry agree. Freehand pencil samples are deliberately NOT
   *  snapped — a grid-quantized freehand trail is a staircase, not a stroke. */
  readonly snap: SpanSnap;
  /** The active binding's opts — re-resolved on every read so thunked
   *  params see the latest tool state (e.g. polygon `sides` after ArrowUp). */
  readonly opts: BindingOptions<Partial<InsertParams>> | undefined;
  /** What was selected before the draw cleared it, to put back on cancel. */
  readonly priorSelection: readonly NodeId[];
  /** Behaviors from `opts.behaviors`; empty when none were bound. */
  readonly behaviors: readonly InsertBehavior<unknown>[];
  /** Reused gesture context handed to behaviors. Its `start` is the start
   *  point after `onStart` shaped it and Space carried it; at release, the
   *  start the shape is drawn from, the behaviors' `onMove` answers included. */
  readonly gestureCtx: InsertGestureContext<unknown>;
  /** For committing a behavior's `Op[]`. */
  readonly scene: Scene<unknown, string, unknown> | undefined;
  /** How far the behaviors' `onStart` moved the start off where the snap put
   *  it at press. A carry keeps it. */
  readonly startShift: InsertPoint;
  /** Where the node lands. The one part of the session a drag changes: moving
   *  the shape mid-draw carries it. */
  readonly place: InsertPlace;
  readonly applyOps: ((ops: Op[], label: string) => void | boolean) | undefined;
  readonly selection: OperandsDep | undefined;
  /** How the camera's world maps into the one the drag is measured in (`InsertEnds.plane`), read now. */
  readonly plane: () => PlaneMap | null;
  /** What measures the node where it lands (`insertLanding`). */
  readonly descriptor: PoseDescriptor<unknown>;
}

/** The point that picks an insert's container (`InsertEnds.site`), and the
 *  container it picks. */
export interface InsertPlace {
  site: InsertPoint;
  /** The container a commit now would land the node in, as the `insert` dep
   *  picks it (`insertSite`): null for the top of the tree. Read whenever it
   *  is needed, since the container can be left, deleted, or closed mid-drag. */
  readonly parent: () => NodeId | null;
}

/** The selection change an insert's commit carries: from what the press
 *  cleared back to nothing, so undo restores it. None when nothing was cleared. */
export function clearedSelection(prior: readonly NodeId[]): CommitSelection | undefined {
  return prior.length > 0 ? { from: prior, selectNode: false } : undefined;
}

/** Put back the selection the press cleared, for a draw that ends without
 *  committing. */
export function restoreSelection(session: Pick<InsertSession, 'priorSelection' | 'selection'>): void {
  if (session.priorSelection.length > 0) session.selection?.set([...session.priorSelection]);
}

/** What the latest pump event left. Replaced, not mutated, by the next. */
export interface InsertFrame {
  /** The raw (unsnapped) pointer in world space. */
  readonly pointer: InsertPoint;
  /** Pointer trail accumulated by the dispatcher in world space; pencil-kind
   *  commits read it. */
  readonly points: ReadonlyArray<DragSample> | null;
  /** Alt inverts the binding's nominal `originMode` (corner ⇄ center), so
   *  pressing or releasing it mid-drag flips the preview and the commit
   *  without the dispatcher re-routing to another binding. */
  readonly altHeld: boolean;
  /** The endpoints after the snap session and the behaviors. */
  readonly shaped: { start: InsertPoint; current: InsertPoint };
  readonly reach: InsertReach;
}

/** Where a frame's snapped end sat from its unshaped start, for a carry to keep. */
export interface InsertReach {
  /** The end the behaviors were handed. */
  readonly proposed: InsertPoint;
  /** The end snapped about the start they left. */
  readonly turned: InsertPoint;
}

/** Capture an insert at press. Null with no `insert` dep. Clears the
 *  selection and runs each behavior's `onStart`. */
export function beginInsert(
  ctx: InvocationCtx<InsertParams>,
  opts: BindingOptions<Partial<InsertParams>> | undefined,
): { session: InsertSession; readers: GestureReaders; frame: InsertFrame } | null {
  const dep = ctx.deps.insert;
  if (!dep) return null;

  // Starting a draw retires any prior selection — the lingering halo
  // around an unrelated node while the user is drawing a new shape is
  // just visual noise, and it primes the UX bug where a drag that
  // continues over the selected node would otherwise drive the move
  // action via fall-through. The clear is unconditional: the user has
  // committed to "I'm making a new thing" by engaging a creation tool.
  const selection = ctx.deps.operands;
  const priorSelection = selection ? [...selection.get()] : [];
  if (selection && priorSelection.length > 0) {
    selection.set([]);
  }

  let start: ReturnType<typeof pressStart>;
  try {
    start = pressStart(ctx, opts, selection);
  } catch (err) {
    restoreSelection({ priorSelection, selection });
    throw err;
  }
  const { place, snap, behaviors, readers, gestureCtx, startPoint, startShift } = start;

  const session: InsertSession = {
    dep,
    snap,
    opts,
    priorSelection,
    behaviors,
    gestureCtx,
    scene: ctx.deps.scene,
    startShift,
    place,
    applyOps: ctx.deps.applyOps,
    selection,
    plane: readers.plane,
    descriptor: poseDescriptorOf(ctx.deps.poseDescriptor),
  };
  const frame: InsertFrame = {
    pointer: { x: ctx.world.x, y: ctx.world.y },
    points: ctx.drag?.points ?? null,
    altHeld: ctx.modifiers.alt,
    shaped: { start: startPoint, current: startPoint },
    reach: { proposed: { x: 0, y: 0 }, turned: { x: 0, y: 0 } },
  };
  return { session, readers, frame };
}

/** Snap the insert's start in the container it lands in, and run each behavior's
 *  `onStart`. A throw closes the snap session it opened. */
function pressStart(
  ctx: InvocationCtx<InsertParams>,
  opts: BindingOptions<Partial<InsertParams>> | undefined,
  selection: OperandsDep | undefined,
) {
  const scene = ctx.deps.scene;
  const { insertInto, canDropInto } = ctx.deps;
  // The press's view maps the world the drag is measured in into each layer's, so a page on another plane is found where it shows.
  const planeOf = viewPlaneOf(ctx.deps.view);
  const place: InsertPlace = {
    site: { x: ctx.world.x, y: ctx.world.y },
    parent: () => (scene ? insertSite(scene, { at: place.site, into: insertInto?.get(), canDropInto, ...(planeOf ? { planeOf } : {}) }).parent : null),
  };
  const constrain = () => (insertKind(resolveParams(opts?.params)) === 'line' ? { step: SNAP_ANGLE_STEP } : undefined);
  const snap = createSpanSnap(ctx.deps.snap, constrain, () => {
    const parent = place.parent();
    return parent === null ? {} : { parent };
  });
  try {
    const behaviors = (opts?.behaviors ?? []) as InsertBehavior<unknown>[];
    const readers = gestureReaders(ctx.deps);
    const origin = snap.start({ x: ctx.world.x, y: ctx.world.y }, snapMods(ctx)).point;
    const gestureCtx: InsertGestureContext<unknown> = {
      start: origin,
      current: origin,
      snap: null,
      modifiers: { ...ctx.modifiers },
      pointer: pointerStateOf(ctx.world, ctx),
      view: readers.view(),
      plane: readers.plane(),
      kitSettings: readers.kitSettings,
      scratch: {},
    };
    // With no scene the `insert` dep mints the node itself, and no adapter exists to hand over.
    if (scene) gestureCtx.adapter = moveGestureAdapter(scene, undefined, operandMethods(selection));
    runBehaviorStart(behaviors, gestureCtx);
    // A snap target in range outranks a behavior's own snapping.
    if (snap.startHeld()) gestureCtx.start = origin;
    const startPoint: InsertPoint = gestureCtx.start;
    snap.anchor(startPoint);
    const startShift = { x: startPoint.x - origin.x, y: startPoint.y - origin.y };
    return { place, snap, behaviors, readers, gestureCtx, startPoint, startShift };
  } catch (err) {
    snap.close();
    throw err;
  }
}

/** A view's `planeOf` (`ViewApi.planeOf`), bound, or null for a view with none. */
export function viewPlaneOf(view: unknown): LayerPlaneOf | null {
  const v = view as { planeOf?: LayerPlaneOf } | undefined;
  return v?.planeOf ? (layer) => v.planeOf!(layer) : null;
}
