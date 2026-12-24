/**
 * The corner cuts a refit has to keep. A corner draws its stored setback
 * clamped by the segments beside it, so a refit that moves the anchors next
 * to a corner changes the cut it draws unless it holds those lengths.
 */
import type { PenAnchor } from './anchors';
import { anchorsToPath } from './anchorWrite';
import { cornerFrames } from './corners';
import { flatPoints, segmentLength } from './segmentLength';

/** The cut each corner of a subpath draws now. */
export interface CornerTrims {
  /** How far along each segment beside anchor `i` its corner cuts, 0 for none. */
  trim: number[];
  /** Whether the segment from anchor `k` to the next is clamped: the cuts at its ends take all of it. */
  clamped: boolean[];
}

/**
 * The cuts `sub`'s corners draw. A refit keeps them by keeping the anchor at
 * the far end of a clamped segment, and by putting no new anchor within a
 * corner's trim along a segment beside it. It keeps the stored radius too,
 * rather than lowering it to the trim.
 */
export function cornerTrims(sub: readonly PenAnchor[], closed: boolean): CornerTrims {
  const n = sub.length;
  const trim = new Array<number>(n).fill(0);
  const clamped = new Array<boolean>(n).fill(false);
  if (!sub.some((a) => (a.corner?.radius ?? 0) > 0)) return { trim, clamped };
  for (const f of cornerFrames(anchorsToPath([[...sub]], [closed]))) if (f.index < n) trim[f.index] = f.trim;
  const segs = closed ? n : n - 1;
  for (let k = 0; k < segs; k++) {
    const ends = trim[k] + trim[(k + 1) % n];
    clamped[k] = ends > 0 && ends >= edgeLength(sub[k], sub[(k + 1) % n]) * (1 - 1e-9);
  }
  return { trim, clamped };
}

/** The length of the segment from anchor `a` to anchor `b`. */
export function edgeLength(a: PenAnchor, b: PenAnchor): number {
  const pts = !a.outHandle && !b.inHandle ? [a, b] : [a, a.outHandle ?? a, b.inHandle ?? b, b];
  return segmentLength(flatPoints(pts), 2);
}
