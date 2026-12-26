import type { Point } from '../paths/cubicMath';
import { clamp, lerp } from '../scalar';
import type { TrackAtOptions, TrackCorner, TrackNearestOptions, TrackShape, TrackStation } from './shape';

import { nearestWithin } from './slice';
import { bendOf, peakBend, reachesCenter, withBend } from './bend';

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
  const last = fractions.length - 1;
  const table = [0];
  const regular = walk(shape, fractions, baseBreaks, (a, b) => {
    const prev = moved(a);
    const next = moved(b);
    const step = { x: next.point.x - prev.point.x, y: next.point.y - prev.point.y };
    const tangent = { x: prev.tangent.x + next.tangent.x, y: prev.tangent.y + next.tangent.y };
    if (shape.length > 0 && dot(step, tangent) <= 0) return false;
    table.push(table.at(-1)! + Math.hypot(step.x, step.y));
  });
  if (!regular) return null;
  // The chord test misses a station that only stops, where the shift meets the radius of curvature exactly; a shape
  // that knows its curvature is held to that radius itself, at the samples and the sharpest bend between them.
  const bend = bendOf(shape);
  if (bend && shape.length > 0 && reachesCenter(peakBend(bend, fractions, shift))) return null;
  const length = table[last]!;
  const startRatio = table[1]! > 0 ? fractions[1]! / table[1]! : 1 / shape.length;
  const endRatio = table[last]! > table[last - 1]! ? (1 - fractions[last - 1]!) / (table[last]! - table[last - 1]!) : 1 / shape.length;

  const toBaseOpen = (f: number): number => {
    if (length <= 0 || shape.length <= 0) return f;
    const d = f * length;
    if (d < 0) return d * startRatio;
    if (d > length) return 1 + (d - length) * endRatio;
    return interpolateTable(table, fractions, d);
  };
  const fromBaseOpen = (g: number): number => {
    if (length <= 0 || shape.length <= 0) return g;
    if (g < 0) return g / startRatio / length;
    if (g > 1) return (length + (g - 1) / endRatio) / length;
    return interpolateTable(fractions, table, g) / length;
  };

  // A closed shape carries on round itself past its seam, so its laps past either end go through the table again.
  const laps = (map: (f: number) => number) => (f: number): number => {
    const n = Math.floor(f);
    return n + map(f - n);
  };
  const toBase = closed ? laps(toBaseOpen) : toBaseOpen;
  const fromBase = closed ? laps(fromBaseOpen) : fromBaseOpen;

  const lifts = [...baseBreaks.entries()].sort(([a], [b]) => a - b)
    .map(([f, { before, after }]) => ({ f: fromBase(f), before: moved(before), after: moved(after) }));
  const at = (f: number, options?: TrackAtOptions): TrackStation => {
    const lift = lifts.find((entry) => entry.f === f);
    if (lift) return options?.side === 'after' ? lift.after : lift.before;
    if (options?.open && shape.closed && !closed && (f < 0 || f > 1)) {
      // A closed shape whose shifted ends part is an open track, and carries on straight along its own ends.
      const end = at(f < 0 ? 0 : 1);
      const past = (f < 0 ? f : f - 1) * length;
      return { ...end, point: { x: end.point.x + past * end.tangent.x, y: end.point.y + past * end.tangent.y } };
    }
    return moved(shape.at(toBase(options?.open ? f : clamp(f, 0, 1)), options));
  };

  const shifted: TrackShape = {
    kind: shape.kind,
    length,
    closed,
    ...(lifts.length ? { lifts } : {}),
    at,
    nearest(p: Point, options?: TrackNearestOptions) {
      const base = shape.nearest(p);
      const f = fromBase(base.f);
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
      if (shape.kind === 'path' && length > 0) {
        let best = bounded;
        let distance = bounded.distance;
        for (const end of [0, 1]) {
          const { point } = at(end);
          const extension = at(end === 0 ? -1 : 2, { open: true }).point;
          const dx = extension.x - point.x;
          const dy = extension.y - point.y;
          const t = Math.max(0, ((p.x - point.x) * dx + (p.y - point.y) * dy) / (dx * dx + dy * dy));
          const candidate = Math.hypot(p.x - point.x - t * dx, p.y - point.y - t * dy);
          if (candidate < distance) {
            best = { f: end === 0 ? -t : 1 + t, distance: bounded.distance };
            distance = candidate;
          }
        }
        return best;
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
