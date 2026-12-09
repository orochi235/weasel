/**
 * What roughen, zigzag, and pucker and bloat share: a path's contours mapped
 * one by one, a contour sampled at even steps of each segment's arc length,
 * and points joined back into a contour by straight segments.
 */
import { cubicEvalAt } from '../curve';
import { tangentAt } from './cornerSegments';
import type { Path, PolygonPath } from '../path';
import {
  cubicContoursToPath, lineSegment, readCubicContours, type CubicContour, type CubicSegment,
} from './cubicContours';
import { joinPaths } from './pathOrigin';
import { placeSubpaths } from './splitSubpaths';
import type { Point } from './cubicMath';
import { segmentLength, segmentTAtLength } from './segmentLength';

/** A point on a contour and the unit direction of travel there, `null` on a
 *  segment of no length. */
export interface ContourSample {
  at: Point;
  dir: Point | null;
}

function sampleAt({ c, line }: CubicSegment, t: number): ContourSample {
  const [x, y] = cubicEvalAt(...c, t);
  const seg = { line, p0: { x: c[0], y: c[1] }, c1: { x: c[2], y: c[3] }, c2: { x: c[4], y: c[5] }, p3: { x: c[6], y: c[7] } };
  return { at: { x, y }, dir: tangentAt(seg, t) };
}

/**
 * Each segment of `contour` sampled `k / pieces` of the way along its length
 * for `k` in `0..pieces-1`. An open contour ends with its last point, which
 * takes the direction its last segment ends on.
 */
export function sampleContour(contour: CubicContour, pieces: number): ContourSample[] {
  const out: ContourSample[] = [];
  for (const seg of contour.segs) {
    // A straight segment's controls sit at its thirds, so its parameter already runs at an even pace.
    const total = seg.line ? 0 : segmentLength(seg.c, 2);
    const even = Number.isFinite(total) && total > 0;
    for (let k = 0; k < pieces; k++) out.push(sampleAt(seg, even ? segmentTAtLength(seg.c, 2, (total * k) / pieces, total) : k / pieces));
  }
  const last = contour.segs.at(-1);
  if (!contour.closed && last !== undefined) out.push(sampleAt(last, 1));
  return out;
}

/**
 * `path` with each contour `pathToCubicContours` reads (dots kept) replaced by
 * `map(contour, i)`, `i` counting contours, written back with `path`'s fill
 * settings. A subpath with no segment, a lone `M`, has nothing to map and
 * keeps its place as it is. `keepEmpty` keeps segments of no length, so a
 * repeated anchor is one more point of its contour.
 */
export function mapContours(
  path: Path, map: (contour: CubicContour, i: number) => CubicContour, keepEmpty = false,
): PolygonPath {
  const slices = path.kind === 'polygon' ? placeSubpaths(path).map((p) => p.sub) : [path];
  const contours = slices.map((slice) => readCubicContours(slice, { keepDots: true, keepEmpty }));
  let i = 0;
  const mapped = contours.map((cs) => cs.map((c) => map(c, i++)));
  if (contours.every((cs) => cs.length > 0)) return cubicContoursToPath(mapped.flat(), path);
  const parts = slices.map((slice, k) => (mapped[k]!.length > 0 ? cubicContoursToPath(mapped[k]!, path) : slice as PolygonPath));
  return { ...joinPaths(parts), fillRule: path.kind === 'polygon' ? path.fillRule : 'nonzero' };
}

/** The one point every control of `contour` sits on, when it is a dot drawn by segments of no extent; else null. */
export function dotOf(contour: CubicContour): Point | null {
  const first = contour.segs[0];
  if (first === undefined) return null;
  const x = first.c[0], y = first.c[1];
  for (const { c } of contour.segs) for (let i = 0; i < 8; i += 2) if (c[i] !== x || c[i + 1] !== y) return null;
  return { x, y };
}

/** `points` joined by straight segments. A closed one leaves its last edge
 *  to the close, so its first point is not written twice. A single point is
 *  one segment of no length, so the contour is kept as a dot. */
export function polylineContour(points: readonly Point[], closed: boolean): CubicContour {
  const segs: CubicSegment[] = [];
  if (points.length === 1) return { segs: [lineSegment(points[0]!.x, points[0]!.y, points[0]!.x, points[0]!.y)], closed };
  for (let i = 1; i < points.length; i++) {
    segs.push(lineSegment(points[i - 1]!.x, points[i - 1]!.y, points[i]!.x, points[i]!.y));
  }
  return { segs, closed };
}

/** A whole number from `min` to 1000, from a param that may be absent or fractional. */
export function countParam(value: number | undefined, fallback: number, min = 0): number {
  const v = value === undefined || !Number.isFinite(value) ? fallback : Math.round(value);
  return Math.max(min, Math.min(v, 1000));
}
