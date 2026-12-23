/** The exact search `measurePath`'s `nearest` runs over its chords. */
import type { Point } from './cubicMath';
import { lerp } from '../scalar';
import type { Segment } from './pathMeasureChords';

const GOLDEN = (Math.sqrt(5) - 1) / 2;

/** The station on `seg`'s arc nearest `q`, by golden-section search on arc length. */
export function nearestOnArc(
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

