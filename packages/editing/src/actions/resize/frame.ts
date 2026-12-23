import { poseFrameOf, poseLinearOf } from '@weasel-js/geom';
import { settle } from './held';
import type { InvocationCtx } from '@weasel-js/routing';
import { pointerStateOf, localToWorld, worldDeltaToLocal, type TargetTransform, carryPose, planeOf, fixedCornerOf, movedEdges, remapRotatedLeaf, translatePoseViaDescriptor, type PoseDescriptor, outsetBox, quantizedPreview, framedBounds } from '@weasel-js/core';
import type { NodeId, Bounds, GestureReaders, BoundsConstraint, GestureContext, RotatedPose, MinSize } from '@weasel-js/core';
import { boxFrame, isTurned } from './boxFrame';
import { landedBox, pastShortfall } from './landed';
import type { ResizeBox, ResizeFrame, ResizePlace, ResizeSession } from './session';
import { clampToMinSize, clampToMinSizeKeepingAspect } from './behaviors/clampMinSize';
import { edgeAspect, onDiagonal } from './aspect';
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
 *  the frame `box` is drawn in, as `ctx.origin` and `ctx.current` carry it. */
function constrain(
  constraints: readonly BoundsConstraint<Bounds>[],
  gctx: GestureContext<Bounds>,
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
  let { landed, clamped } = quantizedInBox(place, asked, opts);
  // Nearest rounding can take a size the minimum held back under it: ask again past the shortfall
  // until the grid's step meets the minimum.
  for (let i = 0; i < 3 && place.minimum; i++) {
    const grown = pastShortfall(clamped, landed.proposed, place.minimum, place.box.anchor);
    if (!grown) break;
    ({ landed, clamped } = quantizedInBox(place, grown, opts));
  }
  return landed;
}

/** {@link worldsInBox} stored, on the output grid, with the box read back off what was stored. */
function quantizedInBox(place: ResizePlace, asked: Bounds, opts: { aspect?: boolean }): { landed: BoxedPoses; clamped: Bounds } {
  const { worlds, proposed, ink } = worldsInBox(place, asked, opts);
  let moved = false;
  // The output grid is the invariant, so it shapes the poses after the snap and the constraints.
  const { poses: previews, frame } = settle(place, new Map([...worlds].map(([id, w]) => [id, sceneWorld(place, id, w)])), (id, pose) => {
    const next = quantizedPreview(place.scene, id, pose, place.box.anchor);
    if (next !== pose) moved = true;
    return next;
  });
  const id = place.writeIds[0];
  const lone = !place.sharedBox && previews.has(id) ? { id, g: place.geometryOf(id), world: worlds.get(id) } : undefined;
  const boxed = { previews, proposed, lone };
  return { landed: moved ? landedBox(place, boxed, frame) : boxed, clamped: ink };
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

/** Where every write id draws with the box's ink taken to `asked`, held to the
 *  minimum, before anything is stored: `ink` is where that left it, and
 *  `proposed` the pose box inside it. */
function worldsInBox(
  place: ResizePlace,
  asked: Bounds,
  opts: { aspect?: boolean },
): { worlds: Map<NodeId, unknown>; proposed: Bounds; ink: Bounds } {
  const { box, sharedBox } = place;
  const ink = (place.minimum && clampedToMinimum(asked, box, place.minimum, opts.aspect === true)) ?? asked;
  const proposed = poseInInk(ink, box.extents, box.anchor, box.bounds);
  const worlds = new Map<NodeId, unknown>();
  for (const id of place.writeIds) {
    const start = place.startWorlds.get(id);
    if (start === undefined) continue;
    const g = place.geometryOf(id);
    const world = leafPose(g, start, box.bounds, proposed, sharedBox);
    worlds.set(id, sharedBox ? world : pinFixedCorner(g, world, box, proposed, ink));
  }
  return { worlds, proposed, ink };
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
  const key = gctx.draggedIds[0]!;
  const ruled = lone ? framedBounds(lone.world, lone.g) : proposed;
  gctx.current = new Map<string, Bounds>([[key, outsetBox(ruled, box.extents)]]);
  return { previews, proposed, aspect: mods.constrain };
}
