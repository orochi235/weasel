/**
 * Where a stroke's outline edge runs near a point: what an editor that drags a
 * stroke's edge hit-tests and measures against.
 */
import { segmentT, lerp, type Path } from '@weasel-js/geom';
import { resolveScreenLength } from '@weasel-js/paint';
import { anchorSlot, extractPolylines, type Polyline } from '@weasel-js/geom/tessellate';
import type { Stroke, VertexWidth } from '@weasel-js/paint';
import { alignedFill, type AlignedFill } from './alignedFill';
import { dashPolylines } from './tessellate/dash';
import { strokeFlattening } from './tessellate/flattening';
import { nibWidthScale } from './tessellate/nib';
import { cornerResolved, widthHasInk } from './tessellate/stroke';
import { windowRibbon } from './tessellate/ribbonWindow';
import { populateWidths, type WidthScale } from './tessellate/vertexWidths';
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
   *  the nib, and alignment applied. An inner or outer stroke draws its ribbon
   *  twice as wide and cut to the fill, so a side it leaves bare is at 0 and an
   *  inked side ends where the fill does, if that is nearer. */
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
 * measured along the path's normal: either side, whichever is nearer, with
 * per-vertex widths (each side of a pair on its own) and the nib applied. An
 * inner or outer stroke is a centered one twice as wide cut to the path's fill,
 * so it inks a side of a segment where that side lies inside the fill (inner)
 * or outside it (outer), read where the point's nearest place on the segment
 * is, at twice the distance; a point beside a side it leaves bare is measured
 * to the inked one across the ink. Past an open end the cap decides how far the
 * edge runs: to the end for a butt cap, half the width beyond for a square one,
 * and round the end for a round one, at a dash's ends as at the line's: a gap
 * between dashes has no edge. Joins and markers are not considered.
 * `null` when the path has no segment of any length, the stroke has no width,
 * which draws nothing whatever its per-vertex widths, or it inks no side of any.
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
  const whole = flatOutline(outline, stroke, vw, width, opts.flattenTolerance);
  const align = stroke.align ?? 'center';
  const look: EdgeLook = {
    width, cap: stroke.cap ?? 'butt', sources,
    fill: align === 'center' ? null : alignedFill(path, whole, align === 'inner'),
    nibScale: stroke.nib ? nibWidthScale(stroke.nib) : null,
  };
  // Every segment's nearest place first, then the sides measured nearest first, so a segment that cannot beat the
  // best so far is never probed against the fill.
  const places: SegmentPlace[] = [];
  for (const pl of drawnRuns(path, whole, stroke, true)) {
    const n = pl.points.length / 2;
    const segCount = pl.closed ? n : n - 1;
    // An open run's caps sit on its first and last spans of any length, as the ribbon puts them.
    const ends = pl.closed ? null : spanEnds(pl.points, segCount);
    for (let i = 0; i < segCount; i++) {
      const place = segmentPlace(pl, i, ends, x, y, look);
      if (place) places.push(place);
    }
  }
  places.sort((a, b) => a.atLeast - b.atLeast);
  let best: StrokeEdgeHit | null = null;
  for (const place of places) {
    if (best !== null && place.atLeast >= Math.abs(best.gap)) break;
    const hit = segmentHit(place, x, y, look);
    if (hit && (best === null || Math.abs(hit.gap) < Math.abs(best.gap))) best = hit;
  }
  return best;
}

/** What every segment of one query reads alike. */
interface EdgeLook {
  width: number;
  cap: NonNullable<Stroke['cap']>;
  sources: Uint32Array | null;
  /** The fill an inner or outer stroke is cut to; null for a centered one. */
  fill: AlignedFill | null;
  nibScale: WidthScale | null;
}

/** A query point's nearest place on one segment of a run, `f` of the way from point `i` to point `j`. */
interface SegmentPlace {
  pl: Polyline;
  i: number;
  j: number;
  f: number;
  /** The segment's start, its run, and length. */
  ax: number;
  ay: number;
  dx: number;
  dy: number;
  len: number;
  /** The full width there, and how far the ribbon's middle sits right of the path. */
  w: number;
  o: number;
  /** The side the point is on. */
  on: StrokeSide;
  /** How far past an open end the point lies; 0 elsewhere. */
  past: number;
  /** Less than or as much as any gap this segment can give, however its sides are inked. */
  atLeast: number;
}

/** Where `(x, y)` lies against segment `i` of `pl`; null for a segment of no length, or one whose neighbor measures
 *  the point. `ends` are the run's first and last spans of any length, null for a closed run. */
