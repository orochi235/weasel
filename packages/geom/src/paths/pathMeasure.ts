/**
 * A path measured once by arc length, so many stations along it cost a binary
 * search each rather than a fresh flatten: what `pointAlongPath` answers one
 * fraction at a time, and what anything placing or bending geometry along a
 * path reads many times over. Lengths and points are exact, read from the
 * path's `pathLengthTable`, so a fraction lands where a stroke trim cuts.
 */
import { segmentArc, tableInternals, type LengthTable, type SegmentArc } from '../along/lengthTable';
import { pathLengthTable } from '../along/pathTable';
import { pointAtLength, pointOnSegmentOnly } from '../along/positions';
import type { Path } from '../path';
import { extractPolylines, type Polyline } from '../tessellate/polyline';
import type { Point } from './cubicMath';
import { lerp } from '../scalar';

/** A point on a path and its heading there. */
export interface PathStation {
  point: Point;
  /** Unit vector along the path at `point`, pointing toward the end. */
  tangent: Point;
}

/** Options for {@link measurePath}. */
export interface MeasurePathOptions {
  /** Curve flattening tolerance, in world units, for the headings `at` and the search `nearest` read; lengths
   *  and points are exact whatever it is. Default 0.5. */
  flattenTolerance?: number;
  /** Keep a vertex that turns further than flattening at the tolerance could as a corner: `at`'s `smooth` heading then
   *  blends only across the vertices flattening made, and a straight edge heads along itself. Default false. */
  keepCorners?: boolean;
}

/** The station on a path nearest a point. */
export interface PathNearestStation extends PathStation {
  /** Arc length at `point`, on the scale {@link PathMeasure.at} reads. */
  s: number;
  /** The subpath side of the projected station at a pen lift. */
  side?: 'before' | 'after';
  /** Distance from the queried point to `point`. */
  distance: number;
}

/** Where a measured path jumps: a pen lift between subpaths, where its point does, or a corner `keepCorners` kept,
 *  where its heading does. */
export interface PathBreak {
  /** Arc length at the break. A closed path's seam reads as its length. */
  s: number;
  /** The station as the path arrives, and as it leaves. */
  before: PathStation;
  after: PathStation;
  /** A pen lift, rather than a corner. */
  lift: boolean;
}

/** A measured path: its length, and the station at any distance along it. */
export interface PathMeasure {
  /** Total arc length, every subpath counted in order. */
  readonly length: number;
  /** Arc length at each vertex of the flattened path, its anchors among them, ascending. */
  readonly vertices: readonly number[];
  /** Where the path jumps, ascending. */
  readonly breaks: readonly PathBreak[];
  /** True when the path is a single closed contour, so a distance past the
   *  end can wrap round to the start. */
  readonly closed: boolean;
  /**
   * The station `s` along the path, `s` clamped to `0..length`.
   *
   * The point is exact. The tangent is the heading of the flattened segment under `s`. With
   * `smooth`, it is instead blended across each segment from the heading at
   * one vertex to the next, so geometry bent along it turns without facets.
   */
  at(s: number, smooth?: boolean): PathStation;
  /**
   * The inverse of `at`: the station nearest `p`. On a tie the earliest
   * segment wins. The tangent is the heading of the segment holding it.
   */
  nearest(p: Point): PathNearestStation;
}

interface Segment {
  ax: number; ay: number; bx: number; by: number;
  /** Chord length. */
  len: number;
  /** Exact arc length at the chord's start, and the arc it stands for. */
  start: number;
  arc: number;
  /** The table run and segment the chord lies on. */
  run: number;
  seg: number;
  /** That table segment's curve, once a query has read it; null when it is straight. */
  curve: SegmentArc | null | undefined;
  /** Unit heading. */
  tx: number; ty: number;
  /** Headings at either end, averaged with the neighbor's, for `smooth`. */
  t0x: number; t0y: number; t1x: number; t1y: number;
}

/**
 * Measure `path` by arc length, in the path's own space. Subpaths are measured in order and treated as
 * one run, the way a browser measures a whole `<path>`. Returns `null` for a
 * path with no points; a path of zero length answers at its single point,
 * heading along +X.
 */
