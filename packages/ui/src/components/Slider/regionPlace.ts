import { clamp } from '@weasel-js/geom';
import { snapToStep } from '@weasel-js/quantity';
import { clampOrdered } from '@weasel-js/ui-input';
import { resolveBounds } from './stops';
import type { Thumb } from './types';

/** Where, as track fractions, each of the two thumbs bounding region `index` can go when they travel together, before
 *  their `bounds` (see {@link boundedReach}). `ordered` keeps them as far from their outer neighbors as a thumb drag
 *  would (`step` apart). */
export function regionLimits<T extends Thumb>(thumbs: readonly T[], index: number, f: readonly number[], toFraction: (v: number) => number, min: number, max: number, ordered: { step: number | undefined } | null): [[number, number], [number, number]] {
  const [a, b] = [index - 1, index];
  // The two move together, so neither stops the other: each thumb's neighbor limit is read with its partner left out.
  const without = (i: number) => thumbs.filter((_, j) => j !== i);
  // Never past where a thumb already sits, so a pair already closer than that is not pushed away.
  const below = ordered
    ? Math.min(f[a]!, toFraction(clampOrdered(min, without(b), a, min, max, ordered.step)))
    : index >= 2 ? f[index - 2]! : 0;
  const above = ordered
    ? Math.max(f[b]!, toFraction(clampOrdered(max, without(a), a, min, max, ordered.step)))
    : index + 1 < thumbs.length ? f[index + 1]! : 1;
  return [[Math.max(below, toFraction(min)), toFraction(max)], [toFraction(min), Math.min(above, toFraction(max))]];
}

/** How far, as a track fraction, the two thumbs of `limits` can travel together from `f`, low and high. */
export function regionReach(limits: readonly (readonly [number, number])[], f: readonly [number, number]): [number, number] {
  return [Math.max(limits[0]![0] - f[0], limits[1]![0] - f[1]), Math.min(limits[0]![1] - f[0], limits[1]![1] - f[1])];
}

/** Each of thumbs `pair`'s bounds, as track fractions, with the pair moving to values `vs`: read as a thumb drag reads
 *  them, with the whole list, the thumb's own index, and its own value where the drag found it (a bound may key off
 *  that), its partner at its value in `vs`. */
export function pairBounds<T extends Thumb>(thumbs: readonly T[], pair: readonly [number, number], vs: readonly number[], span: PairSpan): [number, number][] {
  return pair.map((i, j) => {
    const partner = pair[1 - j]!;
    const list = thumbs.map((t, k) => (k === partner ? { ...t, value: vs[1 - j]! } : t));
    return resolveBounds(list[i]!, { thumbs: list, index: i }, span.min, span.max).map(span.toFraction) as [number, number];
  });
}

/** The value span a region's thumbs move over, and the map between values and track fractions. */
export interface PairSpan {
  min: number;
  max: number;
  toFraction: (v: number) => number;
  toValue: (f: number) => number;
}

/** `reach`, the shifts from `f` the pair's neighbors and the track leave it, cut to those where both thumbs stay inside
 *  their `bounds` with the pair moved there: searched out from no shift on each side, and ending exactly on a bound.
 *  A pair outside its bounds where it sits does not move. */
export function boundedReach<T extends Thumb>(thumbs: readonly T[], pair: readonly [number, number], f: readonly [number, number], reach: readonly [number, number], span: PairSpan): [number, number] {
  const shifted = (d: number) => pairBounds(thumbs, pair, f.map((x) => span.toValue(x + d)), span);
  const fits = (d: number): boolean => shifted(d).every(([lo, hi], j) => {
    const at = f[j]! + d;
    return at >= lo - 1e-9 && at <= hi + 1e-9;
  });
  if (!fits(0)) return [0, 0];
  const end = (to: number): number => {
    if (fits(to)) return to;
    let [ok, bad] = [0, to];
    for (let k = 0; k < 48; k++) {
      const mid = (ok + bad) / 2;
      if (fits(mid)) ok = mid; else bad = mid;
    }
    // The bound the search closed on, taken exactly where it holds there.
    const room = shifted(ok).map(([lo, hi], j) => (to > 0 ? hi - f[j]! : lo - f[j]!));
    const exact = to > 0 ? Math.min(...room) : Math.max(...room);
    return Math.abs(exact - ok) <= Math.abs(bad - ok) && fits(exact) ? exact : ok;
  };
  return [end(Math.min(0, reach[0])), end(Math.max(0, reach[1]))];
}

/** The two thumbs either side of a dragged region: their values and track places, how far (as a track fraction)
 *  they can travel together, and the map between the two. */
export interface RegionPair {
  values: readonly [number, number];
  f: readonly [number, number];
  lo: number;
  hi: number;
  toFraction: (v: number) => number;
  toValue: (f: number) => number;
}

/** Where the step grid and the stops let a region's thumbs land. */
export interface RegionSnap {
  step: number | undefined;
  origin: number;
  stops: readonly number[];
  /** How near a stop pulls a thumb, as a track fraction. 0 passes the stops by. */
  pull: number;
}

/** The shift nearest `d`, within `pull` of it, that lands one of the pair on a stop, and which one and where. */
function magnetShift(pair: RegionPair, d: number, snap: RegionSnap): { d: number; j: number; stop: number } | null {
  let best: { d: number; j: number; stop: number } | null = null;
  for (const [j, f] of pair.f.entries()) {
    for (const stop of snap.stops) {
      const to = pair.toFraction(stop) - f;
      if (to < pair.lo || to > pair.hi || Math.abs(to - d) > snap.pull) continue;
      if (!best || Math.abs(to - d) < Math.abs(best.d - d)) best = { d: to, j, stop };
    }
  }
  return best;
}

const onGrid = (v: number, snap: RegionSnap): boolean => Math.abs(snapToStep(v, snap.step, snap.origin) - v) < 1e-9;

/**
 * The pair's values once moved together by track distance `shift`, held inside their reach. Either thumb a stop pulls
 * lands on it, as a dragged thumb would; otherwise the move snaps one thumb onto the step grid. The other is carried
 * the same track distance, so the region keeps its span. The grid takes the first thumb, unless only the second
 * starts on it (the first sat on an off-grid stop).
 */
export function shiftedPair(pair: RegionPair, shift: number, snap: RegionSnap): number[] {
  const d = clamp(shift, pair.lo, pair.hi);
  if (d === 0) return [...pair.values];
  const magnet = snap.pull > 0 ? magnetShift(pair, d, snap) : null;
  if (magnet) return pair.f.map((f, i) => (i === magnet.j ? magnet.stop : pair.toValue(f + magnet.d)));
  if (snap.step === undefined || snap.step <= 0) return pair.f.map(f => pair.toValue(f + d));
  const j = !onGrid(pair.values[0], snap) && onGrid(pair.values[1], snap) ? 1 : 0;
  const v = snapToStep(pair.toValue(pair.f[j] + d), snap.step, snap.origin);
  const exact = pair.toFraction(v) - pair.f[j];
  const snapped = clamp(exact, pair.lo, pair.hi);
  return pair.f.map((f, i) => (i === j && snapped === exact ? v : pair.toValue(f + snapped)));
}
