import type { MutableGestureContext } from '../mutableGestureContext';
import type { BindingOptions, InvocationCtx, OngoingOverlay, NodeId } from '@weasel-js/routing';
import { operandMethods, nodeDescriptors, poseDescriptorForGesture, poseDescriptorOf, isPaged } from '@weasel-js/core/engine';
import { isPathEditPart, resolveParams } from '@weasel-js/routing';
import type { MoveParams, Scene, ReparentOnDrop, SwapOnDrop } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import type { PoseDescriptor, PoseComposition, GestureContext, MoveBehavior, CanDropIntoDep, LayoutDep, LayoutDropTargetMode, NodeAtPointDep, DropVerdict, GeometryProjection, ReflowTransition } from '@weasel-js/core/engine';
import { gestureReaders, type GestureReaders, childVerdict, commitRunOps, readRunLifecycle, runBehaviorStart, type RunLifecycle, transformFinisher, type TransformFinisher, moveSources, swappable } from '@weasel-js/core';
import { layoutDrop } from './behaviors/layoutDrop';
import { reparentOnDrop } from './behaviors/reparentOnDrop';
import { pageDrop } from './behaviors/pageDrop';
import { swapBehavior } from './behaviors/swapOnDrop';
import { holdSession } from './sessionOf';
import { buildGestureContext, captureFrames, capturePlaneRefs, captureStartPoses } from './capture';
import { moveGestureAdapter, type MoveGestureAdapter } from './gestureAdapter';
import { beginDragSnap, type DragSnap } from './dragSnap';
import type { CursorSpec } from '@weasel-js/cursor';
import { outermost } from '@weasel-js/select';
import { landingRoots } from './landing';
import { settleAll } from './layout/glide';
import { abandonStart } from '../endRun';


/** What a move captured at press. Nothing here changes during the drag. */
export interface MoveSession extends DragSnap {
  readonly scene: Scene<unknown, string, unknown>;
  /** The ids the drag was asked to move: the selection, through `expandIds`. */
  readonly selected: readonly string[];
  /** The drag roots: {@link selected}, with a node that derives its pose given way to what it derives from. */
  readonly ids: readonly NodeId[];
  /** {@link ids} less each one another of them holds: what a drop places, the rest riding inside. */
  readonly outer: readonly NodeId[];
  /** Those of {@link outer} a drop puts in a container ({@link landingRoots}); the rest stay in their parents. */
  readonly landing: readonly NodeId[];
  /** Descendants of the roots, previewed along with them. */
  readonly cascadeIds: readonly NodeId[];
  /** Start pose of every root and descendant. */
  readonly startPoses: ReadonlyMap<NodeId, unknown>;
  /** Ids whose frame is itself moving, so they ride it and are not translated. */
  readonly carried: ReadonlySet<NodeId>;
  /** For each moved id stored under a frame: its world pose and the frame's, at press. */
  readonly frames: ReadonlyMap<NodeId, { world: unknown; frameWorld: unknown }>;
  /** Ids grabbed mid-glide, with how far the pose shown stood from the document's. */
  readonly caught: ReadonlyMap<NodeId, { dx: number; dy: number }>;
  /** The transition holding the {@link caught} ids, which settles them whichever one the canvas has by then. */
  readonly catcher: ReflowTransition | null;
  /** Per layer on another plane than the edited one: a point of the first moved id on it, in both. */
  readonly planeRefs: ReadonlyMap<string, { own: { x: number; y: number }; edited: { x: number; y: number } }>;
  readonly view: unknown;
  readonly projection: PoseDescriptor<unknown>;
  readonly descriptorOf: (id: NodeId | string) => PoseDescriptor<unknown>;
  readonly pc: PoseComposition<unknown>;
  /** The binding's behaviors, then the ones the action adds: a swap when
   *  `swapOnDrop` turns one on, a layout drop when the `layout` dep is present, a page drop in a paged scene, and
   *  reparent-on-drop. */
  readonly behaviors: readonly MoveBehavior<unknown>[];
  /** The one of {@link behaviors} whose commit still moves the dragged roots by the drag: reparent-on-drop. */
  readonly translatingDrop: MoveBehavior<unknown>;
  /** Reused across the drag; behaviors mutate its `scratch`. */
  readonly gestureCtx: MutableGestureContext<GestureContext<unknown>>;
  /** Rewritten as each frame's behaviors answer: where the drag stands for the one running now. */
  readonly folding: { delta: MoveDelta };
  readonly adapter: MoveGestureAdapter<unknown>;
  readonly layout: LayoutDep | undefined;
  readonly applyOps?: (ops: Op[], label: string) => void | boolean;
  /** Finishes the committed batch with the other nodes that change with it. */
  readonly finish?: TransformFinisher;
  readonly geometryProjection?: GeometryProjection;
  readonly lifecycle: RunLifecycle;
  readonly nodeAtPoint: NodeAtPointDep | undefined;
  /** Whether a node takes `roots`, by default the roots that land, when a drop sends exactly those there; with
   *  no `canDropInto`, a group does and a mark does not. */
  readonly verdict: (parent: NodeId, roots?: readonly NodeId[]) => DropVerdict;
  /** Whether {@link verdict} lets them land. */
  readonly admits: (parent: NodeId) => boolean;
  /** Whether a `canDropInto` dep is there to refuse with a reason. */
  readonly mayRefuse: boolean;
  /** Read at release: a binding's params may be a thunk. */
  readonly reparentOnDrop: () => ReparentOnDrop;
  /** Which layout container takes the drop, read on each pass for the same reason. */
  readonly layoutDropTarget: () => LayoutDropTargetMode;
  /** Read each frame, as {@link reparentOnDrop} is. */
  readonly swapOnDrop: () => SwapOnDrop;
  /** Whether two nodes may trade places (`swappable`, over the `canSwap` dep). */
  readonly swaps: (a: string, b: string) => boolean;
}

