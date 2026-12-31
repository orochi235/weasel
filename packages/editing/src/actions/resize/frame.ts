import type { MutableGestureContext } from '../mutableGestureContext';
import { lerp, poseFrameOf, poseLinearOf, type FramedRect as Bounds } from '@weasel-js/geom';
import { settle } from './held';
import type { InvocationCtx, NodeId } from '@weasel-js/routing';
import { pointerStateOf, localToWorld, worldDeltaToLocal, type TargetTransform, carryPose, planeOf, fixedCornerOf, movedEdges, remapRotatedLeaf, translatePoseViaDescriptor, type PoseDescriptor, outsetBox, quantizedPreview, framedBounds, edgeAspect } from '@weasel-js/core';
import type { GestureReaders, BoundsConstraint, ResizeGestureContext, RotatedPose, MinSize } from '@weasel-js/core';
import { boxFrame, isTurned } from './boxFrame';
import { grownBox, landedBox, landedWorld, sizedAtAnchor } from './landed';
import { shortfall, turnedLimit, type ResizeMinimum, type TurnedFloor } from './minimum';
import type { PoseFrame } from '@weasel-js/core/engine';
import type { ResizeBox, ResizeFrame, ResizePlace, ResizeSession } from './session';
import { clampToMinSize, clampToMinSizeKeepingAspect } from './behaviors/clampMinSize';
import { onDiagonal } from './aspect';
import { poseInInk } from './poseInInk';
import { snapMods } from '@weasel-js/core/engine';

/** The box's ink with the edges its anchor leaves free moved by the drag
 *  delta, which is taken into the axes of the frame the box is drawn in first.
 *  A frame nothing maps back through moves no edge. */
function draggedInk({ ink, anchor }: ResizeBox, worldDx: number, worldDy: number, frame: TargetTransform): Bounds {
  const { x: dx, y: dy } = worldDeltaToLocal(frame, worldDx, worldDy) ?? { x: 0, y: 0 };
  return movedEdges(ink, anchor, dx, dy);
}

/** `proposed` as the constraints rewrite it, each seeing the one before's in
 *  the frame `box` is drawn in, as `ctx.startBox` and `ctx.currentBox` carry it. */
function constrain(
  constraints: readonly BoundsConstraint[],
  gctx: MutableGestureContext<ResizeGestureContext>,
  box: Pick<ResizeBox, 'anchor' | 'rotation' | 'transform'>,
  proposed: Bounds,
  aspect: boolean,
): Bounds {
  const { anchor, rotation, transform } = box;
  const framed = (b: Bounds): Bounds => ({ ...b, ...(rotation ? { rotation } : {}), ...(transform ? { transform } : {}) });
  let bounds = proposed;
  for (const b of constraints) {
    const r = b.onMove?.(gctx, { pose: framed(bounds), anchor, aspect });
    if (!r) continue;
    if (r.pose !== undefined) {
      bounds = { x: r.pose.x, y: r.pose.y, width: r.pose.width, height: r.pose.height };
    }
  }
  return bounds;
}

/** One write id's world pose with the box taken from `src` to `dst`.
 *
 *  A turned or skewed leaf resized with others needs its own frame: `src`/`dst`
 *  are world-frame there, unlike the lone path where the drag delta
 *  was already projected into the leaf's frame, so the naive affine
 *  scales the wrong pair of extents. See `remapRotatedLeaf`. */
function leafPose(
  g: PoseDescriptor<unknown>,
  start: unknown,
  src: Bounds,
  dst: Bounds,
  sharedBox: boolean,
): unknown {
  if (sharedBox && poseFrameOf(start) !== null) {
    return remapRotatedLeaf(start as RotatedPose, src, dst);
  }
  if (sharedBox && isTurned(g, start)) return remapTurnedLeaf(g, start, src, dst);
  // A lone target collapsed flat has no extent to scale on that axis: it is posed at `dst` afresh,
  // keeping the frame it is drawn in, so a handle can reopen it.
  if (!sharedBox && ((src.width === 0 && dst.width !== 0) || (src.height === 0 && dst.height !== 0))) {
    const transform = poseLinearOf(start);
    const opened = transform ? { ...(g.fromBounds(dst, start) as object), transform } : g.fromBounds(dst, start);
    const rotation = g.getRotation?.(start) ?? 0;
    return rotation !== 0 && g.withRotation ? g.withRotation(opened, rotation) : opened;
  }
  return g.remapBounds(start, src, dst);
}

