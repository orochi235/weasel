import { clamp } from '@weasel-js/geom';
import { snapToStep } from '@weasel-js/quantity';
import { resolveBounds, type BoundsView } from './stops';
import { gridValue, reachOf, type DragSpan, type TogetherSnap } from './thumbDragValues';
import type { Thumb } from './types';

/** Where, as track fractions, each of the two thumbs bounding region `index` can go when they travel together, before
 *  their `bounds` (see {@link boundedReach}). Ordered, they keep off their outer neighbors as a dragged thumb does. */
export function regionLimits(thumbs: readonly Thumb[], index: number, f: readonly number[], toFraction: (v: number) => number, span: DragSpan): [[number, number], [number, number]] {
  const [a, b] = [index - 1, index];
  const { min, max } = span;
  let below = index >= 2 ? f[index - 2]! : 0;
  let above = index + 1 < thumbs.length ? f[index + 1]! : 1;
  if (span.ordered) {
    // The two move together, so neither stops the other: each thumb's neighbor limit is read with its partner left out.
    const without = (i: number) => thumbs.filter((_, j) => j !== i).map(({ value }) => ({ value }));
    // Never past where a thumb already sits, so a pair already closer than that is not pushed away.
    below = Math.min(f[a]!, toFraction(reachOf(without(b), a, span)[0]));
    above = Math.max(f[b]!, toFraction(reachOf(without(a), a, span)[1]));
  }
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
    return resolveBounds(list[i]!, { thumbs: list, index: i }, span.min, span.max, span.view).map(span.toFraction) as [number, number];
  });
}

/** The value span a region's thumbs move over, and the map between values and track fractions. */
export interface PairSpan {
  min: number;
  max: number;
  toFraction: (v: number) => number;
  toValue: (f: number) => number;
  /** How a `bounds` function sees the thumbs, where the slider has an endless end. */
  view?: BoundsView;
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

/** Where the endless ends, the stops, and the step grid let a region's thumbs land. */
export interface RegionSnap extends Pick<TogetherSnap, 'step' | 'range' | 'stops' | 'endAt'> {
  /** How near a stop pulls a thumb, as a track fraction. 0 passes the stops by. */
  pull: number;
}

/** A shift of the pair that puts thumb `j` on `value`. */
interface Landing {
  d: number;
  j: number;
  value: number;
}

const nearest = (landings: readonly Landing[], d: number): Landing | null =>
  landings.reduce<Landing | null>((best, l) => (!best || Math.abs(l.d - d) < Math.abs(best.d - d) ? l : best), null);

/** The landing nearest `d` of the thumbs it puts at or past an endless end. */
const endLanding = (pair: RegionPair, d: number, snap: RegionSnap): Landing | null =>
  nearest(pair.f.flatMap((f, j) => {
    const value = snap.endAt(f + d);
    return value === null ? [] : [{ d: pair.toFraction(value) - f, j, value }];
  }), d);

/** The landing nearest `d`, within `pull` of it, of one of the pair on a stop. */
const magnetLanding = (pair: RegionPair, d: number, snap: RegionSnap): Landing | null =>
  nearest(pair.f.flatMap((f, j) => snap.stops
    .map((value) => ({ d: pair.toFraction(value) - f, j, value }))
    .filter((l) => l.d >= pair.lo && l.d <= pair.hi && Math.abs(l.d - d) <= snap.pull)), d);

const onGrid = (v: number, snap: RegionSnap): boolean => Math.abs(snapToStep(v, snap.step, snap.range[0]) - v) < 1e-9;

/** The step the grid takes at `d`: by the first thumb, unless only the second starts on it. */
function gridLanding(pair: RegionPair, d: number, snap: RegionSnap): Landing | null {
  if (snap.step === undefined || snap.step <= 0) return null;
  const j = !onGrid(pair.values[0], snap) && onGrid(pair.values[1], snap) ? 1 : 0;
  const value = gridValue(pair.toValue(pair.f[j] + d), snap);
  return { d: pair.toFraction(value) - pair.f[j], j, value };
}

/** `pair` kept inside the finite range, for a move whose unrounded place is inside it. */
function inRange(pair: RegionPair, { range }: RegionSnap): RegionPair {
  const [low, high] = range.map(pair.toFraction) as [number, number];
  return { ...pair, lo: Math.max(pair.lo, low - Math.min(...pair.f)), hi: Math.min(pair.hi, high - Math.max(...pair.f)) };
}

/**
 * The pair's values once moved together by track distance `shift`, held inside their reach. A thumb at or past an
 * endless end lands on that end or its stop, else either thumb a stop pulls lands on it, both as a dragged thumb would;
 * otherwise the move snaps one thumb onto the step grid. The other is carried the same track distance, so the region
 * keeps its span. The grid takes the first thumb, unless only the second starts on it (the first sat on an off-grid
 * stop).
 */
export function shiftedPair(pair: RegionPair, shift: number, snap: RegionSnap): number[] {
  const d = clamp(shift, pair.lo, pair.hi);
  if (d === 0) return [...pair.values];
  const end = endLanding(pair, d, snap);
  const reach = end ? pair : inRange(pair, snap);
  const landing = end ?? (snap.pull > 0 ? magnetLanding(reach, d, snap) : null) ?? gridLanding(reach, d, snap);
  const by = clamp(landing?.d ?? d, reach.lo, reach.hi);
  if (by === 0) return [...pair.values];
  return pair.f.map((f, i) => (landing && i === landing.j && by === landing.d ? landing.value : snap.endAt(f + by) ?? pair.toValue(f + by)));
}