function segmentPlace(
  pl: Polyline, i: number, ends: [number, number] | null, x: number, y: number, look: EdgeLook,
): SegmentPlace | null {
  const P = pl.points, W = pl.widths, O = pl.offsets;
  const j = (i + 1) % (P.length / 2);
  const ax = P[i * 2], ay = P[i * 2 + 1];
  const dx = P[j * 2] - ax, dy = P[j * 2 + 1] - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return null;
  const len = Math.sqrt(len2);
  const f = segmentT(x, y, ax, ay, P[j * 2], P[j * 2 + 1]);
  const turn = f > 0 && f < 1 ? 0 : turnAt(P, pl.closed, i, f > 0 ? 1 : -1, x, y);
  // Short of a neighboring segment's end, that segment measures the point.
  if (turn === null) return null;
  const fx = ax + dx * f, fy = ay + dy * f;
  const d = (x - fx) * -dy / len + (y - fy) * dx / len;
  const w = W ? lerp(W[i], W[j], f) : look.width;
  const o = O ? lerp(O[i], O[j], f) : 0;
  const past = ends ? pastEnd(x - ax, y - ay, dx, dy, len, i === ends[0], i === ends[1]) : 0;
  const scale = look.fill ? 2 : 1;
  // Past an open end a round cap is one arc about the middle of its two edges, so the point names the side of that
  // middle it is on; elsewhere, the side of the path.
  const on: StrokeSide = past > 0 && look.cap === 'round' ? (d >= scale * o ? 'right' : 'left')
    : (turn || -d) <= 0 ? 'right' : 'left';
  // Beside the segment, no edge is nearer than the point's distance from it, less the farther edge's.
  const atLeast = past > 0 ? 0 : Math.max(0, Math.hypot(x - fx, y - fy) - scale * (w / 2 + Math.abs(o)));
  return { pl, i, j, f, ax, ay, dx, dy, len, w, o, on, past, atLeast };
}

/** The nearer of `place`'s inked sides to `(x, y)`, the point's own side first where they tie; null when the stroke
 *  inks neither. */
function segmentHit(place: SegmentPlace, x: number, y: number, look: EdgeLook): StrokeEdgeHit | null {
  const { pl, i, j, f, ax, ay, dx, dy, len, w, o, on, past } = place;
  const { fill } = look;
  const rx = -dy / len, ry = dx / len;
  const inks = (sign: 1 | -1) => !fill || fill.inks(ax, ay, ax + dx, ay + dy, f, rx * sign, ry * sign);
  const inkedRight = inks(1), inkedLeft = inks(-1);
  if (!inkedRight && !inkedLeft) return null;
  const scale = fill ? 2 : 1;
  const fx = ax + dx * f, fy = ay + dy * f;
  // An aligned stroke's doubled ribbon is cut to the fill, which can end it short of its full width.
  const drawn = (inked: boolean, full: number, sign: 1 | -1) =>
    !inked ? 0 : fill ? Math.min(full, fill.reach(fx, fy, rx * sign, ry * sign)) : full;
  const left = drawn(inkedLeft, scale * (w / 2 - o), -1);
  const right = drawn(inkedRight, scale * (w / 2 + o), 1);
  const measure = (side: StrokeSide, across: Across) => {
    const sign = side === 'right' ? 1 : -1;
    return edgePointNear(x, y, {
      fx, fy, nx: rx * sign, ny: ry * sign, edge: side === 'right' ? right : left, across,
      past: past > 0 ? { by: past, ux: f > 0 ? dx / len : -dx / len, uy: f > 0 ? dy / len : -dy / len } : null,
      cap: look.cap, half: scale * w / 2,
    });
  };
  const far: StrokeSide = on === 'right' ? 'left' : 'right';
  const onInked = on === 'right' ? inkedRight : inkedLeft;
  const near = onInked ? measure(on, 'no') : null;
  const across = (on === 'right' ? inkedLeft : inkedRight)
    ? measure(far, !onInked ? 'bare' : near!.gap < 0 ? 'inside' : 'outside') : null;
  const [side, { gap, ...outline }] = near && (!across || Math.abs(near.gap) <= Math.abs(across.gap))
    ? [on, near] as const : [far, across!] as const;
  const sign = side === 'right' ? 1 : -1;
  const corner = look.sources ? cornerOf(pl, look.sources, i, j) : undefined;
  return {
    x: fx, y: fy, nx: rx * sign, ny: ry * sign, side, left, right, outline, gap,
    factor: scale * (look.nibScale ? look.nibScale(dx / len, dy / len) : 1),
    segment: segmentOf(pl, look.sources, i, j, f),
    ...(corner === undefined ? {} : { corner }),
  };
}