export function measurePath(path: Path, opts: MeasurePathOptions = {}): PathMeasure | null {
  const table = pathLengthTable(path);
  let chords = chordsOf(path, table, opts.flattenTolerance, opts.keepCorners === true);
  if (chords === null) return null;
  // A tolerance too coarse for any chord to survive must not make a path of positive length measure as a point.
  if (chords.segments.length === 0 && table.total > 0) {
    chords = chordsOf(path, table, table.total / 64, opts.keepCorners === true) ?? chords;
  }
  const { segments, corners, origin, closed } = chords;
  const ox = table.origin?.x ?? 0;
  const oy = table.origin?.y ?? 0;
  if (segments.length === 0) {
    return {
      length: 0,
      closed,
      vertices: [0],
      breaks: [],
      at: () => ({ point: { ...origin }, tangent: { x: 1, y: 0 } }),
      nearest: (p) => ({
        s: 0,
        distance: Math.hypot(p.x - origin.x, p.y - origin.y),
        point: { ...origin },
        tangent: { x: 1, y: 0 },
      }),
    };
  }

  const total = table.total;
  const scratch: [number, number, number] = [0, 0, 0];
  const pointAt = (seg: Segment, s: number): Point => {
    if (seg.curve === undefined) seg.curve = segmentArc(table, seg.run, seg.seg);
    const point = pointOnSegmentOnly(table, seg.run, seg.seg, s, seg.curve, scratch);
    return { x: point[0] + ox, y: point[1] + oy };
  };
  const tablePoint = (s: number): Point => {
    const [x, y] = pointAtLength(table, s).point;
    return { x: x + ox, y: y + oy };
  };
  const breaks = breaksOf(segments, corners, closed ? total : null, pointAt);
  const lifts = new Set(breaks.filter((entry) => entry.lift).map(({ s }) => s));
  return {
    length: total,
    closed,
    vertices: vertexStations(segments, total),
    breaks,
    at(s, smooth = false) {
      const target = Number.isNaN(s) ? 0 : Math.min(Math.max(s, 0), total);
      const seg = segments[segmentAt(segments, target)]!;
      // A loop too small for the flattening to keep has no chord of its own; the table still measures it.
      const chorded = target >= seg.start && target <= seg.start + seg.arc;
      const point = chorded ? pointAt(seg, target) : tablePoint(target);
      if (!smooth) return { point, tangent: { x: seg.tx, y: seg.ty } };
      const u = seg.arc > 0 ? Math.min(Math.max((target - seg.start) / seg.arc, 0), 1) : 0;
      const x = lerp(seg.t0x, seg.t1x, u);
      const y = lerp(seg.t0y, seg.t1y, u);
      const l = Math.hypot(x, y);
      return { point, tangent: l === 0 ? { x: seg.tx, y: seg.ty } : { x: x / l, y: y / l } };
    },
    nearest(q) {
      const p = { x: q.x - ox, y: q.y - oy };
      let bestIndex = 0;
      let bestU = 0;
      let bestDist = Infinity;
      segments.forEach((seg, i) => {
        const u = Math.min(Math.max(((p.x - seg.ax) * seg.tx + (p.y - seg.ay) * seg.ty) / seg.len, 0), 1);
        const d = Math.hypot(p.x - lerp(seg.ax, seg.bx, u), p.y - lerp(seg.ay, seg.by, u));
        if (d < bestDist) {
          bestIndex = i;
          bestU = u;
          bestDist = d;
        }
      });
      const chord = segments[bestIndex]!;
      let holder = chord;
      let s = chord.start + chord.arc * bestU;
      let point = pointAt(chord, s);
      let distance = Math.hypot(q.x - point.x, q.y - point.y);
      // The chord's fraction is not the curve's: refine on the exact curve over its arc and its neighbors'.
      for (let k = bestIndex - 1; k <= bestIndex + 1; k++) {
        const seg = segments[k];
        if (!seg || seg.run !== chord.run) continue;
        if (seg.curve === undefined) seg.curve = segmentArc(table, seg.run, seg.seg);
        // A straight chord is its own curve, and the projection onto it already exact.
        if (seg.curve === null) continue;
        const hit = nearestOnArc(seg, q, pointAt);
        if (hit.distance < distance) {
          ({ s, point, distance } = hit);
          holder = seg;
        }
      }
      const station = { s, distance, point, tangent: { x: holder.tx, y: holder.ty } };
      return lifts.has(s) ? { ...station, side: s === holder.start ? 'after' : 'before' } : station;
    },
  };
}

