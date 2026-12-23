import { poseFrameOf, poseLinearOf } from '@weasel-js/geom';
import { holdInPlace, inWrittenFrames } from './held';
import type { InvocationCtx } from '@weasel-js/routing';
import { pointerStateOf, localToWorld, worldDeltaToLocal, type TargetTransform, carryPose, planeOf, fixedCornerOf, movedEdges, remapRotatedLeaf, translatePoseViaDescriptor, type PoseDescriptor, insetBox, outsetBox, quantizedPreview, framedBounds, type InkExtents } from '@weasel-js/core';
import type { NodeId, Bounds, GestureReaders, BoundsConstraint, GestureContext, ResizeAnchor, RotatedPose, MinSize } from '@weasel-js/core';
import { boxFrame, isTurned } from './boxFrame';
import { landedBox, pastShortfall } from './landed';
import type { ResizeBox, ResizeFrame, ResizeSession } from './session';
import { clampToMinSize, clampToMinSizeKeepingAspect } from './behaviors/clampMinSize';
import { edgeAspect, onDiagonal } from './aspect';
import { snapMods } from '@weasel-js/core/engine';

/** `ob` with the edges `anchor` leaves free moved by the drag delta, which is
 *  taken into the axes of the frame the box is drawn in first. A frame nothing
 *  maps back through moves no edge. */
function computeProposedBounds(
  ob: Bounds,
  anchor: ResizeAnchor,
  worldDx: number,
  worldDy: number,
  frame: TargetTransform,
): Bounds {
  const { x: dx, y: dy } = worldDeltaToLocal(frame, worldDx, worldDy) ?? { x: 0, y: 0 };
  return movedEdges(ob, anchor, dx, dy);
}

/** `moved`, its pose box resized from `start`, with each axis the drag took
 *  through its anchor shortened by the ink on both sides: the ink's anchored
 *  edge crosses to the far side of the pose, so the dragged ink edge, not the
 *  pose edge, lands where the pointer does. */
