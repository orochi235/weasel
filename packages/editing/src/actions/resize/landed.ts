/**
 * The box a resize's poses land in once the output grid has quantized them,
 * read back off those poses so what the gesture reports is what commits.
 */
import { carryPose, invertPlane, planeOf, unionAabb, visualBoundsViaDescriptor } from '@weasel-js/core';
import type { NodeId, ResizeAnchor } from '@weasel-js/routing';
import type { FramedRect as Bounds } from '@weasel-js/geom';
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
 *  poses the output grid left, so what the gesture reports is what lands.
 *  `worlds` is where they were to draw before the grid. */
export function landedBox(
  place: ResizePlace,
  boxed: BoxedPoses,
  worlds: ReadonlyMap<NodeId, unknown>,
  frame: PoseFrame<unknown>,
): BoxedPoses {
  const { proposed, lone, previews } = boxed;
  if (lone) {
    const world = landedWorld(place, lone.id, frame);
    const b = lone.g.getBounds(world);
    // A turned box is pinned at its fixed corner, so only its size carries over.
    const box = boxFrame(place.box, proposed).identity ? b : sizedAtAnchor(proposed, b.width, b.height, place.box.anchor);
    return { ...boxed, proposed: box, lone: { ...lone, world } };
  }
  const ids = place.writeIds.filter((id) => previews.has(id));
  const unionOf = (worldOf: (id: NodeId) => unknown) => unionAabb(ids.map((id) => visualBoundsViaDescriptor(worldOf(id), place.geometryOf(id))));
  const from = unionOf((id) => worlds.get(id));
  const to = unionOf((id) => landedWorld(place, id, frame));
  if (!from || !to) return boxed;
  // The box need not be the written nodes' union: a derived node's is its own. It takes the change the grid made
  // to that union, and keeps its own signs.
  const x = mapped(proposed.x, proposed.width, from.x, from.width, to.x, to.width);
  const y = mapped(proposed.y, proposed.height, from.y, from.height, to.y, to.height);
  return { ...boxed, proposed: { x: x.at, y: y.at, width: x.extent, height: y.extent } };
}

/** One axis of a box carried by the map that takes the range `from`, `size` long, to `to`, `toSize` long; by its
 *  offset alone where `from` has no extent. */
function mapped(at: number, extent: number, from: number, size: number, to: number, toSize: number): { at: number; extent: number } {
  if (size === 0) return { at: at + to - from, extent };
  return { at: to + ((at - from) / size) * toSize, extent: (extent / size) * toSize };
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
