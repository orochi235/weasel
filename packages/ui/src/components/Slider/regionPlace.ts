import { snapToStep } from '@weasel-js/quantity';
import { resolveBounds, type BoundsView } from './stops';
import { mergeBy, placeTogether, restsAt, type Placement } from './placeTogether';
import { gridValue, keepsApart, reachOf, type DragSpan, type TogetherSnap } from './thumbDragValues';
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

/** The two thumbs either side of a dragged region, as the drag found them: the list, which two they are, their values and
 *  track places, the limits their outer neighbors and the track leave each, and the span they move over. */
export interface RegionPair<T extends Thumb = Thumb> {
  thumbs: readonly T[];
  pair: readonly [number, number];
  values: readonly [number, number];
  f: readonly [number, number];
  /** Each thumb's limits off its outer neighbors and the track, as track fractions ({@link regionLimits}). */
  limits: readonly (readonly [number, number])[];
  /** Either thumb has `bounds`. */
  bounded: boolean;
  /** Under `constraint: 'ordered'`: the two keep as far apart as `clampOrdered` keeps neighbors. */
  ordered: boolean;
  span: PairSpan;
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

/** How near two track places are to count as one. */
const EPS = 1e-9;

const hasStep = (snap: RegionSnap): snap is RegionSnap & { step: number } => snap.step !== undefined && snap.step > 0;

const nearest = (landings: readonly Landing[], d: number): Landing | null =>
  landings.reduce<Landing | null>((best, l) => (!best || Math.abs(l.d - d) < Math.abs(best.d - d) ? l : best), null);

/** The landing nearest `d` of the thumbs it puts at or past an endless end. */
const endLanding = (pair: RegionPair, d: number, snap: RegionSnap): Landing | null =>
  nearest(pair.f.flatMap((f, j) => {
    const value = snap.endAt(f + d);
    return value === null ? [] : [{ d: pair.span.toFraction(value) - f, j, value }];
  }), d);

/** The landing nearest `d`, within `pull` of it, of one of the pair on a stop. */
const magnetLanding = (pair: RegionPair, d: number, snap: RegionSnap): Landing | null =>
  nearest(pair.f.flatMap((f, j) => snap.stops
    .map((value) => ({ d: pair.span.toFraction(value) - f, j, value }))
    .filter((l) => Math.abs(l.d - d) <= snap.pull)), d);

const onGrid = (v: number, snap: RegionSnap): boolean => Math.abs(snapToStep(v, snap.step, snap.range[0]) - v) < 1e-9;

/** Which of the pair the step grid takes: the first, unless only the second starts on it (the first sat on an off-grid
 *  stop). */
const gridThumb = (pair: RegionPair, snap: RegionSnap): number => (!onGrid(pair.values[0], snap) && onGrid(pair.values[1], snap) ? 1 : 0);

/** The step the grid takes at `d`. */
function gridLanding(pair: RegionPair, d: number, snap: RegionSnap): Landing | null {
  if (!hasStep(snap)) return null;
  const j = gridThumb(pair, snap);
  const value = gridValue(pair.span.toValue(pair.f[j] + d), snap);
  return { d: pair.span.toFraction(value) - pair.f[j], j, value };
}

/** The grid's landings from the one nearest `request` back toward the start, one at a time, so a fine step stays cheap. */
function* gridWalk(pair: RegionPair, request: number, snap: RegionSnap): Generator<Landing> {
  if (!hasStep(snap)) return;
  const j = gridThumb(pair, snap);
  const sign = Math.sign(request);
  let value = gridValue(pair.span.toValue(pair.f[j] + request), snap);
  for (;;) {
    const d = pair.span.toFraction(value) - pair.f[j];
    if (d * sign <= 0) return;
    yield { d, j, value };
    const next = gridValue(value - sign * snap.step, snap);
    if (next === value) return;
    value = next;
  }
}

/** The landings that are neither the grid nor at the request: an end of the finite range, an endless end's stop, a stop
 *  where they pull, and without a step the limits and bounds; each as a shift of the pair. */
function fixedShifts(pair: RegionPair, snap: RegionSnap): Landing[] {
  const { span, f } = pair;
  const range = snap.range;
  const targets = [range[0], range[1], ...(span.min < range[0] ? [span.min] : []), ...(span.max > range[1] ? [span.max] : []), ...(snap.pull > 0 ? snap.stops : [])];
  const out = f.flatMap((x, j) => targets.map((value) => ({ d: span.toFraction(value) - x, j, value })));
  if (hasStep(snap)) return out;
  // Without a step a bound or a neighbor is a landing too: the thumb on it, the other carried.
  const edges = pair.limits.map((l, j) => [l[0] - f[j]!, l[1] - f[j]!]);
  if (pair.bounded) {
    edges.push(...pairBounds(pair.thumbs, pair.pair, pair.values, span).map(([lo, hi], j) => [lo - f[j]!, hi - f[j]!]));
    edges.push(boundedReach(pair.thumbs, pair.pair, f, regionReach(pair.limits, f), span));
  }
  return [...out, ...edges.flat().map((d) => ({ d, j: -1, value: NaN }))];
}

/**
 * The pair's values once moved together by track distance `shift`. At the request a thumb at or past an endless end
 * lands on that end or its stop, else either thumb a stop pulls lands on it, both as a dragged thumb would, else the move
 * snaps one thumb onto the step grid (the first, unless only the second starts on it); the other is carried the same
 * track distance. Where that leaves a value that is not legal, the nearest legal landing short of it is taken, no farther
 * back than the start: an end of the finite range, an endless stop, a stop, the grid, and without a step a bound or a
 * neighbor. Legal: each thumb on the track, in the finite range or exactly on an endless stop; inside its bounds, read
 * with its partner moved; off its outer neighbors; under `ordered`, apart from its partner; and the region's track span
 * kept. A request beyond a stretch some bound forbids may land beyond it.
 */
export function shiftedPair(pair: RegionPair, shift: number, snap: RegionSnap): number[] {
  const { f, span, values } = pair;
  const ends = [snap.range[0], snap.range[1], span.min, span.max];
  // A carried thumb within a hair of an end is on it, which the step grid would round the same way.
  const carried = (x: number): number => ends.find((e) => Math.abs(span.toFraction(e) - x) < EPS) ?? span.toValue(x);
  const placed = (l: Landing): Placement => ({ d: l.d, values: f.map((x, k) => (k === l.j ? l.value : carried(x + l.d))) });
  const primary = placed(endLanding(pair, shift, snap) ?? (snap.pull > 0 ? magnetLanding(pair, shift, snap) : null) ?? gridLanding(pair, shift, snap) ?? { d: shift, j: -1, value: NaN });
  const reach = Math.max(Math.abs(shift), Math.abs(primary.d));
  const off = (l: Landing) => Math.abs(l.d - shift);
  const within = (l: Landing) => l.d * shift > 0 && Math.abs(l.d) <= reach + EPS;
  const fixed = fixedShifts(pair, snap).filter(within).sort((a, b) => off(a) - off(b));
  const candidates = function* (): Generator<Placement> {
    yield primary;
    for (const l of mergeBy(fixed, gridWalk(pair, shift, snap), off)) if (within(l)) yield placed(l);
  };
  const legal = ({ d, values: vs }: Placement): boolean => {
    const at = vs.map(span.toFraction);
    if (!vs.every((v) => restsAt(v, span, snap.range))) return false;
    if (!at.every((x, k) => Math.abs(x - (f[k]! + d)) < EPS)) return false;
    if (!at.every((x, k) => x >= pair.limits[k]![0] - EPS && x <= pair.limits[k]![1] + EPS)) return false;
    if (pair.bounded && !pairBounds(pair.thumbs, pair.pair, vs, span).every(([lo, hi], k) => at[k]! >= lo - EPS && at[k]! <= hi + EPS)) return false;
    return !pair.ordered || keepsApart(values, vs, snap.step, span.min, span.max);
  };
  return placeTogether(values, shift, candidates(), legal);
}
