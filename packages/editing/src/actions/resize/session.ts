import type { MutableGestureContext } from '../mutableGestureContext';
import type { PoseLinear, FramedRect as Bounds } from '@weasel-js/geom';
import { operandMethods, nodeDescriptors, poseDescriptorForGesture, poseDescriptorOf, scenePoseFrame, type PoseFrame, drawnBoxesIn, createBareSnapSession } from '@weasel-js/core/engine';
import type { CommitSelectionMethods, GeometryProjection, PoseDescriptor, InkExtents, SnapBegin, SnapSession } from '@weasel-js/core/engine';
import type { ActionDeps, InvocationCtx, NodeId, ResizeAnchor } from '@weasel-js/routing';
import { transformFinisher, type TransformFinisher, gestureReaders, type GestureReaders, readRunLifecycle, runBehaviorStart, type RunLifecycle, localToWorld, outsetBox } from '@weasel-js/core';
import type { Scene, BoundsConstraint, ResizeGestureContext } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { buildGestureContext, captureBox, captureStarts, captureTargets, resolvePolicy, type ResizeStarts } from './capture';
import { derivedBoxOwner } from '../derivedBox';
import { boxMinimum, type ResizeMinimum } from './minimum';
import { boxFrame } from './boxFrame';
import { captureHeld, type HeldNode } from './held';

/** The box the drag resizes, as the press found it. */
export interface ResizeBox {
  /** The union for a group or a multi-selection, a lone target's own bounds
   *  otherwise. The `src` rect every write id is remapped from. */
  readonly bounds: Bounds;
  readonly anchor: ResizeAnchor;
  /** A lone target's rotation; 0 for a group. */
  readonly rotation: number;
  /** A lone target's `transform`; none for a group. */
  readonly transform?: PoseLinear;
  /** `bounds` with its ink, in its own frame: the box the handles sit on, which
   *  the drag moves the edges of. */
  readonly ink: Bounds;
  /** World position of the corner of `ink` opposite the dragged one, which a
   *  resize in a turned or skewed frame pins. */
  readonly fixedWorld: { x: number; y: number };
  /** How far the ink reaches past `bounds` in its own frame. The stroke does
   *  not scale, so the same extents come off whatever box `ink` is taken to. */
  readonly extents: InkExtents;
}

/** What a resize captured at press. Nothing here changes during the drag. */
export interface ResizeSession {
  readonly scene: Scene<unknown, string, unknown>;
  /** The ids the gesture writes: the leaf set for a group, else the selection. */
  readonly writeIds: readonly NodeId[];
  /** Whether `box` stands for several write ids, each remapped inside it,
   *  rather than being a lone target's own. */
  readonly sharedBox: boolean;
  readonly box: ResizeBox;
  /** Start poses as stored: the `from` of each op. */
  readonly startPoses: ReadonlyMap<NodeId, unknown>;
  /** Start poses in world, the frame the anchor math and the drag share. */
  readonly startWorlds: ReadonlyMap<NodeId, unknown>;
  /** What the written frames hold that the resize leaves where it draws. */
  readonly held: ReadonlyMap<NodeId, HeldNode>;
  /** Where the pointer pressed. */
  readonly startWorld: { x: number; y: number };
  readonly geometryOf: (id: NodeId) => PoseDescriptor<unknown>;
  /** World reads and local writes over the scene's composition strategy. */
  readonly poseFrame: PoseFrame<unknown>;
  readonly view: unknown;
  /** How small the resize may go, from the written nodes' own minimums: a
   *  floor under every constraint. `null` for none. */
  readonly minimum: ResizeMinimum | null;
  readonly constraints: readonly BoundsConstraint[];
  /** Reused across the drag; constraints mutate its `scratch`. */
  readonly gestureCtx: MutableGestureContext<ResizeGestureContext>;
  readonly applyOps?: (ops: Op[], label: string) => void | boolean;
  /** Finishes the committed batch with the other nodes that change with it. */
  readonly finish?: TransformFinisher;
  /** When present, the commit maps each leaf's data-held geometry by the
   *  affine its pose underwent. */
  readonly geometryProjection?: GeometryProjection;
  readonly selectionMethods: CommitSelectionMethods | undefined;
  /** Label, history, and callbacks from the `resizePolicy` dep. */
  readonly lifecycle: RunLifecycle;
  /** The drag's snapping: the `snap` dep's session, else one that only holds
   *  the handle to its axis and Shift to the aspect. */
  readonly snap: SnapSession;
}

