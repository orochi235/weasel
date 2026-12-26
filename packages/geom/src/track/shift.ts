import type { Point } from '../paths/cubicMath';
import { clamp, lerp } from '../scalar';
import { copyStation, frozenBreaks, type TrackAtOptions, type TrackCorner, type TrackLift, type TrackNearestOptions, type TrackShape, type TrackStation } from './shape';

import { nearestWithin } from './slice';
import { bendOf, peakBend, reachesCenter, withBend } from './bend';
import { lazyExtension, openNearest } from './shiftOpen';

const SAMPLES = 256;

const dot = (a: Point, b: Point): number => a.x * b.x + a.y * b.y;

/** A break the walk restarts at: it compares up to `before` and carries on from `after`. */
interface WalkBreak {
  readonly before: TrackStation;
  readonly after: TrackStation;
}

/**
 * Visits each step between consecutive `fractions` of `shape`, ascending, the stations either side of each: at a
 * fraction in `breaks` a step ends at its `before` and the next starts from its `after`, so no step crosses one.
 */
function walk(
  shape: TrackShape,
  fractions: readonly number[],
  breaks: ReadonlyMap<number, WalkBreak>,
  visit: (prev: TrackStation, next: TrackStation, f: number) => boolean | void,
): boolean {
  const first = breaks.get(fractions[0]!);
  let prev = first?.after ?? shape.at(fractions[0]!);
  for (const f of fractions.slice(1)) {
    const at = breaks.get(f);
    const next = at?.before ?? shape.at(f);
    if (visit(prev, next, f) === false) return false;
    prev = at?.after ?? next;
  }
  return true;
}

/** `n + 1` even fractions over `lo..hi`, with each of `extra` inside it, ascending and without repeats. */
function samplesWith(lo: number, hi: number, n: number, extra: Iterable<number>): number[] {
  const even = Array.from({ length: n + 1 }, (_, i) => lerp(lo, hi, i / n));
  return [...new Set([...even, ...[...extra].filter((f) => lo <= f && f <= hi)])].sort((a, b) => a - b);
}

/** Which way `shape` bends, against its own normal: 1 toward it, -1 away from it, 0 straight. A shape that bends both
 *  ways answers for the way it turns more in all. An arc and an ellipse bend away from their normal. A corner within a
 *  stroke is a bend; the turn across a pen lift is not. */
export function bendSide(shape: TrackShape): -1 | 0 | 1 {
  let turn = 0;
  const lifts = new Map(shape.lifts?.map((lift) => [lift.f, lift]));
  walk(shape, samplesWith(0, 1, SAMPLES, lifts.keys()), lifts, (prev, next) => {
    turn += dot({ x: next.tangent.x - prev.tangent.x, y: next.tangent.y - prev.tangent.y }, prev.normal);
  });
  return Math.abs(turn) < 1e-9 ? 0 : turn > 0 ? 1 : -1;
}

/**
 * The track `shift` px along `shape`'s normal from it at every point — negative is against the normal — as a track
 * of its own, addressed by fraction of its own length, its tangent and normal those of `shape` at the point it came
 * from. Null when the shift reaches a center of curvature, where the track would fold back over itself: an arc shifted
 * in by its radius or more, or any shift toward the inside of a corner. A corner turning away from the shift parts the
 * shifted track there, which takes it as a lift: no length, and no join drawn. A closed shape shifts to a closed track
 * only where its shifted ends still meet; one whose seam is such a corner shifts to an open track, which carries on
 * straight past its ends as an open path does.
 */
