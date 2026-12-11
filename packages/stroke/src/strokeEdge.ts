/**
 * Where a stroke's outline edge runs near a point: what an editor that drags a
 * stroke's edge hit-tests and measures against.
 */
import { pathContainsPoint, segmentT, lerp, type Path } from '@weasel-js/geom';
import { resolveScreenLength } from '@weasel-js/paint';
import { extractPolylines, type Polyline } from '@weasel-js/geom/tessellate';
import type { Stroke, VertexWidth } from '@weasel-js/paint';
import { strokeFlattening } from './tessellate/flattening';
import { nibWidthScale } from './tessellate/nib';
import { cornerResolved, widthHasInk } from './tessellate/stroke';
import { populateWidths } from './tessellate/vertexWidths';
import { windowTrim } from './trim/windowPolylines';

/** One side of a stroke's ribbon, as `VertexWidth` names them. */
export type StrokeSide = 'left' | 'right';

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
  /** How far the query point lies outside the edge; negative inside the ink. */
  gap: number;
  /** What a stored half-width is multiplied by to give the edge's distance
   *  there: the nib's factor, doubled for an inner or outer stroke. */
  factor: number;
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
    return hit && { ...hit, x: hit.x + ox, y: hit.y + oy };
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
      const side: StrokeSide = inked ?? (d >= 0 ? 'right' : 'left');
      const scale = inked ? 2 : 1;
      const left = inked === 'right' ? 0 : scale * (w / 2 - o);
      const right = inked === 'left' ? 0 : scale * (w / 2 + o);
      const edge = side === 'right' ? right : left;
      const past = pl.closed ? 0 : pastEnd(x - ax, y - ay, dx, dy, len, i === 0, i === segCount - 1);
      const gap = past > 0 && cap !== 'round'
        ? capGap(past, d * (side === 'right' ? 1 : -1) - edge, cap === 'square' ? scale * w / 2 : 0)
        : radialGap(Math.hypot(x - fx, y - fy), edge, inked !== null && (d >= 0) !== (inked === 'right'));
      if (best !== null && Math.abs(gap) >= Math.abs(best.gap)) continue;
      const sign = side === 'right' ? 1 : -1;
      const corner = sources ? cornerOf(pl, sources, i, j) : undefined;
      best = {
        x: fx, y: fy, nx: rx * sign, ny: ry * sign, side, left, right, gap,
        factor: scale * (nibScale ? nibScale(dx / len, dy / len) : 1),
        ...(corner === undefined ? {} : { corner }),
      };
    }
  }
  return best;
}

/** The runs of `outline`, `path` with its corners cut, that `stroke` draws: flattened, widths populated, and
 *  windowed by its trim, so a trimmed-away stretch has no edge and a cut end takes the cap. */
function drawnRuns(
  path: Path, outline: Path, stroke: Stroke, vw: readonly VertexWidth[] | null, width: number,
  flattenTolerance: number | undefined,
): Polyline[] {
  const polylines = extractPolylines(outline, strokeFlattening(flattenTolerance, width, vw ?? undefined));
  for (const pl of polylines) populateWidths(pl, vw, stroke.nib, width);
  if (stroke.trim === undefined) return polylines;
  return windowTrim(polylines, path, stroke.trim)?.windowed.map((run) => run.polyline) ?? [];
}

/** The source anchor whose cut corner the flattened segment from point `i` to point `j` of `pl` lies on: the one
 *  both ends of the cut path's segment it belongs to came from. Undefined off a corner. */
function cornerOf(pl: Polyline, sources: Uint32Array, i: number, j: number): number | undefined {
  const a = pl.anchorA?.[i];
  const b = j === 0 && pl.closed ? pl.closeAnchor ?? pl.anchorA?.[0] : pl.anchorB?.[j];
  if (a === undefined || b === undefined || a === b) return undefined;
  return sources[a] === sources[b] ? sources[a] : undefined;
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

/** A point's gap to a side's edge, `off` from the path's nearest point: the straight distance, since past a segment's
 *  end the point is off its normal, measured across the ink when the point is on the side an aligned stroke leaves. */
function radialGap(off: number, edge: number, acrossInk: boolean): number {
  return acrossInk ? off + edge : off - edge;
}

/** A point's gap to a side's edge where a butt or square cap ends it, `past` beyond the path's open end and `across`
 *  outside that edge's line: the edge runs `extendsBy` past the end, so a point beside that stretch is measured across
 *  it, and one beyond to its end. */
function capGap(past: number, across: number, extendsBy: number): number {
  return past <= extendsBy ? across : Math.hypot(past - extendsBy, across);
}

/** The side of a flattened subpath an aligned stroke inks: the one inside
 *  `path`'s fill for an inner stroke, outside for an outer. Read once, beside
 *  the longest segment, since a subpath that does not cross itself keeps its
 *  fill on one side. */
function inkedSide(path: Path, P: ArrayLike<number>, segCount: number, inner: boolean): StrokeSide {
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