/** What one `onMove` produced. Replaced, not mutated, by the next. */
export interface ResizeFrame {
  /** Stored-frame pose of every write id the move reached. */
  readonly previews: Map<NodeId, unknown>;
  /** The box the move resized `ResizeBox.bounds` to, as its poses landed on the
   *  output grid; absent before the first move. */
  readonly proposed?: Bounds;
  /** Whether the move held the box's aspect. */
  readonly aspect?: boolean;
}

/** The part of a resize that a box alone decides: what it writes, the box
 *  they share, and where each starts. */
export type ResizePlace = Pick<
  ResizeSession,
  'scene' | 'writeIds' | 'sharedBox' | 'box' | 'startPoses' | 'startWorlds' | 'held' | 'geometryOf' | 'poseFrame' | 'view' | 'minimum'
>;

/** Capture what resizing `ids` from `anchor` acts on. Null when nothing it
 *  would write exists, or, unless `locked` is `'keep'`, something it would rewrite is locked. */
export function captureResize(
  scene: Scene<unknown, string, unknown>,
  ids: readonly NodeId[],
  anchor: ResizeAnchor,
  deps: Pick<ActionDeps, 'poseDescriptor' | 'resizePolicy' | 'view' | 'boundsIncludeStroke' | 'drawnBoxes'>,
  locked: 'refuse' | 'keep' = 'refuse',
  /** What poses are read and written through: a drag passes its gesture's own. */
  geometry: PoseDescriptor<unknown> = poseDescriptorOf(deps.poseDescriptor),
): {
  place: ResizePlace;
  ruleOrigin: Bounds;
  policy: ActionDeps['resizePolicy'];
  constraints: readonly BoundsConstraint[];
} | null {
  const policy = deps.resizePolicy;
  const { constraints, expandIds } = resolvePolicy(policy);
  const geometryOf = nodeDescriptors(scene, geometry);

  const targets = captureTargets(scene, ids, expandIds);
  if (!targets) return null;
  const { isGroupPath } = targets;

  // The drag delta is world, so the anchor math runs on world poses — carried
  // into the plane the edit is measured in — and each result is carried back
  // to its node's plane and stored in the node's own parent frame.
  const poseFrame = scenePoseFrame(scene);
  const view = deps.view;
  const boxes = drawnBoxesIn(scene, deps, poseFrame);
  const starts = captureStarts(scene, targets.writeIds, geometryOf, poseFrame, view, boxes);
  if (starts.startPoses.size === 0) return null;

  // A selected id no longer in the scene (a stale selection) is not written, and does not make a lone
  // target's box a shared one.
  const writeIds = targets.writeIds.filter((id) => starts.startPoses.has(id));
  const held = captureHeld(scene, writeIds, poseFrame);
  // A resize rewrites what it holds as well as what it writes: one that would rewrite a locked node does not
  // start (ruled 2026-11-09 for the commands, 2026-11-11 for the drag).
  if (locked === 'refuse' && [...writeIds, ...held.keys()].some((id) => scene.isLocked?.(id) === true)) return null;
  const { box, ruleOrigin } = captureBox(boxStarts(scene, ids, isGroupPath, starts, (owner) =>
    captureStarts(scene, [owner], geometryOf, poseFrame, view, boxes)), writeIds, isGroupPath, anchor, geometry, geometryOf);
  const sharedBox = isGroupPath || writeIds.length > 1;
  return {
    place: {
      scene,
      writeIds,
      sharedBox,
      minimum: boxMinimum(scene, writeIds, starts.leafBounds, starts.startWorlds, box.bounds, sharedBox, geometryOf),
      box,
      startPoses: starts.startPoses,
      startWorlds: starts.startWorlds,
      held,
      geometryOf,
      poseFrame,
      view,
    },
    ruleOrigin,
    policy,
    constraints,
  };
}

