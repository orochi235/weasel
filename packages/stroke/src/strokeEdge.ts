/**
 * Where a stroke's outline edge runs near a point: what an editor that drags a
 * stroke's edge hit-tests and measures against.
 */
import { pathContainsPoint, segmentT, lerp, type Path } from '@weasel-js/geom';
import { resolveScreenLength } from '@weasel-js/paint';
import { anchorSlot, extractPolylines, type Polyline } from '@weasel-js/geom/tessellate';
import type { Stroke, VertexWidth } from '@weasel-js/paint';
import { strokeFlattening } from './tessellate/flattening';
import { nibWidthScale } from './tessellate/nib';
import { cornerResolved, widthHasInk } from './tessellate/stroke';
import { populateWidths } from './tessellate/vertexWidths';
import { windowTrim } from './trim/windowPolylines';

/** One side of a stroke's ribbon, as `VertexWidth` names them. */
export type StrokeSide = 'left' | 'right';

/** Where along a path a {@link StrokeEdgeHit} lies: between two neighboring anchors, numbered as `vertexWidths` numbers
 *  them, a closing curve's end by its own number. On a cut corner both are that corner's. */
export interface StrokeEdgeSegment {
  from: number;
  to: number;
  /** The fraction of the drawn length from `from` to `to`, which the widths of the two are blended by. */
  t: number;
}

/** A stroke's edge nearest a point, as {@link nearestStrokeEdge} finds it. */
export interface StrokeEdgeHit {
  /** The point on the path's flattening the edge is measured from. */
  x: number;
  y: number;
  /** The unit normal there, pointing from the path toward the edge. */
  nx: number;
  ny: number;
  /** Which edge this is. */
  side: StrokeSide;
  /** How far each edge sits from the path there, as drawn: per-vertex widths,
   *  the nib, and alignment applied. An inner or outer stroke draws one side
   *  only, the other being the path itself, at 0. */
  left: number;
  right: number;
  /** The point of the drawn edge nearest the query point: along the normal
   *  beside the path, and on the cap past an open end. */
  outline: { x: number; y: number };
  /** How far the query point lies outside the edge, which is its distance from
   *  `outline`; negative inside the ink. */
  gap: number;
  /** What a stored half-width is multiplied by to give the edge's distance
   *  there: the nib's factor, doubled for an inner or outer stroke. */
  factor: number;
  /** The stretch of the path the hit lies on. */
  segment: StrokeEdgeSegment;
  /** The anchor of the path whose cut corner the hit lies on, numbered as
   *  `vertexWidths` numbers them; absent off a cut corner. */
  corner?: number;
}

/** Options for {@link nearestStrokeEdge}. */
export interface StrokeEdgeOptions {
  /** Screen pixels per world unit, for a `{ px }` width. Default 1. */
  scale?: number;
  flattenTolerance?: number;
}

/**
 * The edge of `stroke`, drawn along `path`, that passes nearest `(x, y)`,
 * measured along the path's normal: either side of a centered stroke, with
 * per-vertex widths (each side of a pair on its own) and the nib applied. An
 * inner or outer stroke is a centered one twice as wide cut to one side of the
 * path's fill, so its edge is the one on that side, at twice the distance, and
 * a point on the far side is measured to it across the ink. Past an open end
 * the cap decides how far the edge runs: to the end for a butt cap, half the
 * width beyond for a square one, and round the end for a round one. Joins and
 * markers are not considered. `null` when the path has no segment of any length,
 * or the stroke has no width, which draws nothing whatever its per-vertex widths.
 */
