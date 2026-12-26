import { snapToStep } from '@weasel-js/quantity';
import { resolveBounds, type BoundsView } from './stops';
import { placeTogether, restsAt, type Placement } from './placeTogether';
import { gridValue, keepsApart, reachOf, roundingPoints, type DragSpan, type TogetherSnap } from './thumbDragValues';
import type { Thumb } from './types';

/** Where, as track fractions, each of thumbs `pair` (a region's two, in list order) can go when they travel together,
 *  before their `bounds`. Ordered, each keeps off every thumb but its partner as a dragged thumb does, though never
 *  pushed off where it already sits; free, only the track holds them, as it holds a free dragged thumb, so a crossed
 *  outer thumb does not pin the region. */
export function regionLimits(thumbs: readonly Thumb[], pair: readonly [number, number], f: readonly number[], toFraction: (v: number) => number, span: DragSpan): [[number, number], [number, number]] {
  const [lo, hi] = [toFraction(span.min), toFraction(span.max)];
  const limits = pair.map((i, j): [number, number] => {
    if (!span.ordered) return [lo, hi];
    // The two move together, so neither stops the other: each thumb's limits are read with its partner left out.
    const partner = pair[1 - j]!;
    const without = thumbs.filter((_, k) => k !== partner).map(({ value }) => ({ value }));
    const reach = reachOf(without, partner < i ? i - 1 : i, span).map(toFraction);
    return [Math.max(Math.min(f[i]!, reach[0]!), lo), Math.min(Math.max(f[i]!, reach[1]!), hi)];
  });
  return limits as [[number, number], [number, number]];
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
    return resolveBounds(list[i]!, { thumbs: list, index: i }, span.min, span.max, span.view, span.range).map(span.toFraction) as [number, number];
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
  /** The finite range, where the span runs past it to an endless end's stop. */
  range?: readonly [number, number];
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

/** The shifts, low and high, that the pair's limits and any fixed `bounds` leave it from where it sits. */
function exactReach(pair: RegionPair): [number, number] {
  const { thumbs, f, span } = pair;
  const reach = regionReach(pair.limits, f);
  pair.pair.forEach((i, j) => {
    if (!Array.isArray(thumbs[i]!.bounds)) return;
    const [lo, hi] = resolveBounds(thumbs[i]!, { thumbs, index: i }, span.min, span.max, span.view, span.range).map(span.toFraction) as [number, number];
    reach[0] = Math.max(reach[0], lo - f[j]!);
    reach[1] = Math.min(reach[1], hi - f[j]!);
  });
  return reach;
}

/**
 * The pair's values once moved together by track distance `shift`. At the request a thumb at or past an endless end
 * lands on that end or its stop, else either thumb a stop pulls lands on it, both as a dragged thumb would, else the move
 * snaps one thumb onto the step grid (the first, unless only the second starts on it), else lands unsnapped; the other is
 * carried the same track distance. Where that leaves a value that is not legal, the nearest legal landing short of it is
 * taken, no farther back than the start ({@link placeTogether}). Legal: each thumb on the track, in the finite range or
 * exactly on an endless stop; inside its bounds, read with its partner moved; off its outer neighbors; under `ordered`,
 * apart from its partner; and the region's track span kept.
 */
export function shiftedPair(pair: RegionPair, shift: number, snap: RegionSnap): number[] {
  const { f, span, values } = pair;
  const ends = [snap.range[0], snap.range[1], span.min, span.max];
  // A carried thumb within a hair of an end is on it, which the step grid would round the same way.
  const carried = (x: number): number => ends.find((e) => Math.abs(span.toFraction(e) - x) < EPS) ?? span.toValue(x);
  const placed = (l: Landing): Placement => ({ d: l.d, values: f.map((x, k) => (k === l.j ? l.value : carried(x + l.d))) });
  const landing = (d: number): Placement => placed(endLanding(pair, d, snap) ?? gridLanding(pair, d, snap) ?? { d, j: -1, value: NaN });
  const pulled = endLanding(pair, shift, snap) ?? (snap.pull > 0 ? magnetLanding(pair, shift, snap) : null);
  const legal = ({ d, values: vs }: Placement): boolean => {
    const at = vs.map(span.toFraction);
    if (!vs.every((v) => restsAt(v, span, snap.range))) return false;
    if (!at.every((x, k) => Math.abs(x - (f[k]! + d)) < EPS)) return false;
    if (!at.every((x, k) => x >= pair.limits[k]![0] - EPS && x <= pair.limits[k]![1] + EPS)) return false;
    if (pair.bounded && !pairBounds(pair.thumbs, pair.pair, vs, span).every(([lo, hi], k) => at[k]! >= lo - EPS && at[k]! <= hi + EPS)) return false;
    return !pair.ordered || keepsApart(values, vs, snap.step, span.min, span.max);
  };
  // Without a step the pair moves smoothly, so the halving closes near a limit: these are where each one falls exactly.
  const edges = function* (ok: number): Generator<number> {
    if (hasStep(snap)) return;
    const bounds = pair.bounded ? pairBounds(pair.thumbs, pair.pair, landing(ok).values, span) : [];
    for (let j = 0; j < 2; j++) {
      yield* pair.limits[j]!.map((x) => x - f[j]!);
      if (bounds[j]) yield* bounds[j]!.map((x) => x - f[j]!);
      yield* ends.map((e) => span.toFraction(e) - f[j]!);
    }
  };
  const rounding = { valueToFraction: span.toFraction, fractionToValue: span.toValue, min: span.min, max: span.max, snap };
  const steps = hasStep(snap) ? (r: number) => roundingPoints(f, r, rounding) : undefined;
  // Either thumb on an end of the finite range or on an endless stop, which the grid or the carried thumb may miss.
  const fixed = f.flatMap((x, j) => [...new Set(ends)].map((value) => placed({ d: span.toFraction(value) - x, j, value })));
  return placeTogether(values, shift, { first: pulled ? [placed(pulled)] : [], landing, legal, cut: exactReach(pair), edges, steps, walk: 8, fixed });
}