/** What the box is measured from: the derived node's own start when one stands for what is written
 *  (`derivedBoxOwner`) and has an area, else the written ids'. */
function boxStarts(
  scene: Scene<unknown, string, unknown>,
  ids: readonly NodeId[],
  isGroupPath: boolean,
  written: ResizeStarts,
  startsOf: (owner: NodeId) => ResizeStarts,
): ResizeStarts {
  const owner = isGroupPath ? derivedBoxOwner(scene, ids) : null;
  if (owner === null) return written;
  const own = startsOf(owner);
  const b = own.leafBounds[0];
  return b !== undefined && b.width > 0 && b.height > 0 ? own : written;
}

/** The drag's snap session, over the box as drawn in its own frame. Neither the selection nor what the drag
 *  writes offers targets: those move with it. */
function beginSnap(
  ctx: InvocationCtx, ids: readonly NodeId[], writeIds: readonly NodeId[], press: { x: number; y: number }, box: ResizeBox,
): SnapSession {
  const frame = boxFrame(box, box.bounds);
  const req: SnapBegin = {
    gesture: 'resize',
    ids,
    exclude: [...new Set<string>([...ids, ...writeIds])],
    press,
    handle: box.anchor,
    constrain: 'aspect',
    box: { bounds: outsetBox(box.bounds, box.extents), toWorld: (p) => localToWorld(frame, p.x, p.y) },
  };
  return ctx.deps.snap?.begin(req) ?? createBareSnapSession(req);
}

/** Capture a resize at press. Null when nothing is selected, the press is not
 *  on a resize handle, or nothing it would write exists. Runs each
 *  constraint's `onStart`. */
export function beginResize(
  ctx: InvocationCtx,
): { session: ResizeSession; readers: GestureReaders } | null {
  const selection = ctx.deps.operands;
  const scene = ctx.deps.scene;
  if (!selection || !scene) return null;

  const ids = selection.get();
  if (ids.length === 0) return null;

  const anchor = ctx.drag?.affordance?.anchor;
  if (!anchor) return null;

  const captured = captureResize(
    scene, ids, anchor, ctx.deps, 'refuse', poseDescriptorForGesture(poseDescriptorOf(ctx.deps.poseDescriptor)),
  );
  if (!captured) return null;
  const { place, ruleOrigin, policy, constraints } = captured;
  const startWorld = { x: ctx.drag?.start.x ?? 0, y: ctx.drag?.start.y ?? 0 };
  const readers = gestureReaders(ctx.deps);
  const gestureCtx = buildGestureContext(ctx, scene, ids, ruleOrigin, startWorld, readers);
  const snap = beginSnap(ctx, ids, place.writeIds, startWorld, place.box);
  try {
    runBehaviorStart(constraints, gestureCtx);
  } catch (err) {
    try {
      snap.end();
    } catch { /* the start's own error is the one reported */ }
    throw err;
  }

  const session: ResizeSession = {
    ...place,
    startWorld,
    constraints,
    gestureCtx,
    applyOps: ctx.deps.applyOps,
    finish: transformFinisher(ctx.deps),
    geometryProjection: ctx.deps.geometryProjection,
    selectionMethods: operandMethods(selection),
    lifecycle: readRunLifecycle(policy, 'Resize', constraints),
    snap,
  };
  return { session, readers };
}
