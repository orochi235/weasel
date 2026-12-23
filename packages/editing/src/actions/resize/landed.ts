/**
 * The box a resize's poses land in once the output grid has quantized them,
 * read back off those poses so what the gesture reports is what commits.
 */
import { carryPose, invertPlane, planeOf, unionAabb, visualBoundsViaDescriptor } from '@weasel-js/core';
import type { NodeId, Bounds, ResizeAnchor } from '@weasel-js/core';
import { boxFrame } from './boxFrame';
import type { BoxedPoses } from './frame';
import type { ResizePlace } from './session';
import type { PoseFrame } from '@weasel-js/core/engine';

/** `b` grown by `by` on each axis, holding the sides `anchor` holds; by one
 *  factor on both, the larger, when `aspect` locks them together. */
export function grownBox(b: Bounds, by: { x: number; y: number }, anchor: ResizeAnchor, aspect: boolean): Bounds {
  const w = Math.abs(b.width);
  const h = Math.abs(b.height);
  const k = aspect && w > 0 && h > 0 ? Math.max(by.x / w, by.y / h) : null;
  const grow = (extent: number, d: number) => extent + (extent < 0 ? -d : d);
  return sizedAtAnchor(b, grow(b.width, k === null ? by.x : k * w), grow(b.height, k === null ? by.y : k * h), anchor);
}

/** `boxed` with its box, and a lone target's world pose, read back off the
 *  poses the output grid left, so what the gesture reports is what lands. */
export function landedBox(
  place: ResizePlace,
  boxed: BoxedPoses,
  frame: PoseFrame<unknown>,
): BoxedPoses {
  const worlds = new Map(place.writeIds.filter((id) => boxed.previews.has(id)).map((id) => [id, landedWorld(place, id, frame)]));
  const { proposed, lone } = boxed;
  if (lone) {
    const world = worlds.get(lone.id);
    if (world === undefined) return boxed;
    const b = lone.g.getBounds(world);
    // A turned box is pinned at its fixed corner, so only its size carries over.
    const box = boxFrame(place.box, proposed).identity ? b : sizedAtAnchor(proposed, b.width, b.height, place.box.anchor);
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
export function sizedAtAnchor(b: Bounds, width: number, height: number, anchor: ResizeAnchor): Bounds {
  const at = (pos: number, from: number, to: number, side: ResizeAnchor['x']): number =>
    side === 'min' ? pos : side === 'max' ? pos + from - to : pos + (from - to) / 2;
  return { x: at(b.x, b.width, width, anchor.x), y: at(b.y, b.height, height, anchor.y), width, height };
}

/** Where `id` draws through `frame`, in the world the drag measures in. */
export function landedWorld(place: ResizePlace, id: NodeId, frame: PoseFrame<unknown>): unknown {
  const layer = place.scene.get(id)?.layer;
  return carryPose(place.geometryOf(id), frame.world(id), layer === undefined ? null : invertPlane(planeOf(place.view, layer)));
}