/** The stored pose a behavior gave a dragged id, and the translation the drag stood at when it did: a
 *  translation answered after that moves the pose with the rest. */
export interface PosedAt {
  readonly pose: unknown;
  readonly dx: number;
  readonly dy: number;
}

/** Where a drag takes what it carries: every dragged id by one translation, less those a behavior posed, which
 *  stand at that pose with what follows them. The preview, each behavior, and the commit read a dragged id's
 *  place through `draggedStoredPose` or `draggedWorldPose`, which take the whole of this. */
export interface MoveDelta {
  readonly dx: number;
  readonly dy: number;
  /** By dragged id, root or descendant; never one a moving frame carries. */
  readonly posed: ReadonlyMap<NodeId, PosedAt>;
}

/** A drag that has gone nowhere. */
export const UNMOVED: MoveDelta = { dx: 0, dy: 0, posed: new Map() };

/** What one `onMove` produced. Replaced, not mutated, by the next. */
export interface MoveFrame {
  readonly delta: MoveDelta;
  /** Whether the pointer stands off its press, whatever {@link delta} the behaviors made of it: a drop the
   *  pointer decides still resolves when a behavior holds the pose. */
  readonly dragged: boolean;
  /** Stored-frame pose of every displaced id, roots and descendants, and of
   *  any other id a behavior posed. */
  readonly previews: Map<NodeId, unknown>;
  /** Ids of `previews` whose frame holds something dragged. Shown there, but not drawn as ghosts, which would draw
   *  what is dragged as part of them. */
  readonly holders: ReadonlySet<NodeId>;
  /** Ids the behaviors asked to have painted at full opacity. */
  readonly opaque: ReadonlySet<NodeId>;
  /** What the behaviors asked to have painted beside the drag. */
  readonly overlays: readonly OngoingOverlay[];
  /** The cursor the last behavior to name one asked for; absent, the action's own. */
  readonly cursor?: CursorSpec;
}

/** What the behaviors the action builds itself read of the drag they belong
 *  to. Neither is readable from `onStart`, which runs before the session
 *  exists. */
export interface MoveGesture {
  session(): MoveSession;
  /** The latest frame: the previous one while an `onMove` is running. */
  frame(): MoveFrame;
  /** Where the behaviors before it leave the drag, for an `onMove` that is running. */
  proposed(): MoveDelta;
  /** How many frames the drag has tried, a refused or throwing one included: state a behavior keeps from
   *  its `onMove` is the latest frame's only while this reads what it did then. */
  tries(): number;
}

function verdictOf(
  canDropInto: CanDropIntoDep | undefined,
  ids: readonly NodeId[],
  scene: Scene<unknown, string, unknown>,
): (parent: NodeId, roots?: readonly NodeId[]) => DropVerdict {
  return (parent, roots = ids) => childVerdict(scene, parent, roots as readonly string[], canDropInto);
}

/** Capture a drag at press. Null when there is nothing to move. Runs each
 *  behavior's `onStart`. `reads` tells the behaviors appended to the
 *  binding's own about the drag's frames. */