/** {@link remapRotatedLeaf} for a pose whose rotation only its descriptor
 *  reads: its unturned box is remapped as a turned rect, and the result written
 *  back through the descriptor. A skew the scale leaves, which such a pose
 *  cannot carry, is dropped. */
function remapTurnedLeaf(g: PoseDescriptor<unknown>, start: unknown, src: Bounds, dst: Bounds): unknown {
  const rotation = g.getRotation?.(start) ?? 0;
  const b = g.getBounds(g.withRotation ? g.withRotation(start, 0) : start);
  const turned = remapRotatedLeaf({ x: b.x, y: b.y, width: b.width, height: b.height, rotation }, src, dst);
  const next = g.remapBounds(start, b, { x: turned.x, y: turned.y, width: turned.width, height: turned.height });
  return g.withRotation ? g.withRotation(next, turned.rotation ?? rotation) : next;
}

/** `pose`, posed at `proposed` inside `ink`, shifted so the corner of the ink
 *  opposite the dragged one stays where the press found it, which resizing a
 *  box whose frame is about its center moves. */
function pinFixedCorner(
  g: PoseDescriptor<unknown>,
  pose: unknown,
  box: ResizeBox,
  proposed: Bounds,
  ink: Bounds,
): unknown {
  const frame = boxFrame(box, proposed);
  if (frame.identity) return pose;
  const local = fixedCornerOf(ink, box.anchor);
  const at = localToWorld(frame, local.x, local.y);
  return translatePoseViaDescriptor(pose, box.fixedWorld.x - at.x, box.fixedWorld.y - at.y, g);
}

/** A world result for `id` carried into the plane its layer is stored in. */
function sceneWorld(place: Pick<ResizePlace, 'scene' | 'view' | 'geometryOf'>, id: NodeId, world: unknown): unknown {
  const layer = place.scene.get(id)?.layer;
  return carryPose(place.geometryOf(id), world, layer === undefined ? null : planeOf(place.view, layer));
}

/** Every write id's stored pose with the box's ink taken from where the press
 *  found it to `asked`, held to the place's minimum, scaling every axis alike when
 *  `aspect` locks them together, and put on the scene's output grid holding
 *  the anchored side, at a step no smaller than the minimum. Each node a written frame holds is re-expressed in its
 *  frame's pose, so it stays where it draws. A lone target is also pinned at
 *  the fixed corner, and comes back with its world pose. `proposed` is the box
 *  they landed in, without its ink. The drag and the command path both resize through it. */
export function posesInBox(place: ResizePlace, asked: Bounds, opts: { aspect?: boolean } = {}): BoxedPoses {
  const first = quantizedInBox(place, asked, opts);
  return first.moved && place.minimum ? grownToMinimum(place, place.minimum, first, opts) : first.landed;
}

/** The most requests {@link grownToMinimum} makes: enough for a doubling growth to pass any grid's step, and an
 *  end for a rule that stores no size large enough. */
const GROWTHS = 40;

/** `first`, whose sizes the output grid moved, asked again at a larger and larger box until every node meets its
 *  own minimum. Each axis grows by its shortfall, then by twice as much each time, so under a nearest rounding it
 *  stops at the first step that meets the minimum. Where the grid never does, it is the request that left the
 *  fewest nodes short. */