export function nearestStrokeEdge(
  path: Path, stroke: Stroke, x: number, y: number, opts: StrokeEdgeOptions = {},
): StrokeEdgeHit | null {
  const width = resolveScreenLength(stroke.width ?? 1, opts.scale ?? 1);
  if (!widthHasInk(width)) return null;
  // The flattening is in the path's offsets from its origin; the point and the hit are not.
  if (path.kind === 'polygon' && path.origin) {
    const { origin: { x: ox, y: oy }, ...offsets } = path;
    const hit = nearestStrokeEdge(offsets, stroke, x - ox, y - oy, opts);
    return hit && { ...hit, x: hit.x + ox, y: hit.y + oy, outline: { x: hit.outline.x + ox, y: hit.outline.y + oy } };
  }
  const { path: outline, vertexWidths: vw, sources } = cornerResolved(path, stroke.vertexWidths);
  const nibScale = stroke.nib ? nibWidthScale(stroke.nib) : null;
  const align = stroke.align ?? 'center';
  const cap = stroke.cap ?? 'butt';
  let best: StrokeEdgeHit | null = null;
  for (const pl of drawnRuns(path, outline, stroke, vw, width, opts.flattenTolerance)) {
    const P = pl.points, W = pl.widths, O = pl.offsets;
    const n = P.length / 2;
    const segCount = pl.closed ? n : n - 1;
    const inked = align === 'center' ? null : inkedSide(path, P, segCount, align === 'inner');
    // An open run's caps sit on its first and last spans of any length, as the ribbon puts them.
    const [first, last] = pl.closed ? [-1, -1] : spanEnds(P, segCount);
    for (let i = 0; i < segCount; i++) {
      const j = (i + 1) % n;
      const ax = P[i * 2], ay = P[i * 2 + 1];
      const dx = P[j * 2] - ax, dy = P[j * 2 + 1] - ay;
      const len2 = dx * dx + dy * dy;
      if (len2 === 0) continue;
      const len = Math.sqrt(len2);
      const f = segmentT(x, y, ax, ay, P[j * 2], P[j * 2 + 1]);
      const fx = ax + dx * f, fy = ay + dy * f;
      const rx = -dy / len, ry = dx / len;
      const d = (x - fx) * rx + (y - fy) * ry;
      const w = W ? lerp(W[i], W[j], f) : width;
      const o = O ? lerp(O[i], O[j], f) : 0;
      const turn = f > 0 && f < 1 ? 0 : turnAt(P, pl.closed, i, f > 0 ? 1 : -1, x, y);
      // Short of a neighboring segment's end, that segment measures the point.
      if (turn === null) continue;
      const past = pl.closed ? 0 : pastEnd(x - ax, y - ay, dx, dy, len, i === first, i === last);
      const scale = inked ? 2 : 1;
      // Past an open end a round cap is one arc about the middle of its two edges, so the point names the side of
      // that middle it is on; elsewhere, the side of the path.
      const on: StrokeSide = past > 0 && cap === 'round' ? (d >= scale * o ? 'right' : 'left')
        : (turn || -d) <= 0 ? 'right' : 'left';
      const side = inked ?? on;
      const left = inked === 'right' ? 0 : scale * (w / 2 - o);
      const right = inked === 'left' ? 0 : scale * (w / 2 + o);
      const edge = side === 'right' ? right : left;
      const sign = side === 'right' ? 1 : -1;
      const { gap, ...outline } = edgePointNear(x, y, {
        fx, fy, nx: rx * sign, ny: ry * sign, edge, acrossInk: on !== side,
        past: past > 0 ? { by: past, ux: f > 0 ? dx / len : -dx / len, uy: f > 0 ? dy / len : -dy / len } : null,
        cap, half: scale * w / 2,
      });
      if (best !== null && Math.abs(gap) >= Math.abs(best.gap)) continue;
      const corner = sources ? cornerOf(pl, sources, i, j) : undefined;
      best = {
        x: fx, y: fy, nx: rx * sign, ny: ry * sign, side, left, right, outline, gap,
        factor: scale * (nibScale ? nibScale(dx / len, dy / len) : 1),
        segment: segmentOf(pl, sources, i, j, f),
        ...(corner === undefined ? {} : { corner }),
      };
    }
  }
  return best;
}

/** The runs of `outline`, `path` with its corners cut, that `stroke` draws: flattened, widths populated, and
 *  windowed by its trim, so a trimmed-away stretch has no edge and a cut end takes the cap. */
