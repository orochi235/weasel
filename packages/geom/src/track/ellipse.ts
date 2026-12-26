import type { Point } from '../paths/cubicMath';
import { DEG_TO_RAD, wrapPositive } from '../angle';
import { clamp } from '../scalar';
import type { TrackAtOptions, TrackContinuation, TrackNearest, TrackShape, TrackStation } from './shape';
import { withBend } from './bend';

/** An axis-aligned elliptical arc track. `start` and `end` are directions seen from the center, in degrees clockwise
 *  from 12 o'clock on a y-down plane, as an arc's are; equal `start` and `end` is the whole ellipse. */
export interface EllipseTrackSpec {
  center: Point;
  /** Half the width. */
  radiusX: number;
  /** Half the height. */
  radiusY: number;
  start: number;
  end: number;
  /** Which way the track runs from `start` to `end`. Default `'cw'`. */
  direction?: 'cw' | 'ccw';
}

/** A track shape that remembers the ellipse it was built from, so path data can be drawn as elliptical arcs. */
export type EllipseTrackShape = TrackShape & { readonly ellipse: EllipseTrackSpec };

/** Pieces the sweep is cut into for the length table, and Simpson panels in each. */
const PIECES = 128;
const PANELS = 4;
/** Samples round the whole ellipse an open `nearest` starts its search from. */
const RING = 256;

/** The ellipse in sweep offsets: degrees of its own parameter from the track's start, in the track's direction. */
interface Param {
  center: Point;
  a: number;
  b: number;
  /** The start's parameter, clockwise from 12 o'clock: the point at `t` is (a sin t, -b cos t) from the center. */
  t0: number;
  sign: 1 | -1;
}

const pointAt = ({ center, a, b, t0, sign }: Param, u: number): Point => {
  const t = (t0 + sign * u) * DEG_TO_RAD;
  return { x: center.x + a * Math.sin(t), y: center.y - b * Math.cos(t) };
};

/** Length along the ellipse per degree of offset at `u`. */
const speed = ({ a, b, t0, sign }: Param, u: number): number => {
  const t = (t0 + sign * u) * DEG_TO_RAD;
  return Math.hypot(a * Math.cos(t), b * Math.sin(t)) * DEG_TO_RAD;
};

/** The length table over `sweep` degrees: the length to any offset, and the offset at any fraction of the length. */
function lengthTable(e: Param, sweep: number) {
  const simpson = (u0: number, u1: number) => {
    const h = (u1 - u0) / PANELS;
    let sum = speed(e, u0) + speed(e, u1);
    for (let i = 1; i < PANELS; i++) sum += speed(e, u0 + i * h) * (i % 2 ? 4 : 2);
    return (sum * h) / 3;
  };
  const build = (start: number, end: number, pieces: number) => {
    const step = (end - start) / pieces;
    const table = [0];
    for (let i = 0; i < pieces; i++) {
      table.push(table[i]! + simpson(start + i * step, start + (i + 1) * step));
    }
    const length = table[pieces]!;
    const lengthTo = (u: number): number => {
      const i = Math.min(pieces - 1, Math.max(0, Math.floor((u - start) / step)));
      return table[i]! + simpson(start + i * step, u);
    };
    const offsetAt = (target: number): number => {
      let lo = 0;
      let hi = pieces;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (table[mid]! <= target) lo = mid;
        else hi = mid;
      }
      const piece = table[lo + 1]! - table[lo]!;
      let u = start + (lo + (piece === 0 ? 0 : (target - table[lo]!) / piece)) * step;
      for (let i = 0; i < 3; i++) {
        const v = speed(e, u);
        if (!(v > 0)) break;
        u = clamp(u - (lengthTo(u) - target) / v, start, end);
      }
      return u;
    };
    return { length, lengthTo, offsetAt };
  };
  const arc = build(0, sweep, PIECES);
  const { length } = arc;
  let remainder: ReturnType<typeof build> | undefined;
  const restOfTurn = () => sweep < 360
    ? (remainder ??= build(sweep, 360, Math.ceil((360 - sweep) * PIECES / 360)))
    : undefined;
  const lengthTo = (u: number): number => {
    if (u >= 0 && u <= sweep) return arc.lengthTo(u);
    const rest = restOfTurn();
    const perimeter = length + (rest?.length ?? 0);
    const laps = Math.floor(u / 360);
    const offset = u - laps * 360;
    const partial = offset <= sweep || !rest ? arc.lengthTo(offset) : length + rest.lengthTo(offset);
    return laps * perimeter + partial;
  };
  const offsetAt = (f: number): number => {
    if (length === 0) return f * sweep;
    const target = f * length;
    if (f >= 0 && f <= 1) return arc.offsetAt(target);
    const rest = restOfTurn();
    const perimeter = length + (rest?.length ?? 0);
    const laps = Math.floor(target / perimeter);
    const partial = target - laps * perimeter;
    const offset = partial <= length || !rest ? arc.offsetAt(partial) : rest.offsetAt(partial - length);
    return laps * 360 + offset;
  };
  return { length, lengthTo, offsetAt };
}

