/** The chords `measurePath` flattens a path into, each placed on the exact arc it stands for. */
import { segmentArc, tableInternals, type LengthTable, type SegmentArc } from '../along/lengthTable';
import { pointOnSegment, pointOnSegmentOnly } from '../along/positions';
import { MIN_TURN } from './corners';
import type { Path } from '../path';
import { extractPolylines, type Polyline } from '../tessellate/polyline';
import type { Point } from './cubicMath';
import { lerp } from '../scalar';

/** A curved chord's arc ends, in the path's world space, and how far its arc can stray from the segment between them. */
export interface ArcEnds { a: Point; b: Point; span: number; stray: number }

export interface Segment {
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
  /** Its arc's exact ends, once `nearest` has read them. */
  ends?: ArcEnds;
  /** Unit heading. */
  tx: number; ty: number;
  /** Headings at either end, averaged with the neighbor's, for `smooth`. */
  t0x: number; t0y: number; t1x: number; t1y: number;
}

/** A path's chords flattened at `tolerance`, with the corners `keepCorners` keeps, its first point, and whether it is
 *  one closed contour; null for a path with no points. */
export function chordsOf(
  path: Path, table: LengthTable, tolerance: number | undefined, keepCorners: boolean,
): { segments: Segment[]; corners: [Segment, Segment][]; origin: Point; closed: boolean } | null {
  const polylines = extractPolylines(path, tolerance === undefined ? {} : { flattenTolerance: tolerance });
  const ox = table.origin?.x ?? 0;
  const oy = table.origin?.y ?? 0;
  const isCorner = keepCorners ? (a: Segment, b: Segment) => authoredCorner(table, a, b) : null;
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
    smoothVertexHeadings(segments, startIndex, pl.closed, isCorner, cornerAt);
  });
  return origin === undefined ? null : { segments, corners, origin, closed: contours === 1 && lastClosed };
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
  // Arc length the chords so far cover up to; a stretch they skip is chorded from the exact curve.
  let covered = c[0]!;
  for (let i = 0; i < last; i++) {
    const j = (i + 1) % count;
    const ax = points[i * 2]!;
    const ay = points[i * 2 + 1]!;
    const bx = points[j * 2]!;
    const by = points[j * 2 + 1]!;
    const len = Math.hypot(bx - ax, by - ay);
    if (len === 0) continue;
    const start = lenOf[i]!;
    if (start > covered) chordExactly(table, r, covered, start, segments);
    const arc = (j === 0 ? c[Math.min(k + 1, c.length - 1)]! : lenOf[j]!) - start;
    segments.push(chord(ax, ay, bx, by, len, start, arc, r, segOf[i]!));
    covered = Math.max(covered, start + arc);
  }
  if (c[c.length - 1]! > covered) chordExactly(table, r, covered, c[c.length - 1]!, segments);
}

function chord(ax: number, ay: number, bx: number, by: number, len: number, start: number, arc: number, run: number, seg: number): Segment {
  const tx = (bx - ax) / len;
  const ty = (by - ay) / len;
  return { ax, ay, bx, by, len, start, arc, run, seg, curve: undefined, tx, ty, t0x: tx, t0y: ty, t1x: tx, t1y: ty };
}

/** Each table segment's share of run `r` between arc lengths `from` and `to`, as chords between exact points a 64th
 *  of that segment's arc apart: a stretch whose flattened chords had no length, though its arc has. */
function chordExactly(table: LengthTable, r: number, from: number, to: number, segments: Segment[]): void {
  const c = tableInternals(table).cum[r]!;
  for (let g = 0; g < c.length - 1; g++) {
    const lo = Math.max(from, c[g]!), hi = Math.min(to, c[g + 1]!);
    if (!(hi > lo)) continue;
    const curve = segmentArc(table, r, g);
    const pieces = Math.ceil((64 * (hi - lo)) / (c[g + 1]! - c[g]!));
    let [ax, ay] = pointOnSegmentOnly(table, r, g, lo, curve);
    let start = lo;
    for (let n = 1; n <= pieces; n++) {
      const end = n === pieces ? hi : lerp(lo, hi, n / pieces);
      const [bx, by] = pointOnSegmentOnly(table, r, g, end, curve);
      const len = Math.hypot(bx - ax, by - ay);
      if (len > 0) {
        segments.push(chord(ax, ay, bx, by, len, start, end - start, r, g));
        start = end;
      }
      ax = bx; ay = by;
    }
  }
}

/** Give each interior vertex of one contour the mean heading of the two
 *  segments meeting there; a closed contour's seam is interior too. A vertex `isCorner` names is left a corner. */
function smoothVertexHeadings(
  segments: Segment[], from: number, closed: boolean, isCorner: ((a: Segment, b: Segment) => boolean) | null,
  corner: (a: Segment, b: Segment) => void,
): void {
  const n = segments.length - from;
  if (n < 2) return;
  const pairs = closed ? n : n - 1;
  for (let k = 0; k < pairs; k++) {
    const a = segments[from + k]!;
    const b = segments[from + ((k + 1) % n)]!;
    if (isCorner?.(a, b)) {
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

/** Whether chords `a` and `b` meet at an authored vertex where the path turns: one table segment ends there and the
 *  next leaves in a heading more than `MIN_TURN` apart. A vertex flattening made inside a curve is never one. */
function authoredCorner(table: LengthTable, a: Segment, b: Segment): boolean {
  if (a.run === b.run && a.seg === b.seg && b.start > a.start) return false;
  const [ax, ay] = pointOnSegment(table, a.run, a.seg, tableInternals(table).cum[a.run]![a.seg + 1]!).tangent;
  const [bx, by] = pointOnSegment(table, b.run, b.seg, tableInternals(table).cum[b.run]![b.seg]!).tangent;
  const turn = Math.atan2(Math.abs(ax * by - ay * bx), ax * bx + ay * by);
  return turn > MIN_TURN;
}

