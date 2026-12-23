import { DEG_TO_RAD } from '../angle';
import { clamp, lerp } from '../scalar';
import { arcShape, type ArcTrackShape } from './arc';
import { ellipseShape, type EllipseTrackShape } from './ellipse';
import { lineShape, type TrackShape } from './shape';

/** The direction of `p` seen from `c`, in degrees clockwise from 12 o'clock on a y-down plane. */
const seen = (c: { x: number; y: number }, p: { x: number; y: number }): number => Math.atan2(p.x - c.x, c.y - p.y) / DEG_TO_RAD;

/**
 * The stretch `from..to` of a shape (fractions of it, `from` below `to`) as a shape of its own, running the same way.
 * An arc stays an arc and an ellipse an ellipse, so `trackShapeD` still draws it as one; any other shape is read through.
 */
export function trackSlice(shape: TrackShape, from: number, to: number): TrackShape {
  const lo = clamp(Math.min(from, to), 0, 1);
  const hi = clamp(Math.max(from, to), 0, 1);
  if (lo === 0 && hi === 1) return shape;
  if (shape.kind === 'line' && hi > lo) return lineShape(shape.at(lo).point, shape.at(hi).point);
  const span = hi - lo;
  const curved = hi > lo ? curvedSlice(shape, lo, hi) : null;
  // A stretch too short for its end directions to part rebuilds as the whole curve; it is read through instead.
  if (curved && Math.abs(curved.length - shape.length * span) < shape.length / 2) return curved;
  return {
    kind: shape.kind,
    length: shape.length * span,
    closed: false,
    at: (f, options) => shape.at(lo + (options?.open ? f : clamp(f, 0, 1)) * span, options),
    nearest(p, options) {
      const f = nearestInStretch(shape, lo, hi, p);
      const distance = distanceAt(shape, f, p);
      if (span === 0) return { f: 0, distance };
      if (!options?.open) return { f: (f - lo) / span, distance };
      const open = shape.nearest(p, { open: true, about: lo + (options.about ?? 0.5) * span });
      return { f: (open.f - lo) / span, distance };
    },
  };
}

/** The direction from an ellipse's center, radii `rx` by `ry`, to the point whose normal is `n`, as `seen` reads it. Read
 *  off the normal rather than the point, it keeps its precision however far the center sits from the origin. */
const seenAlong = (n: { x: number; y: number }, rx: number, ry: number): number => seen({ x: 0, y: 0 }, { x: rx * rx * n.x, y: ry * ry * n.y });

/** The stretch `lo..hi` of an arc or an ellipse as one, else null. */
function curvedSlice(shape: TrackShape, lo: number, hi: number): TrackShape | null {
  const ends = (rx: number, ry: number) => ({ start: seenAlong(shape.at(lo).normal, rx, ry), end: seenAlong(shape.at(hi).normal, rx, ry) });
  if (shape.kind === 'arc' && 'arc' in shape) {
    const { center, radius, direction } = (shape as ArcTrackShape).arc;
    return arcShape({ center, radius, direction, ...ends(1, 1) });
  }
  if (shape.kind === 'ellipse' && 'ellipse' in shape) {
    const { center, radiusX, radiusY, direction } = (shape as EllipseTrackShape).ellipse;
    return ellipseShape({ center, radiusX, radiusY, direction, ...ends(radiusX, radiusY) });
  }
  return null;
}

const distanceAt = (shape: TrackShape, f: number, p: { x: number; y: number }): number => {
  const q = shape.at(f).point;
  return Math.hypot(p.x - q.x, p.y - q.y);
};

/** Samples a stretch is searched at before the best of them is refined. */
const SLICE_SAMPLES = 64;

/** The fraction of `shape` in `lo..hi` nearest `p`: the whole shape's nearest where that falls in the stretch, else the
 *  stretch's own, searched for. */
export function nearestInStretch(shape: TrackShape, lo: number, hi: number, p: { x: number; y: number }): number {
  const { f } = shape.nearest(p);
  if (f >= lo && f <= hi) return f;
  // The whole shape's nearest point is off the stretch, which says nothing of where the stretch's own is.
  return hi === lo ? lo : nearestWithin(shape, lo, hi, p);
}

/** The fraction of `shape` in `lo..hi` nearest `p`: the best of evenly spaced samples, narrowed by golden section
 *  between its neighbors. */
function nearestWithin(shape: TrackShape, lo: number, hi: number, p: { x: number; y: number }): number {
  const step = (hi - lo) / SLICE_SAMPLES;
  let best = lo;
  let bestD = distanceAt(shape, lo, p);
  for (let i = 1; i <= SLICE_SAMPLES; i++) {
    const f = i === SLICE_SAMPLES ? hi : lo + i * step;
    const d = distanceAt(shape, f, p);
    if (d < bestD) [best, bestD] = [f, d];
  }
  let a = Math.max(lo, best - step);
  let b = Math.min(hi, best + step);
  const g = (Math.sqrt(5) - 1) / 2;
  for (let i = 0; i < 40; i++) {
    const c = b - g * (b - a);
    const e = lerp(a, b, g);
    if (distanceAt(shape, c, p) < distanceAt(shape, e, p)) b = e; else a = c;
  }
  const mid = (a + b) / 2;
  return distanceAt(shape, mid, p) < bestD ? mid : best;
}
