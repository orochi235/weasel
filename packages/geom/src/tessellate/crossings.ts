/** Rebuilding outlines as the non-crossing boundary of their fill. */

import { boundaryPieces, chainLoops, loopsToContours } from './boundary';
import { anyContact } from './evenOdd';
import { nestRings, type Ring } from './nesting';
import { cutAtContacts, cutAtCrossings, edgesOf, weld } from './outlineEdges';

/** Flattened contours with each vertex's anchor parameterization. */
export interface FlattenedContours {
  coords: number[];
  contourStarts: number[];
  anchorA: number[];
  anchorB: number[];
  anchorT: number[];
  /** By vertex, the anchors the edge arriving there ends on, where they are not the vertex's own: at a corner
   *  between two outlines' edges, the vertex's are the leaving edge's. */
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
 * their rings: `flat` itself when no two edges meet and nothing winds past 1,
 * else the fill's boundary as loops that neither cross nor overlap. `flat`
 * too, unresolved, when that boundary would not close into loops.
 */
export function nonzeroContours(flat: FlattenedContours): { contours: FlattenedContours; rings: Ring[] } {
  if (!anyContact(flat)) {
    const rings = nestRings(flat);
    if (rings.every((r) => Math.abs(r.winding) <= 1)) return { contours: flat, rings };
  }
  const out = resolve(flat, (w) => w !== 0)!;
  const contours = out.complete ? out.contours : flat;
  return { contours, rings: nestRings(contours) };
}

/**
 * How much work resolving an even-odd fill may take, as boundary pieces times
 * edges: each piece is judged by a winding count over every edge. 2^20 of it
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
  const edges = edgeCount(flat);
  const maxCuts = Math.floor(MAX_EVENODD_RESOLVE_WORK / edges - edges);
  if (!(maxCuts >= 0)) return null;
  const out = resolve(flat, (w) => (w & 1) !== 0, maxCuts);
  return out !== null && out.complete ? out.contours : null;
}

/** `null` when the edges take more than `maxCuts` cuts, each adding a piece. */
function resolve(
  flat: FlattenedContours, filled: (winding: number) => boolean, maxCuts = Infinity,
): { contours: FlattenedContours; complete: boolean } | null {
  const edges = edgesOf(flat);
  const crossingCuts = cutAtCrossings(edges, maxCuts);
  if (crossingCuts < 0 || !cutAtContacts(edges, maxCuts - crossingCuts)) return null;
  weld(edges);
  const pieces = boundaryPieces(edges, filled);
  const { loops, complete } = chainLoops(pieces);
  return { contours: loopsToContours(loops), complete };
}

function edgeCount(flat: FlattenedContours): number {
  const { coords, contourStarts } = flat;
  const total = coords.length / 2;
  let n = 0;
  contourStarts.forEach((start, c) => {
    const end = c + 1 < contourStarts.length ? contourStarts[c + 1] : total;
    for (let i = start; i < end; i++) {
      const j = i + 1 < end ? i + 1 : start;
      if (coords[i * 2] !== coords[j * 2] || coords[i * 2 + 1] !== coords[j * 2 + 1]) n++;
    }
  });
  return n;
}