const dist2 = (e: Param, p: Point, u: number) => {
  const q = pointAt(e, u);
  return (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
};

/**
 * The offset nearest `p` among `n` samples from `lo` to `hi`, refined by Newton's method within a sample of it. A tie
 * goes to the later sample when `late`, else the earlier: an arc's tie between its ends goes to its end, and an open
 * one's, half a turn from `about`, to the side before it.
 */
function footBetween(e: Param, p: Point, lo: number, hi: number, n: number, late: boolean): number {
  let best = lo;
  let bestD = dist2(e, p, lo);
  const step = (hi - lo) / n;
  for (let i = 1; i <= n; i++) {
    const v = i === n ? hi : lo + i * step;
    const d = dist2(e, p, v);
    if (late ? d <= bestD * (1 + 1e-12) : d < bestD * (1 - 1e-12)) [best, bestD] = [v, d];
  }
  const { a, b, t0, sign } = e;
  const dx = p.x - e.center.x;
  const dy = p.y - e.center.y;
  let u = best;
  for (let i = 0; i < 12; i++) {
    // d/dt of half the squared distance, and its derivative, at t = t0 + sign u.
    const t = (t0 + sign * u) * DEG_TO_RAD;
    const s = Math.sin(t);
    const c = Math.cos(t);
    const g = (a * a - b * b) * s * c - dx * a * c - dy * b * s;
    const g1 = (a * a - b * b) * (c * c - s * s) + dx * a * s - dy * b * c;
    if (!(g1 > 0)) break;
    const next = clamp(u - (sign * g) / g1 / DEG_TO_RAD, Math.max(lo, best - step), Math.min(hi, best + step));
    if (Math.abs(next - u) < 1e-12) break;
    u = next;
  }
  return dist2(e, p, u) <= bestD ? u : best;
}

/**
 * An elliptical arc track, addressed by fraction of its length; its normal points away from the center, square to the
 * ellipse, whichever way it runs. With equal radii it is `arcShape`'s arc.
 */
export function ellipseShape(input: EllipseTrackSpec): EllipseTrackShape {
  const spec = { ...input, center: { ...input.center } };
  const { center, radiusX: a, radiusY: b } = spec;
  const sign = spec.direction === 'ccw' ? -1 : 1;
  const param = (seenDeg: number) => Math.atan2(b * Math.sin(seenDeg * DEG_TO_RAD), a * Math.cos(seenDeg * DEG_TO_RAD)) / DEG_TO_RAD;
  const e: Param = { center, a, b, t0: param(spec.start), sign };
  // Whole by the spec's own angles, as an arc's is: mapped to the parameter, `end: 360` comes back a rounding off 0.
  const raw = wrapPositive(spec.end - spec.start, 360) === 0 ? 0 : wrapPositive(sign * (param(spec.end) - e.t0), 360);
  const sweep = raw === 0 ? 360 : raw;
  const { length, lengthTo, offsetAt } = lengthTable(e, sweep);
  const at = (f: number, options?: TrackAtOptions): TrackStation => {
    const fraction = options?.open ? (raw === 0 && (f < 0 || f > 1) ? wrapPositive(f, 1) : f) : clamp(f, 0, 1);
    const u = offsetAt(fraction);
    const t = (e.t0 + sign * u) * DEG_TO_RAD;
    const s = Math.sin(t);
    const c = Math.cos(t);
    const k = Math.hypot(a * c, b * s);
    const tangent = k === 0 ? { x: sign * c, y: sign * s } : { x: (sign * a * c) / k, y: (sign * b * s) / k };
    const normal = k === 0 ? { x: s, y: -c } : { x: (b * s) / k, y: (-a * c) / k };
    return { point: pointAt(e, u), tangent, normal };
  };

  // Open, it carries on round the whole ellipse: a lap is its perimeter over its own length.
  const continuation: TrackContinuation | undefined = raw === 0 ? undefined
    : length > 0 ? { kind: 'periodic', period: lengthTo(360) / length } : { kind: 'hold' };
  const shape: TrackShape = {
    kind: 'ellipse',
    length,
    closed: raw === 0,
    ...(continuation ? { continuation } : {}),
    at,
    nearest(p, options): TrackNearest {
      const u = footBetween(e, p, 0, sweep, PIECES, true);
      const f = length === 0 ? 0 : clamp(lengthTo(u) / length, 0, 1);
      const dist = Math.sqrt(dist2(e, p, u));
      if (!options?.open || length === 0) return { f, distance: dist };
      // Searched only within half a turn either side of `about`, so the answer is already unwrapped about it.
      const mid = offsetAt(options.about ?? 0.5);
      return { f: lengthTo(footBetween(e, p, mid - 180, mid + 180, RING, false)) / length, distance: dist };
    },
  };
  Object.defineProperty(shape, 'ellipse', { value: spec, enumerable: false });
  // It bends away from its normal, by one over its radius of curvature (a²cos²t + b²sin²t)^(3/2) / ab.
  const bend = (f: number): number => {
    const t = (e.t0 + sign * offsetAt(raw === 0 && (f < 0 || f > 1) ? wrapPositive(f, 1) : f)) * DEG_TO_RAD;
    return -(a * b) / Math.hypot(a * Math.cos(t), b * Math.sin(t)) ** 3;
  };
  return withBend(shape as EllipseTrackShape, a > 0 && b > 0 ? bend : undefined);
}
