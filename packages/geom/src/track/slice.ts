import { DEG_TO_RAD } from '../angle';
import { clamp, lerp } from '../scalar';
import { arcShape, type ArcTrackShape } from './arc';
import { ellipseShape, type EllipseTrackShape } from './ellipse';
import { bendOf, withBend } from './bend';
import { mapContinuation } from './continuation';
import { lineShape, type TrackLiftSide, type TrackNearest, type TrackShape } from './shape';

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
  if (shape.kind === 'line' && hi > lo) {
    const start = shape.at(lo).point;
    const end = shape.at(hi).point;
    if (start.x !== end.x || start.y !== end.y) return lineShape(start, end);
  }
  const span = hi - lo;
  const curved = hi > lo ? curvedSlice(shape, lo, hi) : null;
  // A stretch too short for its end directions to part rebuilds as the whole curve; it is read through instead.
  if (curved && Math.abs(curved.length - shape.length * span) < shape.length / 2) return curved;
  const inside = <T extends { f: number }>(list: readonly T[] | undefined) =>
    list?.filter(({ f }) => lo < f && f < hi).map((entry) => ({ ...entry, f: (entry.f - lo) / span }));
  const lifts = inside(shape.lifts);
  const corners = inside(shape.corners);
  const bend = bendOf(shape);
  // It goes on past its ends as the shape it reads does, through the rest of that shape first.
  const continuation = mapContinuation(shape, { fraction: (f) => (f - lo) / span, scale: 1 / span, station: (s) => s, swap: false });
  return withBend<TrackShape>({
    kind: shape.kind,
    length: shape.length * span,
    closed: false,
    continuation,
    ...(lifts?.length ? { lifts } : {}),
    ...(corners?.length ? { corners } : {}),
    at(f, options) {
      const g = options?.open ? f : clamp(f, 0, 1);
      const lift = lifts?.find((entry) => entry.f === g);
      if (lift) return options?.side === 'after' ? lift.after : lift.before;
      // An open read naming its side is honored at the ends too, so it reads back what an open `nearest` answered there.
      const named = options?.open === true && options.side !== undefined;
      const side = named ? options.side : g === 0 && span > 0 ? 'after' : g === 1 ? 'before' : options?.side;
      return shape.at(lerp(lo, hi, g), { ...options, side });
    },
    nearest(p, options) {
      const bounded = nearestInStretch(shape, lo, hi, p);
      if (span === 0) return { f: 0, distance: bounded.distance };
      const foot = options?.open ? shape.nearest(p, { open: true, about: lo + (options.about ?? 0.5) * span }) : bounded;
      return { ...foot, f: (foot.f - lo) / span, distance: bounded.distance };
    },
  }, bend && ((g) => bend(lerp(lo, hi, g))));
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

const distanceAt = (shape: TrackShape, f: number, p: { x: number; y: number }, side?: TrackLiftSide): number => {
  const q = shape.at(f, { side }).point;
  return Math.hypot(p.x - q.x, p.y - q.y);
};

const SLICE_SAMPLES = 64;

/** The nearest foot in a bounded stretch, with its interior side at either end. */
export function nearestInStretch(shape: TrackShape, lo: number, hi: number, p: { x: number; y: number }): TrackNearest {
  if (lo === hi) return { f: lo, distance: distanceAt(shape, lo, p) };
  const foot = shape.nearest(p);
  if ((lo < foot.f && foot.f < hi) ||
    (foot.f === lo && foot.side !== 'before') ||
    (foot.f === hi && foot.side !== 'after')) return foot;
  return nearestWithin(shape, lo, hi, p);
}

/** Search each continuous span separately so pen lifts cannot hide a short subpath. */
export function nearestWithin(shape: TrackShape, lo: number, hi: number, p: { x: number; y: number }): TrackNearest {
  if (lo === hi) return { f: lo, distance: distanceAt(shape, lo, p) };
  const stops = [lo, ...(shape.lifts ?? []).filter(({ f }) => lo < f && f < hi).map(({ f }) => f), hi];
  const corners = (shape.corners ?? []).map(({ f }) => f).filter((f) => lo < f && f < hi);
  let best = { f: lo, distance: Infinity } as TrackNearest;
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1]!;
    const b = stops[i]!;
    const foot = nearestContinuous(shape, a, b, corners.filter((f) => a < f && f < b), p);
    if (foot.distance < best.distance) best = foot;
  }
  return best;
}

const GOLDEN = (Math.sqrt(5) - 1) / 2;

/**
 * The nearest foot on the continuous span `lo..hi`: an even grid with each of `corners` a sample of its own, so the
 * search never steps over one, then a golden-section search on either side of the best sample. A corner costs one
 * sample, however many there are.
 */
function nearestContinuous(shape: TrackShape, lo: number, hi: number, corners: readonly number[], p: { x: number; y: number }): TrackNearest {
  const distance = (f: number) => distanceAt(shape, f, p, f === lo ? 'after' : 'before');
  const grid = Array.from({ length: SLICE_SAMPLES + 1 }, (_, i) => lerp(lo, hi, i / SLICE_SAMPLES));
  const samples = corners.length ? [...new Set([...grid, ...corners])].sort((a, b) => a - b) : grid;
  let at = 0;
  let bestD = distance(lo);
  for (let i = 1; i < samples.length; i++) {
    const d = distance(samples[i]!);
    if (d < bestD) [at, bestD] = [i, d];
  }
  const best = samples[at]!;
  let foot = { f: best, d: bestD };
  for (const [a0, b0] of [[samples[at - 1], best], [best, samples[at + 1]]] as const) {
    if (a0 === undefined || b0 === undefined) continue;
    // Golden-section search, one new distance a step: each step keeps one of the two inner points.
    let a = a0;
    let b = b0;
    let c = lerp(b, a, GOLDEN);
    let e = lerp(a, b, GOLDEN);
    let dc = distance(c);
    let de = distance(e);
    for (let i = 0; i < 40; i++) {
      if (dc < de) {
        [b, e, de] = [e, c, dc];
        c = lerp(b, a, GOLDEN);
        dc = distance(c);
      } else {
        [a, c, dc] = [c, e, de];
        e = lerp(a, b, GOLDEN);
        de = distance(e);
      }
    }
    const mid = (a + b) / 2;
    const d = distance(mid);
    if (d < foot.d) foot = { f: mid, d };
  }
  if (foot.f !== best) return { f: foot.f, distance: foot.d };
  const side = shape.lifts?.some(({ f }) => f === best) ? (best === lo ? 'after' : 'before') : undefined;
  return side ? { f: best, distance: bestD, side } : { f: best, distance: bestD };
}
