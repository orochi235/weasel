import type { MutableGestureContext } from '../mutableGestureContext';
import type { BindingOptions, DragSample, InvocationCtx, NodeId } from '@weasel-js/routing';
import { operandMethods, poseDescriptorOf, SNAP_ANGLE_STEP, snapMods, type PoseDescriptor } from '@weasel-js/core/engine';
import type { OperandsDep, InsertGestureContext, InsertBehavior, InsertPoint, InsertDep, CommitSelection, PlaneMap, SnapMods } from '@weasel-js/core/engine';
import { resolveParams } from '@weasel-js/routing';
import type { ContainerRefusal, InsertParams, Scene } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { runBehaviorStart } from '@weasel-js/core';
import { createSpanSnap, type SpanSnap, pointerStateOf, gestureReaders, type GestureReaders, insertSite, type LayerPlaneOf } from '@weasel-js/core';
import { moveGestureAdapter } from '../move/gestureAdapter';
import { insertKind } from './shape';
import { abandonStart } from '../endRun';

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
  readonly gestureCtx: MutableGestureContext<InsertGestureContext<unknown>>;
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
  readonly planeOf: LayerPlaneOf | null;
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
  /** The container that refuses a commit now, and why; null where none does. */
  readonly refusal: () => ContainerRefusal | null;
}

/** Whether the selection is still what the press left it, empty: a host that selected other nodes during the draw
 *  owns the selection now, and the press's clear no longer does. */
function clearStillHolds(session: Pick<InsertSession, 'selection'>): boolean {
  return (session.selection?.get().length ?? 0) === 0;
}

/** The selection change an insert's commit carries: from what the press
 *  cleared back to nothing, so undo restores it. None when nothing was cleared, or when something was selected
 *  since, which the commit leaves alone. */
export function clearedSelection(session: Pick<InsertSession, 'priorSelection' | 'selection'>): CommitSelection | undefined {
  return session.priorSelection.length > 0 && clearStillHolds(session)
    ? { from: session.priorSelection, selectNode: false }
    : undefined;
}

/** Put back the selection the press cleared, for a draw that ends without
 *  committing, unless something was selected since. */
export function restoreSelection(session: Pick<InsertSession, 'priorSelection' | 'selection'>): void {
  if (session.priorSelection.length > 0 && clearStillHolds(session)) session.selection?.set([...session.priorSelection]);
}

export function insertBehaviorFrame(ctx: InsertGestureContext<unknown>): InsertFrame['behavior'] {
  const { scratch: _scratch, ...published } = ctx;
  return published;
}

/** What a frame was shaped with beside the pointer and the keys (`frameInputs`). */
export interface InsertFrameInputs {
  /** The container it lands in. */
  readonly parent: NodeId | null;
  readonly userRotation: number;
  /** The resolved params, as a key; `null` when they cannot be written as one, which compares as changed. */
  readonly params: string | null;
}

/** What the latest accepted pump event left: everything a move changes, so a
 *  move that is refused or throws leaves the last accepted one whole. Replaced,
 *  not mutated, by the next. */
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
  /** The end as the snap placed it, before the behaviors. */
  readonly aim: InsertPoint;
  /** Added to the pointer before the end snaps: where a carry left the end from the pointer, so resizing resumes
   *  from the carried end. */
  readonly offset: InsertPoint;
  /** The snap's landings for the shaped start and end (`InsertEnds.landings`). */
  readonly landings: { readonly start?: unknown; readonly end?: unknown };
  /** The point that picks the container (`InsertEnds.site`). */
  readonly site: InsertPoint;
  /** The start before `onMove` shaped it: snapped, with the `onStart` shift, carried. */
  readonly origin: InsertPoint;
  /** The start as pressed and carried, unsnapped. */
  readonly rawStart: InsertPoint;
  readonly startLanding: unknown;
  /** The keys the start last snapped under. */
  readonly startMods: SnapMods;
  /** How far carries have moved the shape in all, which an explicit `center` param moves by too. */
  readonly carried: InsertPoint;
  readonly inputs: InsertFrameInputs;
  readonly behavior: Omit<InsertGestureContext<unknown>, 'scratch'>;
  /** The resize's final snap query. A press or carry only queried its start. */
  readonly endQuery?: { point: InsertPoint; mods: SnapMods; about?: InsertPoint };
  readonly carryModifiers?: InvocationCtx['modifiers'];
}

/** What a frame was shaped with beside the pointer and the keys: the container it lands in, the user's turn, and
 *  the params resolved. A release whose inputs differ from its last frame's is shaped again. */
export function frameInputs(session: Pick<InsertSession, 'opts' | 'place'>, userRotation: number): InsertFrameInputs {
  return { parent: session.place.parent(), userRotation, params: paramsKey(resolveParams(session.opts?.params)) };
}

/** Whether two frames' inputs would shape the same frame. */
export function sameInputs(a: InsertFrameInputs, b: InsertFrameInputs): boolean {
  return a.parent === b.parent && a.userRotation === b.userRotation && a.params !== null && a.params === b.params;
}

