import { poseFrameOf } from '@weasel-js/geom';
import { holdInPlace } from './held';
import type { InvocationCtx } from '@weasel-js/routing';
import { pointerStateOf, localToWorld, worldDeltaToLocal, type TargetTransform, carryPose, planeOf, fixedCornerOf, movedEdges, remapRotatedLeaf, translatePoseViaDescriptor, type PoseDescriptor, insetBox, outsetBox, quantizedPreview, framedBounds, invertPlane, unionAabb, visualBoundsViaDescriptor } from '@weasel-js/core';
import type { NodeId, Bounds, GestureReaders, BoundsConstraint, GestureContext, ResizeAnchor, RotatedPose } from '@weasel-js/core';
import { boxFrame } from './boxFrame';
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
  return g.remapBounds(start, src, dst);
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
  const layer = place.scene.get(id)?.layer;
  return place.poseFrame.local(
    id,
    carryPose(place.geometryOf(id), world, layer === undefined ? null : planeOf(place.view, layer)),
  );
}

/** Every write id's stored pose with the box taken from where the press found
 *  it to `asked`, held to the place's minimum, scaling every axis alike when
 *  `aspect` locks them together, and put on the scene's output grid holding
 *  the anchored side. Each node a written frame holds is re-expressed in its
 *  frame's pose, so it stays where it draws. A lone target is also pinned at
 *  the fixed corner, and comes back with its world pose. `proposed` is the box
 *  they landed in. The drag and the command path both resize through it. */
export function posesInBox(
  place: Pick<ResizeSession, 'scene' | 'poseFrame' | 'view' | 'geometryOf' | 'writeIds' | 'startWorlds' | 'box' | 'sharedBox' | 'minimum' | 'held'>,
  asked: Bounds,
  opts: { aspect?: boolean } = {},
): BoxedPoses {
  const boxed = rawPosesInBox(place, asked, opts);
  // The output grid is the invariant, so it shapes the poses after the snap and the constraints.
  const quantized = new Map([...boxed.previews].map(([id, pose]) => [id, quantizedPreview(place.scene, id, pose, place.box.anchor)]));
  const landed = [...quantized].every(([id, pose]) => pose === boxed.previews.get(id)) ? boxed : landedBox(place, boxed, quantized);
  return { ...landed, previews: holdInPlace(quantized, place.held, place.poseFrame) };
}

/** `boxed` with its box, and a lone target's world pose, read back off the
 *  poses the output grid left, so what the gesture reports is what lands. */
function landedBox(
  place: Pick<ResizeSession, 'scene' | 'poseFrame' | 'view' | 'geometryOf' | 'box'>,
  boxed: BoxedPoses,
  quantized: ReadonlyMap<NodeId, unknown>,
): BoxedPoses {
  const worlds = new Map([...quantized].map(([id, pose]) => [id, worldOfStored(place, id, pose)]));
  const { proposed, lone } = boxed;
  if (lone) {
    const world = worlds.get(lone.id);
    if (world === undefined) return boxed;
    const b = lone.g.getBounds(world);
    const frame = boxFrame(place.box, proposed);
    // A turned box is pinned at its fixed corner, so only its size carries over.
    const box = frame.identity ? b : sizedAtAnchor(proposed, b.width, b.height, place.box.anchor);
    return { ...boxed, proposed: box, lone: { ...lone, world } };
  }
  const union = unionAabb([...worlds].map(([id, w]) => visualBoundsViaDescriptor(w, place.geometryOf(id))));
  if (!union) return boxed;
  // The union is unsigned; a box dragged through its anchor stays flipped.
  const fx = proposed.width < 0;
  const fy = proposed.height < 0;
  return {
    ...boxed,
    proposed: {
      x: fx ? union.x + union.width : union.x,
      y: fy ? union.y + union.height : union.y,
      width: fx ? -union.width : union.width,
      height: fy ? -union.height : union.height,
    },
  };
}

/** `b` resized to `width` by `height`, holding the sides `anchor` holds. */
function sizedAtAnchor(b: Bounds, width: number, height: number, anchor: ResizeAnchor): Bounds {
  const at = (pos: number, from: number, to: number, side: ResizeAnchor['x']): number =>
    side === 'min' ? pos : side === 'max' ? pos + from - to : pos + (from - to) / 2;
  return { x: at(b.x, b.width, width, anchor.x), y: at(b.y, b.height, height, anchor.y), width, height };
}

/** A stored pose of `id` in the world the drag measures in: {@link storedPose} run backwards. */
function worldOfStored(
  place: Pick<ResizeSession, 'scene' | 'poseFrame' | 'view' | 'geometryOf'>,
  id: NodeId,
  stored: unknown,
): unknown {
  const above = place.poseFrame.parentWorld(id);
  const world = above === null ? stored : place.poseFrame.pc.compose(above, stored);
  const layer = place.scene.get(id)?.layer;
  return carryPose(place.geometryOf(id), world, layer === undefined ? null : invertPlane(planeOf(place.view, layer)));
}

/** `proposed` is the box the poses landed in, after the minimum and the output grid. */
type BoxedPoses = { previews: Map<NodeId, unknown>; proposed: Bounds; lone?: { id: NodeId; g: PoseDescriptor<unknown>; world: unknown } };

/** {@link posesInBox} before the output grid and the held contents. */
function rawPosesInBox(
  place: Pick<ResizeSession, 'scene' | 'poseFrame' | 'view' | 'geometryOf' | 'writeIds' | 'startWorlds' | 'box' | 'sharedBox' | 'minimum'>,
  asked: Bounds,
  opts: { aspect?: boolean },
): BoxedPoses {
  const { box } = place;
  const clamp = opts.aspect ? clampToMinSizeKeepingAspect : clampToMinSize;
  const proposed = (place.minimum && clamp(asked, box.anchor, place.minimum, box.bounds)) ?? asked;
  const previews = new Map<NodeId, unknown>();
  const worldOf = (id: NodeId): unknown => {
    const start = place.startWorlds.get(id);
    if (start === undefined) return undefined;
    return leafPose(place.geometryOf(id), start, box.bounds, proposed, place.sharedBox);
  };

  if (place.sharedBox) {
    for (const id of place.writeIds) {
      const next = worldOf(id);
      if (next === undefined) continue;
      const stored = storedPose(place, id, next);
      if (stored !== null) previews.set(id, stored);
    }
    return { previews, proposed };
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
  const moved = computeProposedBounds(box.bounds, box.anchor, at.x - session.startWorld.x, at.y - session.startWorld.y, frame);
  const drawn = outsetBox(moved, box.extents);
  const shaped = mods.constrain ? edgeAspect(drawn, drawnStart, box.anchor) : drawn;
  const constrained = insetBox(constrain(session.constraints, gctx, box, shaped, mods.constrain), box.extents);

  const { previews, proposed, lone } = posesInBox(session, constrained, { aspect: mods.constrain });
  const key = gctx.draggedIds[0]!;
  const ruled = lone ? framedBounds(lone.world, lone.g) : proposed;
  gctx.current = new Map<string, Bounds>([[key, outsetBox(ruled, box.extents)]]);
  return { previews, proposed };
}
