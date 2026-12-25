/** Where a node's box paints once every container above it that paints copies has painted it again. */
import type { ReachRec, ReachSlab } from './reachRec';
import { BOX_ALL, BOX_NONE } from './reachTypes';

/** Boxes past which a copying container's whole reach stands for its copies of one box. */
const COPIES_MAX = 64;

/** `box` and each copy of it the containers from `from` up paint, or `'all'` when a copy is unbounded. Each container's
 *  copies are the ones its record holds, as its reach was last computed: asked before a change applies, it answers
 *  where the copies were painted, and after, where they are. */
export function copiedBoxes(slab: ReachSlab, from: ReachRec | null, box: Float64Array): Float64Array[] | 'all' {
  const span = 2 * slab.dim;
  let out = [box];
  for (let a = from; a !== null && a.id !== null; a = a.parent) {
    const images = a.images;
    if (images === null) continue;
    if (out.length * (images.length + 1) > COPIES_MAX) {
      if (a.reach === BOX_ALL) return 'all';
      if (a.reach !== BOX_NONE) out = [slab.data.slice(slab.reachAt(a), slab.reachAt(a) + span)];
      continue;
    }
    const next = out.slice();
    for (const map of images) {
      for (const b of out) {
        const o = new Float64Array(span);
        if (map(b, 0, o, 0) === BOX_ALL) return 'all';
        next.push(o);
      }
    }
    out = next;
  }
  return out;
}