/** The resolved params as a key two resolutions compare by; `null` for a value JSON cannot write. */
function paramsKey(params: unknown): string | null {
  try {
    return JSON.stringify(params) ?? '';
  } catch {
    return null;
  }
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
  let started: ReturnType<typeof pressStart> | undefined;
  try {
    if (priorSelection.length > 0) selection?.set([]);
    const start = pressStart(ctx, opts, selection);
    started = start;
    const { place, snap, behaviors, readers, gestureCtx, startPoint, startShift, planeOf } = start;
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
      planeOf,
      descriptor: poseDescriptorOf(ctx.deps.poseDescriptor),
    };
    return { session, readers, frame: initialFrame(session, ctx, startPoint) };
  } catch (err) {
    if (started) {
      const { snap, behaviors, gestureCtx } = started;
      abandonStart({ end: () => snap.close() }, { behaviors, ctx: gestureCtx, hold: undefined });
    }
    try {
      restoreSelection({ priorSelection, selection });
    } catch { /* Preserve the startup error. */ }
    throw err;
  }
}

function initialFrame(session: InsertSession, ctx: InvocationCtx, startPoint: InsertPoint): InsertFrame {
  const startLanding = session.snap.landingAt('start', startPoint);
  return {
    pointer: { x: ctx.world.x, y: ctx.world.y },
    points: ctx.drag?.points ?? null,
    altHeld: ctx.modifiers.alt,
    shaped: { start: startPoint, current: startPoint },
    aim: startPoint,
    offset: { x: 0, y: 0 },
    landings: startLanding !== undefined ? { start: startLanding } : {},
    site: { ...session.place.site },
    origin: startPoint,
    rawStart: { x: ctx.world.x, y: ctx.world.y },
    startMods: snapMods(ctx),
    startLanding,
    carried: { x: 0, y: 0 },
    inputs: frameInputs(session, 0),
    behavior: insertBehaviorFrame(session.gestureCtx),
  };
}

/** Snap the insert's start in the container it lands in, and run each behavior's
 *  `onStart`. A throw closes the snap session it opened, and cancels and settles the behaviors once they started. */
function pressStart(
  ctx: InvocationCtx<InsertParams>,
  opts: BindingOptions<Partial<InsertParams>> | undefined,
  selection: OperandsDep | undefined,
) {
  const scene = ctx.deps.scene;
  const { insertInto, canDropInto } = ctx.deps;
  // The press's view maps the world the drag is measured in into each layer's, so a page on another plane is found where it shows.
  const planeOf = viewPlaneOf(ctx.deps.view);
  const landing = () => (scene ? insertSite(scene, { at: place.site, into: insertInto?.get(), canDropInto, ...(planeOf ? { planeOf } : {}) }) : null);
  const place: InsertPlace = {
    site: { x: ctx.world.x, y: ctx.world.y },
    parent: () => landing()?.parent ?? null,
    refusal: () => landing()?.refusal ?? null,
  };
  const constrain = () => (insertKind(resolveParams(opts?.params)) === 'line' ? { step: SNAP_ANGLE_STEP } : undefined);
  const snap = createSpanSnap(ctx.deps.snap, constrain, () => {
    const parent = place.parent();
    return parent === null ? {} : { parent };
  });
  const behaviors = (opts?.behaviors ?? []) as InsertBehavior<unknown>[];
  /** The behaviors' context once their `onStart` ran: from then on a throw must cancel and settle them. */
  let started: InsertGestureContext<unknown> | null = null;
  try {
    const readers = gestureReaders(ctx.deps);
    const origin = snap.start({ x: ctx.world.x, y: ctx.world.y }, snapMods(ctx)).point;
    const gestureCtx: MutableGestureContext<InsertGestureContext<unknown>> = {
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
    if (scene) gestureCtx.adapter = moveGestureAdapter(scene, undefined, operandMethods(selection), poseDescriptorOf(ctx.deps.poseDescriptor));
    // A throw here has cleaned up the behaviors that started already.
    runBehaviorStart(behaviors, gestureCtx);
    started = gestureCtx;
    // A snap target in range outranks a behavior's own snapping.
    if (snap.startHeld()) gestureCtx.start = origin;
    const startPoint: InsertPoint = gestureCtx.start;
    snap.anchor(startPoint);
    const startShift = { x: startPoint.x - origin.x, y: startPoint.y - origin.y };
    return { place, snap, behaviors, readers, gestureCtx, startPoint, startShift, planeOf };
  } catch (err) {
    // Once the behaviors have started, nothing else will cancel or settle them: no handle exists yet.
    if (started) abandonStart({ end: () => snap.close() }, { behaviors, ctx: started, hold: undefined });
    else snap.close();
    throw err;
  }
}

/** A view's `planeOf` (`ViewApi.planeOf`), bound, or null for a view with none. */
export function viewPlaneOf(view: unknown): LayerPlaneOf | null {
  const v = view as { planeOf?: LayerPlaneOf } | undefined;
  return v?.planeOf ? (layer) => v.planeOf!(layer) : null;
}
