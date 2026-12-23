/** The exact search `measurePath`'s `nearest` runs over its chords. */
import type { SegmentArc } from '../along/lengthTable';
import type { Point } from './cubicMath';
import { lerp } from '../scalar';
import type { ArcEnds, Segment } from './pathMeasureChords';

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


/** The station nearest `q` and the chord holding it. */
export interface ChordHit { s: number; point: Point; distance: number; holder: Segment }

/**
 * The exact station on `segments` nearest `q`, on a tie the earliest segment's. A straight chord is its own curve, so
 * projecting onto it is exact; a curved chord's arc of length `arc` strays from the segment between its exact ends by
 * at most `sqrt(arc² - span²) / 2`, so only a chord that bound brings under the best distance so far is searched.
 */
export function nearestOnChords(
  segments: readonly Segment[], q: Point, origin: Point,
  curveOf: (seg: Segment) => SegmentArc | null, pointAt: (seg: Segment, s: number) => Point,
): ChordHit {
  const px = q.x - origin.x, py = q.y - origin.y;
  let best = -1, bestS = 0, bestDist = Infinity;
  const curved: { i: number; bound: number }[] = [];
  segments.forEach((seg, i) => {
    if (curveOf(seg) === null) {
      const u = Math.min(Math.max(((px - seg.ax) * seg.tx + (py - seg.ay) * seg.ty) / seg.len, 0), 1);
      const d = Math.hypot(px - lerp(seg.ax, seg.bx, u), py - lerp(seg.ay, seg.by, u));
      if (d < bestDist) { best = i; bestS = seg.start + seg.arc * u; bestDist = d; }
      return;
    }
    const ends = seg.ends ??= arcEnds(seg, pointAt);
    curved.push({ i, bound: distanceToSegment(q, ends.a, ends.b, ends.span) - ends.stray });
  });
  let point = best < 0 ? null : pointAt(segments[best]!, bestS);
  if (point) bestDist = Math.hypot(q.x - point.x, q.y - point.y);
  curved.sort((m, n) => m.bound - n.bound);
  for (const { i, bound } of curved) {
    if (bound > bestDist) break;
    const hit = nearestOnArc(segments[i]!, q, pointAt);
    if (hit.distance < bestDist || (hit.distance === bestDist && i < best)) {
      ({ s: bestS, point, distance: bestDist } = hit);
      best = i;
    }
  }
  return { s: bestS, point: point!, distance: bestDist, holder: segments[best]! };
}

function arcEnds(seg: Segment, pointAt: (seg: Segment, s: number) => Point): ArcEnds {
  const a = pointAt(seg, seg.start), b = pointAt(seg, seg.start + seg.arc);
  const span = Math.hypot(b.x - a.x, b.y - a.y);
  return { a, b, span, stray: Math.sqrt(Math.max(seg.arc * seg.arc - span * span, 0)) / 2 };
}

function distanceToSegment(q: Point, a: Point, b: Point, len: number): number {
  const u = len === 0 ? 0 : Math.min(Math.max(((q.x - a.x) * (b.x - a.x) + (q.y - a.y) * (b.y - a.y)) / (len * len), 0), 1);
  return Math.hypot(q.x - lerp(a.x, b.x, u), q.y - lerp(a.y, b.y, u));
}