function grownToMinimum(place: ResizePlace, minimum: ResizeMinimum, first: QuantizedBox, opts: { aspect?: boolean }): BoxedPoses {
  const { anchor, ink } = place.box;
  const aspect = opts.aspect === true;
  // An aspect lock drives the axis an edge handle leaves free, unless the box is flat.
  const both = aspect && ink.width !== 0 && ink.height !== 0;
  const changes = { x: anchor.x !== 'free' || both, y: anchor.y !== 'free' || both };
  const shortOf = ({ landed, frame }: QuantizedBox) => shortfall(minimum.nodes, (id) =>
    landed.previews.has(id) ? place.geometryOf(id).getBounds(landedWorld(place, id, frame)) : undefined, changes);
  let short = shortOf(first);
  let best = { landed: first.landed, nodes: short?.nodes ?? 0 };
  const by = { x: 0, y: 0 };
  for (let i = 0; i < GROWTHS && short; i++) {
    if (short.x > 0) by.x = Math.max(2 * by.x, short.x);
    if (short.y > 0) by.y = Math.max(2 * by.y, short.y);
    const next = quantizedInBox(place, grownBox(first.ink, by, anchor, aspect), opts);
    short = shortOf(next);
    if ((short?.nodes ?? 0) < best.nodes) best = { landed: next.landed, nodes: short?.nodes ?? 0 };
  }
  return best.landed;
}

/** A box put on the output grid: `ink` is what the minimum left of the request,
 *  `frame` reads world through the stored poses, and `moved` says the grid
 *  changed one. */
interface QuantizedBox {
  landed: BoxedPoses;
  ink: Bounds;
  frame: PoseFrame<unknown>;
  moved: boolean;
}

/** The poses that take the box's ink to `asked`, held to the minimum and put on the output grid, with the box
 *  read back off what was stored. */
function quantizedInBox(place: ResizePlace, asked: Bounds, opts: { aspect?: boolean }): QuantizedBox {
  const { box, minimum } = place;
  const clamped = (minimum && clampedToMinimum(asked, box, minimum.box, opts.aspect === true)) ?? asked;
  const ink = minimum && minimum.turned.length > 0 ? heldForTurned(clamped, box, minimum.turned) : clamped;
  const proposed = poseInInk(ink, box.extents, box.anchor, box.bounds);
  const first = storedInBox(place, proposed, ink);
  const lone = first.landed.lone;
  if (!first.moved || !lone || boxFrame(box, proposed).identity) return first;
  // The grid sized the pose holding its stored corner, but it draws about its center: it is posed again at the
  // size the grid gave it, so the pin holds the corner as drawn.
  const { width, height } = lone.g.getBounds(lone.world);
  return { ...storedInBox(place, sizedAtAnchor(proposed, width, height, box.anchor), ink), moved: true };
}

/** Every write id posed with the box at `proposed`, inside `ink`, and stored on the output grid. */
function storedInBox(place: ResizePlace, proposed: Bounds, ink: Bounds): QuantizedBox {
  const { box, sharedBox } = place;
  const worlds = new Map<NodeId, unknown>();
  for (const id of place.writeIds) {
    const start = place.startWorlds.get(id);
    if (start === undefined) continue;
    const g = place.geometryOf(id);
    const world = leafPose(g, start, box.bounds, proposed, sharedBox);
    worlds.set(id, sharedBox ? world : pinFixedCorner(g, world, box, proposed, ink));
  }
  let moved = false;
  // The output grid is the invariant, so it shapes the poses after the snap and the constraints.
  const { poses: previews, frame } = settle(place, new Map([...worlds].map(([id, w]) => [id, sceneWorld(place, id, w)])), (id, pose) => {
    const next = quantizedPreview(place.scene, id, pose, box.anchor);
    if (next !== pose) moved = true;
    return next;
  });
  const id = place.writeIds[0];
  const lone = !sharedBox && previews.has(id) ? { id, g: place.geometryOf(id), world: worlds.get(id) } : undefined;
  const boxed = { previews, proposed, lone };
  return { landed: moved ? landedBox(place, boxed, worlds, frame) : boxed, ink, frame, moved };
}

/** `proposed` is the box the poses landed in, after the minimum and the output grid. */
export type BoxedPoses = { previews: Map<NodeId, unknown>; proposed: Bounds; lone?: { id: NodeId; g: PoseDescriptor<unknown>; world: unknown } };

