/** Rebuilding outlines as the non-crossing boundary of their fill. */

import { boundaryPieces, chainLoops, loopsToContours, outlinePieces } from './boundary';
import { anyContact } from './evenOdd';
import { nestRings, type Ring } from './nesting';
import { mergeRepeats } from './repeats';
import { cutWhereMet, edgesOf, weld, type Edge } from './outlineEdges';

/** Flattened contours with each vertex's anchor parameterization. */
export interface FlattenedContours {
  coords: number[];
  contourStarts: number[];
  anchorA: number[];
  anchorB: number[];
  anchorT: number[];
  /** By vertex, the anchors the edge arriving there ends on, where they are not the vertex's own: at a corner
   *  between two outlines' edges, or where a contour repeats a point, the vertex's are the leaving edge's. */
  arriving?: Map<number, AnchorSample>;
}

/** A point's anchor parameters, as `Mesh` carries them. */
export interface AnchorSample {
  a: number;
  b: number;
  t: number;
}

/**
 * Contours drawing `flat`'s nonzero fill that triangulate ring by ring, with
 * their rings: `flat`'s own, repeated points merged, when no two edges meet and
 * nothing winds past 1, else the fill's boundary as loops that neither cross nor
 * overlap. Its own too, unresolved, when that boundary would not close into loops.
 */
export function nonzeroContours(flat: FlattenedContours): { contours: FlattenedContours; rings: Ring[] } {
  if (!anyContact(flat)) {
    const contours = mergeRepeats(flat);
    const rings = nestRings(contours);
    if (rings.every((r) => Math.abs(r.winding) <= 1)) return { contours, rings };
  }
  const out = resolve(edgesOf(flat), (w) => w !== 0)!;
  const contours = out.complete ? out.contours : mergeRepeats(flat);
  return { contours, rings: nestRings(contours) };
}

/**
 * How much work resolving an even-odd fill may take, as boundary pieces times
 * edges: each piece is judged by a winding count on a ray, which meets an edge
 * in one of its pieces. An outline of few enough pieces to be counted without
 * an index reads them all, and is within this too. 2^20 of it
 * took 10 ms on an Apple M-series core (1024 edges, 2026-10-31), and parity is
 * what the stencil computes for free, so a fill past it keeps the stencil.
 */
export const MAX_EVENODD_RESOLVE_WORK = 2 ** 20;

/**
 * The boundary of `flat`'s even-odd fill as loops that neither cross nor
 * overlap, each with the fill on its left, for outlines that cross or touch.
 * `null` when resolving would pass {@link MAX_EVENODD_RESOLVE_WORK}, or a
 * boundary piece would not close into a loop.
 */
export function resolveEvenOdd(flat: FlattenedContours): FlattenedContours | null {
  const edges = edgesOf(flat);
  const maxCuts = edges.length === 0 ? 0 : Math.floor(MAX_EVENODD_RESOLVE_WORK / edges.length - edges.length);
  if (maxCuts < 0) return null;
  const out = resolve(edges, (w) => (w & 1) !== 0, maxCuts);
  return out !== null && out.complete ? out.contours : null;
}

/** How many times over to cut an outline. Of some 6,000 random ones made to nearly meet at the tolerance, about 1 in
 *  20 took a second time and one took seven (2026-12-27). */
const MAX_ROUNDS = 8;

/** `null` when the edges take more than `maxCuts` cuts, each adding a piece. A piece runs straight between points
 *  moved by up to a tolerance, so it can meet another where the edge it came from met none; when that leaves a loop
 *  open, the pieces are cut again where they now meet, until they close or meet nowhere new. */
function resolve(
  edges: Edge[], filled: (winding: number) => boolean, maxCuts = Infinity,
): { contours: FlattenedContours; complete: boolean } | null {
  let cuts = 0;
  for (let round = 1; ; round++) {
    const made = cutWhereMet(edges, maxCuts - cuts);
    if (made < 0) return null;
    cuts += made;
    weld(edges);
    const pieces = outlinePieces(edges);
    const { loops, complete } = chainLoops(boundaryPieces(pieces, filled));
    if (complete || made === 0 || round === MAX_ROUNDS) return { contours: loopsToContours(loops), complete };
    edges = pieces.map(({ from, to, count }) => ({ from, to, count, eps: Math.max(from.eps, to.eps), cuts: [] }));
  }
}