/** A path's chords flattened at `tolerance`, with the corners `keepCorners` keeps, its first point, and whether it is
 *  one closed contour; null for a path with no points. */
function chordsOf(
  path: Path, table: LengthTable, tolerance: number | undefined, keepCorners: boolean,
): { segments: Segment[]; corners: [Segment, Segment][]; origin: Point; closed: boolean } | null {
  const polylines = extractPolylines(path, tolerance === undefined ? {} : { flattenTolerance: tolerance });
  const ox = table.origin?.x ?? 0;
  const oy = table.origin?.y ?? 0;
  const cornerTolerance = keepCorners ? (tolerance ?? 0.5) : null;
  const segments: Segment[] = [];
  // Per corner kept, the segments that meet there.
  const corners: [Segment, Segment][] = [];
  const cornerAt = (a: Segment, b: Segment) => corners.push([a, b]);
  let origin: Point | undefined;
  let contours = 0;
  let lastClosed = false;
  polylines.forEach((pl, r) => {
    if (pl.points.length === 0) return;
    contours++;
    lastClosed = pl.closed;
    origin ??= { x: pl.points[0]! + ox, y: pl.points[1]! + oy };
    const startIndex = segments.length;
    pushChords(pl, r, table, segments);
    smoothVertexHeadings(segments, startIndex, pl.closed, cornerTolerance, cornerAt);
  });
  return origin === undefined ? null : { segments, corners, origin, closed: contours === 1 && lastClosed };
}

const GOLDEN = (Math.sqrt(5) - 1) / 2;

/** The station on `seg`'s arc nearest `q`, by golden-section search on arc length. */
function nearestOnArc(
  seg: Segment, q: Point, pointAt: (seg: Segment, s: number) => Point,
): { s: number; point: Point; distance: number } {
  const dist = (s: number) => {
    const pt = pointAt(seg, s);
    return Math.hypot(q.x - pt.x, q.y - pt.y);
  };
  let a = seg.start;
  let b = seg.start + seg.arc;
  let c = lerp(b, a, GOLDEN);
  let d = lerp(a, b, GOLDEN);
  let fc = dist(c);
  let fd = dist(d);
  for (let i = 0; i < 40; i++) {
    if (fc <= fd) {
      b = d; d = c; fd = fc;
      c = lerp(b, a, GOLDEN); fc = dist(c);
    } else {
      a = c; c = d; fc = fd;
      d = lerp(a, b, GOLDEN); fd = dist(d);
    }
  }
  const s = (a + b) / 2;
  const point = pointAt(seg, s);
  return { s, point, distance: Math.hypot(q.x - point.x, q.y - point.y) };
}

/**
 * Append `pl`'s chords, each placed on run `r` of `table`: a flattened point
 * between two anchors sits the share of the exact arc between them that it
 * sits of the flattened one.
 */
function pushChords(pl: Polyline, r: number, table: LengthTable, segments: Segment[]): void {
  const c = tableInternals(table).cum[r]!;
  const { points, anchorA: A, anchorB: B, anchorT: T } = pl;
  const count = points.length / 2;
  // Per point, the table segment it starts and its exact length.
  const segOf = new Int32Array(count);
  const lenOf = new Float64Array(count);
  let k = -1;
  for (let i = 0; i < count; i++) {
    const aligned = !A || !B || A[i] === B[i];
    if (aligned) k++;
    const at = Math.max(k, 0);
    segOf[i] = Math.min(at, c.length - 2);
    lenOf[i] = aligned || !T ? c[at]! : lerp(c[at]!, c[at + 1]!, T[i]!);
  }
  const last = pl.closed ? count : count - 1;
  for (let i = 0; i < last; i++) {
    const j = (i + 1) % count;
    const ax = points[i * 2]!;
    const ay = points[i * 2 + 1]!;
    const bx = points[j * 2]!;
    const by = points[j * 2 + 1]!;
    const len = Math.hypot(bx - ax, by - ay);
    if (len === 0) continue;
    const tx = (bx - ax) / len;
    const ty = (by - ay) / len;
    const start = lenOf[i]!;
    const arc = (j === 0 ? c[Math.min(k + 1, c.length - 1)]! : lenOf[j]!) - start;
    segments.push({
      ax, ay, bx, by, len, start, arc, run: r, seg: segOf[i]!, curve: undefined, tx, ty, t0x: tx, t0y: ty, t1x: tx, t1y: ty,
    });
  }
}