/** `outline`, `path` with its corners cut, flattened as `stroke` draws it, every subpath whole, widths populated. */
export function flatOutline(
  outline: Path, stroke: Stroke, vw: readonly VertexWidth[] | null, width: number, flattenTolerance: number | undefined,
): Polyline[] {
  const polylines = extractPolylines(outline, strokeFlattening(flattenTolerance, width, vw ?? undefined));
  for (const pl of polylines) populateWidths(pl, vw, stroke.nib, width);
  return polylines;
}

/** The runs of `whole`, the flattened outline, that `stroke` draws along `path`: windowed by its trim, and with
 *  `dashed` cut into its dashes as the ribbon cuts them, so a stretch it leaves bare has no edge and a cut end takes
 *  the cap. */
export function drawnRuns(path: Path, whole: Polyline[], stroke: Stroke, dashed = false): Polyline[] {
  if (!dashed || stroke.dash === undefined) {
    if (stroke.trim === undefined) return whole;
    return windowTrim(whole, path, stroke.trim)?.windowed.map((run) => run.polyline) ?? [];
  }
  if (stroke.trim === undefined) return dashPolylines(whole, stroke.dash, undefined, undefined, stroke.dashOffset);
  // The pattern runs from where the untrimmed stroke puts it, over the untrimmed length, as the ribbon's does.
  const { runs, phases, dashLength } = windowRibbon(whole, windowTrim(whole, path, stroke.trim), null, undefined, undefined, true);
  return dashPolylines(runs, stroke.dash, phases, dashLength, stroke.dashOffset);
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

/** Where a point lies against the side measured: on it (`no`), or across the path from it, where the other side
 *  inks it (`inside`), inks less than reaches it (`outside`), or leaves it bare (`bare`). */
type Across = 'no' | 'inside' | 'outside' | 'bare';

/** One side's edge where a point's nearest place on the path is `(fx, fy)`. */
interface EdgePlace {
  fx: number;
  fy: number;
  /** The unit normal toward the edge, and how far along it the edge sits. */
  nx: number;
  ny: number;
  edge: number;
  /** Where the point lies against this side. */
  across: Across;
  /** How far past an open end the point lies, and the unit direction the path leaves by there. */
  past: { by: number; ux: number; uy: number } | null;
  cap: NonNullable<Stroke['cap']>;
  /** Half the ribbon's width there, both sides counted. */
  half: number;
}

/** The point of the edge at `at` nearest `(x, y)`, and `(x, y)`'s gap to it. */
function edgePointNear(x: number, y: number, at: EdgePlace): { x: number; y: number; gap: number } {
  const { fx, fy, nx, ny, edge, past, half, across } = at;
  const alongNormal = { x: fx + nx * edge, y: fy + ny * edge };
  if (past && at.cap !== 'round') {
    // The edge runs `carried` past the end: a point beside that stretch is measured across it, one beyond to its end.
    const carried = at.cap === 'square' ? half : 0;
    const reach = Math.min(past.by, carried);
    const beside = (x - fx) * nx + (y - fy) * ny - edge;
    const gap = past.by > carried ? Math.hypot(past.by - carried, beside)
      : across === 'no' ? beside : across === 'inside' ? -Math.abs(beside) : Math.abs(beside);
    return { x: alongNormal.x + past.ux * reach, y: alongNormal.y + past.uy * reach, gap };
  }
  // Across the path the edge is measured through the other side, except to a round cap past the end, which both
  // sides share where both are inked.
  if (across !== 'no' && (!past || across === 'bare')) {
    const dist = Math.hypot(x - alongNormal.x, y - alongNormal.y);
    return { ...alongNormal, gap: across === 'inside' ? -dist : dist };
  }
  // A round cap is drawn about the middle of its two edges, off the path where they differ.
  const shift = past ? edge - half : 0;
  const cx = fx + nx * shift, cy = fy + ny * shift, radius = past ? half : edge;
  const off = Math.hypot(x - cx, y - cy);
  if (off === 0) return { x: cx + nx * radius, y: cy + ny * radius, gap: -radius };
  return { x: cx + ((x - cx) / off) * radius, y: cy + ((y - cy) / off) * radius, gap: off - radius };
}