/** The ink box `asked` grown until the pose inside it meets `min`, or `null`
 *  when it does. Held to an aspect, it keeps the ink's, which is the one the drag holds. */
function clampedToMinimum(asked: Bounds, box: ResizeBox, min: MinSize, aspect: boolean): Bounds | null {
  const e = box.extents;
  const least = {
    width: min.width > 0 ? min.width + e.left + e.right : 0,
    height: min.height > 0 ? min.height + e.top + e.bottom : 0,
  };
  return (aspect ? clampToMinSizeKeepingAspect : clampToMinSize)(asked, box.anchor, least, box.ink);
}

/** `ink` drawn back toward the box's starting ink as far as its turned members' minimums need: the box goes from
 *  where the press found it toward `ink` until the first of them reaches its own. The pose box is affine in the
 *  ink while it has a size, so a fraction of the way in ink is the same fraction in scale. */
function heldForTurned(ink: Bounds, box: ResizeBox, turned: readonly TurnedFloor[]): Bounds {
  const start = box.bounds;
  const proposed = poseInInk(ink, box.extents, box.anchor, start);
  const sx = start.width !== 0 ? proposed.width / start.width : 1;
  const sy = start.height !== 0 ? proposed.height / start.height : 1;
  const u = turnedLimit(turned, sx, sy);
  if (u >= 1) return ink;
  const from = box.ink;
  return { x: lerp(from.x, ink.x, u), y: lerp(from.y, ink.y, u), width: lerp(from.width, ink.width, u), height: lerp(from.height, ink.height, u) };
}

/** The pointer put on the box's diagonal, for an aspect-locked corner: the
 *  session's input subspace then leaves it where it is, and a target still
 *  lands it where the diagonal meets the target. */
function aspectPointer(session: ResizeSession, frame: TargetTransform, drawn: Bounds, raw: { x: number; y: number }): { x: number; y: number } {
  const { startWorld: o, box } = session;
  const local = worldDeltaToLocal(frame, raw.x - o.x, raw.y - o.y);
  const d = local && onDiagonal(local, drawn, box.anchor);
  if (!d) return raw;
  const zero = localToWorld(frame, 0, 0);
  const w = localToWorld(frame, d.x, d.y);
  return { x: o.x + w.x - zero.x, y: o.y + w.y - zero.y };
}

/** One move's previews: the box as the snapped drag and the constraints
 *  leave it, and every write id's stored pose inside it. A lone target also
 *  gets the rotated-resize pin; a shared box, resized in the AABB frame, does
 *  not.
 *  `moveCtx` must carry a drag. */
export function nextFrame(session: ResizeSession, readers: GestureReaders, moveCtx: InvocationCtx): ResizeFrame {
  const raw = moveCtx.drag!.current;
  const { box, gestureCtx: gctx } = session;
  gctx.modifiers = { ...moveCtx.modifiers };
  gctx.pointer = pointerStateOf(raw, moveCtx);
  gctx.view = readers.view();
  gctx.plane = readers.plane();

  const mods = snapMods(moveCtx);
  const frame = boxFrame(box, box.bounds);
  const pointer = mods.constrain ? aspectPointer(session, frame, box.ink, raw) : raw;
  const snapped = session.snap.at(pointer, mods);
  const at = snapped.point;
  // The drag, the aspect, and the constraints all hold the box as drawn, so its anchored ink edge stays
  // put even through a flip.
  const drawn = draggedInk(box, at.x - session.startWorld.x, at.y - session.startWorld.y, frame);
  const shaped = mods.constrain ? edgeAspect(drawn, box.ink, box.anchor) : drawn;
  const constrained = constrain(session.constraints, gctx, box, shaped, mods.constrain);

  const { previews, proposed, lone } = posesInBox(session, constrained, { aspect: mods.constrain });
  const ruled = lone ? framedBounds(lone.world, lone.g) : proposed;
  gctx.currentBox = outsetBox(ruled, box.extents);
  return { previews, proposed, aspect: mods.constrain };
}