export function shiftTrack(shape: TrackShape, shift: number): TrackShape | null {
  if (shift === 0) return shape;
  const moved = (s: TrackStation): TrackStation => ({ ...s, point: { x: s.point.x + shift * s.normal.x, y: s.point.y + shift * s.normal.y } });
  const bounded = boundedTable(shape, shift, moved);
  if (!bounded) return null;
  const { turn, closed, baseBreaks, fractions, table, bend } = bounded;
  const last = fractions.length - 1;
  const length = table[last]!;
  if (length <= 0 || shape.length <= 0) return withBend(flatShift(shape, moved, closed, length), undefined);
  const boundedToBase = (d: number): number => interpolateTable(table, fractions, d);
  const boundedFromBase = (g: number): number => interpolateTable(fractions, table, g);

  const ext = lazyExtension({ shape, shift, moved, turn, bend, density: SAMPLES },
    closed ? 'closed' : shape.closed ? 'straight-ends' : 'continue', length);

  /** Shifted distance to base fraction, anywhere along the open track. */
  const toBaseD = (d: number): number => {
    if (d >= 0 && d <= length) return boundedToBase(d);
    const e = ext();
    if (e.period) {
      const n = Math.floor(d / e.period.length);
      const r = d - n * e.period.length;
      return n * e.period.base + (r <= length || !e.ahead ? boundedToBase(Math.min(r, length)) : interpolateTable(e.ahead.dist, e.ahead.keys, r));
    }
    const side = d > length ? e.ahead : e.behind;
    if (side && d >= side.dist[0]! && d <= side.dist.at(-1)!) return interpolateTable(side.dist, side.keys, d);
    const [endG, endD] = d > length ? [side?.endG ?? 1, side?.endD ?? length] : [side?.endG ?? 0, side?.endD ?? 0];
    return (d > length ? e.beyondEnd : e.beyondStart) === 'hold' ? endG : endG + (d - endD) / shape.length;
  };
  /** Base fraction to shifted distance, the inverse of `toBaseD`. */
  const fromBaseG = (g: number): number => {
    if (g >= 0 && g <= 1) return boundedFromBase(g);
    const e = ext();
    if (e.period) {
      const n = Math.floor(g / e.period.base);
      const r = g - n * e.period.base;
      return n * e.period.length + (r <= 1 || !e.ahead ? boundedFromBase(Math.min(r, 1)) : interpolateTable(e.ahead.keys, e.ahead.dist, r));
    }
    const side = g > 1 ? e.ahead : e.behind;
    if (side && g >= side.keys[0]! && g <= side.keys.at(-1)!) return interpolateTable(side.keys, side.dist, g);
    const [endG, endD] = g > 1 ? [side?.endG ?? 1, side?.endD ?? length] : [side?.endG ?? 0, side?.endD ?? 0];
    return (g > 1 ? e.beyondEnd : e.beyondStart) === 'hold' ? endD : endD + (g - endG) * shape.length;
  };
  const toBase = (f: number): number => toBaseD(f * length);
  const fromBase = (g: number): number => fromBaseG(g) / length;

  const lifts = frozenBreaks([...baseBreaks.entries()].sort(([a], [b]) => a - b)
    .map(([f, { before, after }]) => ({ f: boundedFromBase(f) / length, before: moved(before), after: moved(after) })));
  /** Every lift along the open track, the bounded ones first. */
  const allLifts = (): TrackLift[] => [...lifts, ...ext().lifts.map(({ d, before, after }) => ({ f: d / length, before, after }))];

  const at = (f: number, options?: TrackAtOptions): TrackStation => {
    const lift = lifts.find((entry) => entry.f === f);
    if (lift) return copyStation(options?.side === 'after' ? lift.after : lift.before);
    if (!options?.open || (f >= 0 && f <= 1)) return moved(shape.at(boundedToBase(clamp(f, 0, 1) * length), options));
    const d = f * length;
    const e = ext();
    const far = e.lifts.find((entry) => entry.d / length === f);
    if (far) return copyStation(options.side === 'after' ? far.after : far.before);
    if (!e.period) {
      // Past the reach on this side, the track holds at its end or carries on straight along it.
      const side = d > length ? e.ahead : e.behind;
      // Its far end reads as the end station itself: a hold there is the station it holds at.
      const inside = side && (d > length ? d < side.endD : d > side.endD);
      if (!inside) {
        const end = side?.end ?? (d > length ? at(1) : at(0));
        const endD = side?.endD ?? (d > length ? length : 0);
        if ((d > length ? e.beyondEnd : e.beyondStart) === 'hold') return copyStation(end);
        const past = d - endD;
        return { ...copyStation(end), point: { x: end.point.x + past * end.tangent.x, y: end.point.y + past * end.tangent.y } };
      }
    }
    return moved(shape.at(toBaseD(d), { ...options, open: true }));
  };

  const shifted: TrackShape = {
    kind: shape.kind,
    length,
    closed,
    ...(lifts.length ? { lifts } : {}),
    get continuation() {
      return ext().continuation(allLifts(), length);
    },
    at,
    nearest(p: Point, options?: TrackNearestOptions) {
      const base = shape.nearest(p);
      const f = fromBase(clamp(base.f, 0, 1));
      const q = at(f, { side: base.side }).point;
      let bounded = { ...base, f, distance: Math.hypot(p.x - q.x, p.y - q.y) };
      if (shape.kind === 'path' || shape.kind === 'ellipse') {
        const sampled = nearestWithin(shifted, 0, 1, p);
        if (sampled.distance < bounded.distance) bounded = sampled;
      }
      if (!options?.open) return bounded;
      const about = options.about ?? 0.5;
      if (closed && (shape.kind === 'path' || shape.kind === 'ellipse')) {
        const laps = shape.kind === 'path' ? Math.round(about - bounded.f) : Math.ceil(about - bounded.f - 0.5);
        return { ...bounded, f: bounded.f + laps };
      }
      if (shape.kind === 'path' || shape.kind === 'ellipse') {
        return { ...openNearest({ at, lifts: allLifts(), length, extension: ext() }, p, about, bounded), distance: bounded.distance };
      }
      const open = shape.nearest(p, { open: true, about: toBase(about) });
      return { ...open, f: fromBase(open.f), distance: bounded.distance };
    },
  };
  // Shifted along the normal, a bend k toward it becomes k / (1 - shift k): the center of curvature is that much nearer.
  return withBend(shifted, bend && ((f) => {
    const k = bend(toBase(f));
    return k / (1 - shift * k);
  }));
}