export function drawnRuns(
  path: Path, outline: Path, stroke: Stroke, vw: readonly VertexWidth[] | null, width: number,
  flattenTolerance: number | undefined,
): Polyline[] {
  const polylines = extractPolylines(outline, strokeFlattening(flattenTolerance, width, vw ?? undefined));
  for (const pl of polylines) populateWidths(pl, vw, stroke.nib, width);
  if (stroke.trim === undefined) return polylines;
  return windowTrim(polylines, path, stroke.trim)?.windowed.map((run) => run.polyline) ?? [];
}

/** The source anchor whose cut corner the flattened segment from point `i` to point `j` of `pl` lies on: the one
 *  both ends of the cut path's segment it belongs to came from. Undefined off a corner. A polyline without anchor
 *  arrays has each point as its own anchor, as {@link segmentOf} and `polylineAnchors` read it. */
export function cornerOf(pl: Polyline, sources: Uint32Array, i: number, j: number): number | undefined {
  const a = pl.anchorA?.[i] ?? i;
  const b = j === 0 && pl.closed ? pl.closeAnchor ?? pl.anchorA?.[0] ?? 0 : pl.anchorB?.[j] ?? j;
  if (a === b) return undefined;
  return sources[a] === sources[b] ? sources[a] : undefined;
}

/** Where the point `f` of the way along the chord from point `i` to point `j` of `pl` lies on the authored path. */
function segmentOf(pl: Polyline, sources: Uint32Array | null, i: number, j: number, f: number): StrokeEdgeSegment {
  const { anchorA: A, anchorB: B, anchorT: T } = pl;
  const authored = (anchor: number) => (sources ? sources[anchorSlot(anchor)] : anchorSlot(anchor));
  const closes = j === 0 && pl.closed;
  const start = A && B && T && A[i] !== B[i] ? T[i] : 0;
  const end = !closes && A && B && T && A[j] !== B[j] ? T[j] : 1;
  return {
    from: authored(A?.[i] ?? i),
    to: authored(closes ? pl.closeAnchor ?? A?.[0] ?? 0 : B?.[j] ?? j),
    t: lerp(start, end, f),
  };
}

/** The first and last of a polyline's `segCount` spans that have any length; -1 for both when none has. */
function spanEnds(P: ArrayLike<number>, segCount: number): [number, number] {
  const n = P.length / 2;
  const long = (i: number) => {
    const j = (i + 1) % n;
    return P[j * 2] !== P[i * 2] || P[j * 2 + 1] !== P[i * 2 + 1];
  };
  let first = 0, last = segCount - 1;
  while (first < segCount && !long(first)) first++;
  while (last > first && !long(last)) last--;
  return first < segCount ? [first, last] : [-1, -1];
}

/** How far a point `(px, py)` from a segment's start, the segment running `(dx, dy)` of length `len`, lies past the
 *  open end it is at: before the start of a `first` segment or beyond the end of a `last`; 0 elsewhere. */
function pastEnd(px: number, py: number, dx: number, dy: number, len: number, first: boolean, last: boolean): number {
  const along = (px * dx + py * dy) / len;
  // A point on the end itself is not past it, whatever the rounding.
  const slack = len * 1e-9;
  if (first && along < -slack) return -along;
  if (last && along > len + slack) return along - len;
  return 0;
}

/** Which way the path turns where the segment from point `i` meets the next (`step` 1) or the one before (−1), for a
 *  point nearest that segment at the end they share: positive toward its right edge, so the point is off the left; 0
 *  going straight on or at an open end. Null when the point lies beside the neighbor rather than past its end too. */