export function beginMove(
  ctx: InvocationCtx<MoveParams>,
  opts: BindingOptions<Partial<MoveParams>> | undefined,
  reads: Omit<MoveGesture, 'session' | 'proposed'>,
): { session: MoveSession; readers: GestureReaders } | null {
  const selection = ctx.deps.operands;
  const scene = ctx.deps.scene;
  const projection = poseDescriptorForGesture(poseDescriptorOf(ctx.deps.poseDescriptor));
  const layout = ctx.deps.layout;
  const applyOps = ctx.deps.applyOps;
  const geometryProjection = ctx.deps.geometryProjection;
  const finish = transformFinisher(ctx.deps);

  if (!selection || !scene) return null;
  const pc = scene.composition;
  // Anchors, segments, and poise grips sit on the selected body, and this binding ties the
  // path-edit drags' on specificity; with no mode registry to filter move out, declining is what
  // lets them through.
  if (isPathEditPart(ctx.drag?.affordance)) return null;

  const params = resolveParams(opts?.params);
  const expandIds = params?.expandIds;
  const selected = [...selection.get()] as string[];
  const asked = expandIds ? expandIds(selected) : selected;
  const ids = moveSources(scene, asked) as NodeId[];
  if (ids.length === 0) return null;

  const reflow = layout?.reflow ?? null;
  const { startPoses, cascadeIds, caught } = captureStartPoses(scene, ids, reflow, projection);
  const { carried, frames } = captureFrames(scene, ids, startPoses);

  // Everything a move does beyond translating is a behavior: the binding's
  // own, then the layout drop, then, in a paged scene, the page drop, then
  // reparent-on-drop. On release the first to
  // answer owns the commit, so each preempts the ones after it. A swap the
  // `swapOnDrop` param turns on comes ahead of the drops, which it preempts.
  let session!: MoveSession;
  const folding = { delta: UNMOVED };
  const gesture: MoveGesture = { session: () => session, proposed: () => folding.delta, ...reads };
  const layoutBehavior = layout ? layoutDrop(gesture) : null;
  const pageBehavior = isPaged(scene) ? pageDrop(gesture) : null;
  // In a paged scene the page drop draws the refusal of every root's landing, reparents included.
  const reparent = reparentOnDrop(gesture, pageBehavior !== null);
  const behaviors: MoveBehavior<unknown>[] = [
    ...((opts?.behaviors ?? []) as MoveBehavior<unknown>[]),
    swapBehavior({}, (s) => s.swapOnDrop() === 'dwell'),
    ...(layoutBehavior ? [layoutBehavior] : []),
    ...(pageBehavior ? [pageBehavior] : []),
    reparent,
  ];
  const lifecycle = readRunLifecycle(params, 'Move', behaviors);
  // A behavior that commits after the gesture has ended, a coast coming to
  // rest, lands its batch the way the gesture's own commit does.
  const adapter = moveGestureAdapter<unknown>(scene, (ops, _label, through) =>
    commitRunOps({ scene, applyOps, adapter: through, finish }, lifecycle, ops), operandMethods(selection));
  const readers = gestureReaders(ctx.deps);
  const gestureCtx = buildGestureContext(ctx, scene, ids, startPoses, adapter, readers);
  // A start that throws has no handle to settle the glides it caught by.
  const letGo = (): void => {
    try {
      if (reflow) settleAll(reflow, caught.keys());
    } catch { /* the start's own error is the one reported */ }
  };
  try {
    runBehaviorStart(behaviors, gestureCtx);
  } catch (err) {
    letGo();
    throw err;
  }

  let drag: DragSnap | null = null;
  try {
    drag = beginDragSnap(ctx, ids);
    const outer = outermost(ids, (id) => scene.get(id)?.parent ?? null);
    const landing = landingRoots(scene, outer);
    const verdict = verdictOf(ctx.deps.canDropInto, landing, scene);
    session = {
      startPoses,
      selected: asked,
      ids,
      outer,
      landing,
      cascadeIds,
      carried,
      frames,
      scene,
      view: ctx.deps.view,
      planeRefs: capturePlaneRefs(scene, carried, ctx.deps.view, frames, startPoses, projection),
      caught,
      catcher: reflow,
      projection,
      descriptorOf: nodeDescriptors(scene, projection),
      behaviors,
      translatingDrop: reparent,
      gestureCtx,
      folding,
      adapter,
      layout,
      pc,
      applyOps,
      finish,
      geometryProjection,
      lifecycle,
      nodeAtPoint: ctx.deps.nodeAtPoint,
      verdict,
      admits: (parent) => verdict(parent) === true,
      mayRefuse: ctx.deps.canDropInto !== undefined,
      reparentOnDrop: () => resolveParams(opts?.params)?.reparentOnDrop ?? 'off',
      layoutDropTarget: () => resolveParams(opts?.params)?.layoutDropTarget ?? 'innermost',
      swapOnDrop: () => resolveParams(opts?.params)?.swapOnDrop ?? 'off',
      swaps: (a, b) => swappable(scene, a, b, ctx.deps),
      ...drag,
    };
    holdSession(gestureCtx, session);
    return { session, readers };
  } catch (err) {
    // The behaviors have started, and no handle exists yet to cancel them by.
    abandonStart(drag?.snap ?? null, { hold: undefined, behaviors, ctx: gestureCtx, lifecycle });
    letGo();
    throw err;
  }
}