function acrossAnchor(moved: Bounds, start: Bounds, e: InkExtents, anchor: ResizeAnchor): Bounds {
  const axis = (at: number, extent: number, from: number, side: ResizeAnchor['x'], ink: number) => {
    if (side === 'free' || ink === 0 || extent === 0 || Math.sign(extent) === Math.sign(from)) return { at, extent };
    const next = Math.sign(extent) * Math.max(0, Math.abs(extent) - ink);
    return { at: side === 'max' ? at + extent - next : at, extent: next };
  };
  const x = axis(moved.x, moved.width, start.width, anchor.x, e.left + e.right);
  const y = axis(moved.y, moved.height, start.height, anchor.y, e.top + e.bottom);
  return { ...moved, x: x.at, width: x.extent, y: y.at, height: y.extent };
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

/** `pose` shifted so the corner opposite the dragged one stays where the
 *  press found it, which resizing a box whose frame is about its center moves. */
function pinFixedCorner(
  g: PoseDescriptor<unknown>,
  pose: unknown,
  box: Pick<ResizeBox, 'anchor' | 'rotation' | 'transform' | 'fixedWorld'>,
  proposed: Bounds,
): unknown {
  const frame = boxFrame(box, proposed);
  if (frame.identity) return pose;
  const newFixedLocal = fixedCornerOf(proposed, box.anchor);
  const newFixedWorld = localToWorld(frame, newFixedLocal.x, newFixedLocal.y);
  return translatePoseViaDescriptor(
    pose,
    box.fixedWorld.x - newFixedWorld.x,
    box.fixedWorld.y - newFixedWorld.y,
    g,
  );
}

/** A world result for `id`, as stored: `null` in a singular frame, where the node is left as it is. */
function storedPose(
  place: Pick<ResizeSession, 'scene' | 'poseFrame' | 'view' | 'geometryOf'>,
  id: NodeId,
  world: unknown,
): unknown {
  return place.poseFrame.local(id, sceneWorld(place, id, world));
}

/** A world result for `id` carried into the plane its layer is stored in. */
function sceneWorld(place: Pick<ResizeSession, 'scene' | 'view' | 'geometryOf'>, id: NodeId, world: unknown): unknown {
  const layer = place.scene.get(id)?.layer;
  return carryPose(place.geometryOf(id), world, layer === undefined ? null : planeOf(place.view, layer));
}

/** Every write id's stored pose with the box taken from where the press found
 *  it to `asked`, held to the place's minimum, scaling every axis alike when
 *  `aspect` locks them together, and put on the scene's output grid holding
 *  the anchored side, at a step no smaller than the minimum. Each node a written frame holds is re-expressed in its
 *  frame's pose, so it stays where it draws. A lone target is also pinned at
 *  the fixed corner, and comes back with its world pose. `proposed` is the box
 *  they landed in. The drag and the command path both resize through it. */
export function posesInBox(
  place: Pick<ResizeSession, 'scene' | 'poseFrame' | 'view' | 'geometryOf' | 'writeIds' | 'startWorlds' | 'box' | 'sharedBox' | 'minimum' | 'held'>,
  asked: Bounds,
  opts: { aspect?: boolean } = {},
): BoxedPoses {
  let { landed, quantized, clamped } = quantizedInBox(place, asked, opts);
  // Nearest rounding can take a size the minimum held back under it: ask again past the shortfall
  // until the grid's step meets the minimum.
  for (let i = 0; i < 3 && place.minimum; i++) {
    const grown = pastShortfall(clamped, landed.proposed, place.minimum, place.box.anchor);
    if (!grown) break;
    ({ landed, quantized, clamped } = quantizedInBox(place, grown, opts));
  }
  return { ...landed, previews: holdInPlace(quantized, place.held, place.poseFrame) };
}

/** {@link rawPosesInBox} with the poses put on the output grid, and the box read back off them. */
function quantizedInBox(
  place: Pick<ResizeSession, 'scene' | 'poseFrame' | 'view' | 'geometryOf' | 'writeIds' | 'startWorlds' | 'box' | 'sharedBox' | 'minimum'>,
  asked: Bounds,
  opts: { aspect?: boolean },
): { landed: BoxedPoses; quantized: Map<NodeId, unknown>; clamped: Bounds } {
  const boxed = rawPosesInBox(place, asked, opts);
  // The output grid is the invariant, so it shapes the poses after the snap and the constraints.
  const quantized = new Map([...boxed.previews].map(([id, pose]) => [id, quantizedPreview(place.scene, id, pose, place.box.anchor)]));
  const landed = [...quantized].every(([id, pose]) => pose === boxed.previews.get(id)) ? boxed : landedBox(place, boxed, quantized);
  return { landed, quantized, clamped: boxed.proposed };
}

/** `proposed` is the box the poses landed in, after the minimum and the output grid. */
export type BoxedPoses = { previews: Map<NodeId, unknown>; proposed: Bounds; lone?: { id: NodeId; g: PoseDescriptor<unknown>; world: unknown } };

/** `asked` grown to `min`, or `null` when it meets it. Held to an aspect, it keeps the aspect of the box as drawn,
 *  which is the one the drag holds: the ink, which does not scale, rides on the minimum as on the box. */
function clampedToMinimum(asked: Bounds, box: ResizeBox, min: MinSize, aspect: boolean): Bounds | null {
  if (!aspect) return clampToMinSize(asked, box.anchor, min, box.bounds);
  const e = box.extents;
  const drawnMin = {
    width: min.width > 0 ? min.width + e.left + e.right : 0,
    height: min.height > 0 ? min.height + e.top + e.bottom : 0,
  };
  const drawn = clampToMinSizeKeepingAspect(outsetBox(asked, e), box.anchor, drawnMin, outsetBox(box.bounds, e));
  return drawn && insetBox(drawn, e);
}

/** {@link posesInBox} before the output grid and the held contents. */
function rawPosesInBox(
  place: Pick<ResizeSession, 'scene' | 'poseFrame' | 'view' | 'geometryOf' | 'writeIds' | 'startWorlds' | 'box' | 'sharedBox' | 'minimum'>,
  asked: Bounds,
  opts: { aspect?: boolean },
): BoxedPoses {
  const { box } = place;
  const proposed = (place.minimum && clampedToMinimum(asked, box, place.minimum, opts.aspect === true)) ?? asked;
  const previews = new Map<NodeId, unknown>();
  const worldOf = (id: NodeId): unknown => {
    const start = place.startWorlds.get(id);
    if (start === undefined) return undefined;
    return leafPose(place.geometryOf(id), start, box.bounds, proposed, place.sharedBox);
  };

  if (place.sharedBox) {
    const worlds = new Map<NodeId, unknown>();
    for (const id of place.writeIds) {
      const next = worldOf(id);
      if (next === undefined) continue;
      worlds.set(id, sceneWorld(place, id, next));
      const stored = storedPose(place, id, next);
      if (stored !== null) previews.set(id, stored);
    }
    return { previews: inWrittenFrames(previews, worlds, place.poseFrame), proposed };
  }

  const id = place.writeIds[0];
  const g = place.geometryOf(id);
  const remapped = worldOf(id);
  if (remapped === undefined) return { previews, proposed };
  const world = pinFixedCorner(g, remapped, box, proposed);
  const stored = storedPose(place, id, world);
  if (stored === null) return { previews, proposed };
  previews.set(id, stored);
  return { previews, proposed, lone: { id, g, world } };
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
  const drawnStart = outsetBox(box.bounds, box.extents);
  const pointer = mods.constrain ? aspectPointer(session, frame, drawnStart, raw) : raw;
  const snapped = session.snap.at(pointer, mods);
  const at = snapped.point;
  // The constraints see the box as drawn; the stroke keeps its width, so the
  // extents come back off what they leave.
  const moved = acrossAnchor(
    computeProposedBounds(box.bounds, box.anchor, at.x - session.startWorld.x, at.y - session.startWorld.y, frame),
    box.bounds, box.extents, box.anchor,
  );
  const drawn = outsetBox(moved, box.extents);
  const shaped = mods.constrain ? edgeAspect(drawn, drawnStart, box.anchor) : drawn;
  const constrained = insetBox(constrain(session.constraints, gctx, box, shaped, mods.constrain), box.extents);

  const { previews, proposed, lone } = posesInBox(session, constrained, { aspect: mods.constrain });
  const key = gctx.draggedIds[0]!;
  const ruled = lone ? framedBounds(lone.world, lone.g) : proposed;
  gctx.current = new Map<string, Bounds>([[key, outsetBox(ruled, box.extents)]]);
  return { previews, proposed, aspect: mods.constrain };
}