/** The bounded stretch of `shape` shifted: how each corner reads, whether it stays closed, the breaks it restarts at,
 *  and its length table over base `fractions`. Null when the shift folds it. */
function boundedTable(shape: TrackShape, shift: number, moved: (s: TrackStation) => TrackStation) {
  // A corner turning away from the shift parts its two moved stations: a gap in the shifted track that takes up none
  // of its length, which is a lift. One turning toward it is a center of curvature at distance 0, so the track folds.
  const turn = (corner: WalkBreak): 'smooth' | 'apart' | 'fold' => {
    const { before, after } = corner;
    const gap = Math.abs(shift) * Math.hypot(after.normal.x - before.normal.x, after.normal.y - before.normal.y);
    if (gap <= 1e-9 * Math.max(1, shape.length, Math.abs(shift))) return 'smooth';
    const bend = dot({ x: after.tangent.x - before.tangent.x, y: after.tangent.y - before.tangent.y }, before.normal);
    return bend * shift < 0 ? 'apart' : 'fold';
  };
  const parted: TrackCorner[] = [];
  for (const corner of shape.corners ?? []) {
    if (!(0 < corner.f && corner.f < 1)) continue;
    const kind = turn(corner);
    if (kind === 'fold') return null;
    if (kind === 'apart') parted.push(corner);
  }
  // A closed shape's seam is a corner like any other; the shifted track is closed only if its moved ends still meet.
  const seam = shape.closed && shape.length > 0
    ? turn(shape.corners?.find(({ f }) => f === 1) ?? { before: shape.at(1), after: shape.at(0) })
    : 'smooth';
  if (seam === 'fold') return null;
  const closed = shape.closed && seam === 'smooth';
  const baseBreaks = new Map<number, WalkBreak>([...(shape.lifts ?? []), ...parted].map((entry) => [entry.f, entry]));
  const fractions = samplesWith(0, 1, SAMPLES, baseBreaks.keys());
  const table = [0];
  const regular = walk(shape, fractions, baseBreaks, (a, b) => {
    const prev = moved(a);
    const next = moved(b);
    const step = { x: next.point.x - prev.point.x, y: next.point.y - prev.point.y };
    const tangent = { x: prev.tangent.x + next.tangent.x, y: prev.tangent.y + next.tangent.y };
    if (shape.length > 0 && dot(step, tangent) <= 0) return false;
    table.push(table.at(-1)! + Math.hypot(step.x, step.y));
    return true;
  });
  if (!regular) return null;
  // The chord test misses a station that only stops, where the shift meets the radius of curvature exactly; a shape
  // that knows its curvature is held to that radius itself, at the samples and the sharpest bend between them.
  const bend = bendOf(shape);
  if (bend && shape.length > 0 && reachesCenter(peakBend(bend, fractions, shift))) return null;
  return { turn, closed, baseBreaks, fractions, table, bend };
}

/** A shifted track of no length: its base's one station, or none of it, moved. */
function flatShift(shape: TrackShape, moved: (s: TrackStation) => TrackStation, closed: boolean, length: number): TrackShape {
  const at = (f: number, options?: TrackAtOptions) => moved(shape.at(f, options));
  return {
    kind: shape.kind,
    length,
    closed,
    at,
    nearest(p, options) {
      const n = shape.nearest(p, options);
      const q = at(n.f, { side: n.side, open: options?.open });
      return { ...n, distance: Math.hypot(p.x - q.point.x, p.y - q.point.y) };
    },
  };
}

function interpolateTable(keys: readonly number[], values: readonly number[], key: number): number {
  let lo = 0;
  let hi = keys.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (keys[mid]! <= key) lo = mid;
    else hi = mid;
  }
  const span = keys[hi]! - keys[lo]!;
  return lerp(values[lo]!, values[hi]!, span > 0 ? (key - keys[lo]!) / span : 0);
}