/** Give each interior vertex of one contour the mean heading of the two
 *  segments meeting there; a closed contour's seam is interior too. Given a
 *  `cornerTolerance`, a vertex turning further than a flattened curve could is left a corner. */
function smoothVertexHeadings(
  segments: Segment[], from: number, closed: boolean, cornerTolerance: number | null, corner: (a: Segment, b: Segment) => void,
): void {
  const n = segments.length - from;
  if (n < 2) return;
  const pairs = closed ? n : n - 1;
  for (let k = 0; k < pairs; k++) {
    const a = segments[from + k]!;
    const b = segments[from + ((k + 1) % n)]!;
    if (cornerTolerance !== null && isCorner(a, b, cornerTolerance)) {
      corner(a, b);
      continue;
    }
    let x = a.tx + b.tx;
    let y = a.ty + b.ty;
    const l = Math.hypot(x, y);
    // Two segments doubling back on each other have no mean heading.
    if (l < 1e-9) continue;
    x /= l;
    y /= l;
    a.t1x = x; a.t1y = y;
    b.t0x = x; b.t0y = y;
  }
}

/** Whether `a` turns into `b` by more than twice what a curve flattened to `tolerance` turns between chords that long:
 *  a chord of length L whose sagitta is the tolerance turns from the next by about 8·tolerance/L. */
function isCorner(a: Segment, b: Segment, tolerance: number): boolean {
  const turn = Math.acos(Math.min(1, Math.max(-1, a.tx * b.tx + a.ty * b.ty)));
  return turn > (16 * tolerance) / Math.min(a.len, b.len);
}

/** Index of the segment covering arc length `s`: binary search on `start`. At a pen lift, where one run ends and the
 *  next starts at the same length, the run that ends, as the length table reads it. */
function segmentAt(segments: readonly Segment[], s: number): number {
  let lo = 0;
  let hi = segments.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (segments[mid]!.start <= s) lo = mid;
    else hi = mid - 1;
  }
  const prev = segments[lo - 1];
  return prev && prev.run !== segments[lo]!.run && segments[lo]!.start === s ? lo - 1 : lo;
}

/** Each chord's start and the last one's end, ascending, without repeats. */
function vertexStations(segments: readonly Segment[], total: number): number[] {
  const out: number[] = [];
  for (const seg of segments) if (out[out.length - 1] !== seg.start) out.push(seg.start);
  const last = segments[segments.length - 1]!;
  const end = last.start + last.arc;
  // A loop past the last chord ends the path beyond it; otherwise the two are one station but for rounding.
  if (total - end > 1e-9 * total) out.push(end);
  if (out[out.length - 1] !== total) out.push(total);
  return out;
}

/** The pen lifts between runs and the `corners` kept, ascending. A corner at the seam of a path that wraps reads as
 *  `wrap`, its length; at the seam of a closed subpath among others, travel meets a pen lift either side instead. */
function breaksOf(
  segments: readonly Segment[], corners: readonly [Segment, Segment][], wrap: number | null, pointAt: (seg: Segment, s: number) => Point,
): PathBreak[] {
  const out: PathBreak[] = [];
  for (let k = 1; k < segments.length; k++) {
    const a = segments[k - 1]!, b = segments[k]!;
    if (a.run === b.run) continue;
    const s = b.start;
    out.push({
      s, lift: true,
      before: { point: pointAt(a, a.start + a.arc), tangent: { x: a.t1x, y: a.t1y } },
      after: { point: pointAt(b, s), tangent: { x: b.t0x, y: b.t0y } },
    });
  }
  for (const [a, b] of corners) {
    const seam = b.start < a.start;
    if (seam && wrap === null) continue;
    const s = seam && wrap !== null ? wrap : b.start;
    const point = pointAt(b, b.start);
    out.push({ s, lift: false, before: { point, tangent: { x: a.t1x, y: a.t1y } }, after: { point, tangent: { x: b.t0x, y: b.t0y } } });
  }
  return out.sort((p, q) => p.s - q.s);
}
