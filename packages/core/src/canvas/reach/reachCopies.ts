/** Where a node's box paints once every container above it that paints copies has painted it again. */
import type { ReachRec, ReachSlab } from './reachRec';
import { BOX_ALL, BOX_NONE, BOX_SOME, type BoxKind, type BoxImage } from './reachTypes';

/** Boxes past which a copying container's whole reach stands for its copies of one box. */
const COPIES_MAX = 64;

/** A box a node paints in, and how many times its own size a margin around it grows there: a copy that magnifies
 *  by 4 paints a screen-sized stroke 4 times as wide, in world units, as the original. */
export interface CopiedBox {
  box: Float64Array;
  grow: number;
}

/** `box` grown by `by` on every side. */
export function padded(box: Float64Array, by: number, dim: number): Float64Array {
  const out = box.slice();
  for (let i = 0; i < dim; i++) {
    out[i] = box[i]! - by;
    out[dim + i] = box[dim + i]! + by;
  }
  return out;
}

/** How far `pad` reaches past `box` on its widest side. */
export function outward(box: Float64Array, pad: Float64Array, dim: number): number {
  let most = 0;
  for (let i = 0; i < dim; i++) most = Math.max(most, box[i]! - pad[i]!, pad[dim + i]! - box[dim + i]!);
  return most;
}

/** Apply an image, treating a void result as a written finite box. */
export function readImage(map: BoxImage, box: Float64Array, out: Float64Array): BoxKind {
  return map(box, 0, out, 0) ?? BOX_SOME;
}

/** The largest factor any of `images` grows a margin around `box` by: each maps `box` and `box` padded by one
 *  unit, and the widest difference is that copy's factor. Needs nothing from an image but its map, so it holds in
 *  any dimension. `'all'` when an image is unbounded. */
export function imageGrowth(images: readonly BoxImage[], box: Float64Array, dim: number): number | 'all' {
  const pad = padded(box, 1, dim);
  const a = new Float64Array(2 * dim), b = new Float64Array(2 * dim);
  let most = 0;
  for (const map of images) {
    const kind = readImage(map, box, a);
    if (kind === BOX_NONE) continue;
    const paddedKind = readImage(map, pad, b);
    if (kind === BOX_ALL || paddedKind !== BOX_SOME) return 'all';
    most = Math.max(most, outward(a, b, dim));
  }
  return most;
}

/**
 * `box` and each copy of it the containers from `from` up paint, each with the factor its copies grow a margin by,
 * or `'all'` when a copy is unbounded. Each container's copies are the ones its record holds, as its reach was last
 * computed: asked before a change applies, it answers where the copies were painted, and after, where they are.
 * `grow` is the factor the margin around `box` has already grown by below `from`: 1 for a node's own box, its
 * record's `growth` for a container's whole reach.
 */
export function copiedBoxes(slab: ReachSlab, from: ReachRec | null, box: Float64Array, grow = 1): CopiedBox[] | 'all' {
  const { dim } = slab;
  const span = 2 * dim;
  // Each box goes with its twin padded by the margin it carries, mapped alike, so nested copies compose their growth.
  let out = [{ box, pad: padded(box, grow, dim) }];
  for (let a = from; a !== null && a.id !== null; a = a.parent) {
    const images = a.images;
    if (images === null) continue;
    if (out.length * (images.length + 1) > COPIES_MAX) {
      if (a.reach === BOX_ALL) return 'all';
      if (a.reach !== BOX_NONE) {
        const reach = slab.data.slice(slab.reachAt(a), slab.reachAt(a) + span);
        out = [{ box: reach, pad: padded(reach, a.growth, dim) }];
      }
      continue;
    }
    const next = out.slice();
    for (const map of images) {
      for (const b of out) {
        const o = new Float64Array(span), p = new Float64Array(span);
        const kind = readImage(map, b.box, o);
        if (kind === BOX_NONE) continue;
        if (kind === BOX_ALL || readImage(map, b.pad, p) !== BOX_SOME) return 'all';
        next.push({ box: o, pad: p });
      }
    }
    out = next;
  }
  return out.map(({ box: b, pad }) => ({ box: b, grow: outward(b, pad, dim) }));
}