function turnAt(P: ArrayLike<number>, closed: boolean, i: number, step: 1 | -1, x: number, y: number): number | null {
  const n = P.length / 2;
  const at = (p: number) => ((p % n) + n) % n * 2;
  const dx = P[at(i + 1)] - P[at(i)], dy = P[at(i + 1) + 1] - P[at(i) + 1];
  for (let k = 1; k < n; k++) {
    const p = i + step * k;
    if (!closed && (p < 0 || p >= n - 1)) return 0;
    const ex = P[at(p + 1)] - P[at(p)], ey = P[at(p + 1) + 1] - P[at(p) + 1];
    const len2 = ex * ex + ey * ey;
    if (len2 === 0) continue;
    const shared = at(step > 0 ? p : p + 1);
    const past = step * ((x - P[shared]) * ex + (y - P[shared + 1]) * ey);
    return past > len2 * 1e-9 ? null : step * (dx * ey - dy * ex);
  }
  return 0;
}

/** One side's edge where a point's nearest place on the path is `(fx, fy)`. */
interface EdgePlace {
  fx: number;
  fy: number;
  /** The unit normal toward the edge, and how far along it the edge sits. */
  nx: number;
  ny: number;
  edge: number;
  /** Whether the point is on the side an aligned stroke leaves bare. */
  acrossInk: boolean;
  /** How far past an open end the point lies, and the unit direction the path leaves by there. */
  past: { by: number; ux: number; uy: number } | null;
  cap: NonNullable<Stroke['cap']>;
  /** Half the ribbon's width there, both sides counted. */
  half: number;
}

/** The point of the edge at `at` nearest `(x, y)`, and `(x, y)`'s gap to it. */
function edgePointNear(x: number, y: number, at: EdgePlace): { x: number; y: number; gap: number } {
  const { fx, fy, nx, ny, edge, past, half } = at;
  const alongNormal = { x: fx + nx * edge, y: fy + ny * edge };
  if (past && at.cap !== 'round') {
    // The edge runs `carried` past the end: a point beside that stretch is measured across it, one beyond to its end.
    const carried = at.cap === 'square' ? half : 0;
    const reach = Math.min(past.by, carried);
    const across = (x - fx) * nx + (y - fy) * ny - edge;
    const gap = past.by > carried ? Math.hypot(past.by - carried, across) : at.acrossInk ? -across : across;
    return { x: alongNormal.x + past.ux * reach, y: alongNormal.y + past.uy * reach, gap };
  }
  if (at.acrossInk) return { ...alongNormal, gap: Math.hypot(x - alongNormal.x, y - alongNormal.y) };
  // A round cap is drawn about the middle of its two edges, off the path where they differ.
  const shift = past ? edge - half : 0;
  const cx = fx + nx * shift, cy = fy + ny * shift, radius = past ? half : edge;
  const off = Math.hypot(x - cx, y - cy);
  if (off === 0) return { x: cx + nx * radius, y: cy + ny * radius, gap: -radius };
  return { x: cx + ((x - cx) / off) * radius, y: cy + ((y - cy) / off) * radius, gap: off - radius };
}

/** The side of a flattened subpath an aligned stroke inks: the one inside
 *  `path`'s fill for an inner stroke, outside for an outer. Read once, beside
 *  the longest segment, since a subpath that does not cross itself keeps its
 *  fill on one side. */
export function inkedSide(path: Path, P: ArrayLike<number>, segCount: number, inner: boolean): StrokeSide {
  const n = P.length / 2;
  let at = -1, longest = 0;
  for (let i = 0; i < segCount; i++) {
    const j = (i + 1) % n;
    const l = Math.hypot(P[j * 2] - P[i * 2], P[j * 2 + 1] - P[i * 2 + 1]);
    if (l > longest) { longest = l; at = i; }
  }
  if (at < 0) return inner ? 'right' : 'left';
  const j = (at + 1) % n;
  const dx = P[j * 2] - P[at * 2], dy = P[j * 2 + 1] - P[at * 2 + 1];
  const probe = Math.min(longest, 1) * 1e-3;
  const mx = (P[at * 2] + P[j * 2]) / 2 - (dy / longest) * probe;
  const my = (P[at * 2 + 1] + P[j * 2 + 1]) / 2 + (dx / longest) * probe;
  return pathContainsPoint(path, mx, my) === inner ? 'right' : 'left';
}
