import { snapToStep } from '@weasel-js/quantity';
import { clamp, maxOf, minOf } from '@weasel-js/geom';
import { attract, clampOrdered, reachableStops } from '@weasel-js/ui-input';
import { mergeBy, placeTogether, restsAt, type Placement } from './placeTogether';
import { resolveBounds, type BoundsView } from './stops';
import { AT_END } from './useSpan';
import type { Thumb } from './types';

/** What steers a dragged thumb: the span, and under `strict` the stops it must rest on. */
export interface DragSpan {
  min: number;
  max: number;
  step: number | undefined;
  ordered: boolean;
  strict?: { stops: readonly number[]; toFraction: (v: number) => number };
  /** How a `bounds` function sees the thumbs, where the slider has an endless end. */
  view?: BoundsView;
  /** The finite range, where the span runs past it to an endless end's stop. */
  range?: readonly [number, number];
}

const boundsOf = (thumbs: readonly Thumb[], index: number, { min, max, view, range }: DragSpan): [number, number] =>
  resolveBounds(thumbs[index]!, { thumbs, index }, min, max, view, range);

function stopsInReach(thumbs: readonly Thumb[], index: number, stops: readonly number[], span: DragSpan): number[] {
  const [min, max] = boundsOf(thumbs, index, span);
  return reachableStops(stops, thumbs, index, { min, max, ordered: span.ordered });
}

/** The value thumb `index` takes when dragged to `v`: held within its bounds, and between its neighbors when ordered,
 *  never in the gap before an endless end's stop (falling to the finite end there). Under `strict` it is the stop nearest
 *  `v` along the track that it can reach, or where it is when it reaches none. */
export function draggedValue(thumbs: readonly Thumb[], index: number, v: number, span: DragSpan): number {
  if (span.strict) {
    const reach = stopsInReach(thumbs, index, span.strict.stops, span);
    return reach.length > 0 ? attract(v, reach, Infinity, span.strict.toFraction) : thumbs[index]!.value;
  }
  const [lo, hi] = boundsOf(thumbs, index, span);
  const held = clamp(v, lo, hi);
  const out = span.ordered ? clampOrdered(held, thumbs, index, lo, hi, span.step) : held;
  // A neighbor on an endless stop can leave an ordered thumb a hair short of it, in the gap.
  if (!span.range || restsAt(out, span, span.range)) return out;
  return out > span.range[1] ? span.range[1] : span.range[0];
}

/** How far thumb `index` can go, low and high: what its aria-valuemin and aria-valuemax say. Under `strict`, its
 *  outermost stops, or where it is when it reaches none. */
export function reachOf(thumbs: readonly Thumb[], index: number, span: DragSpan): [number, number] {
  if (!span.strict) return [draggedValue(thumbs, index, -Infinity, span), draggedValue(thumbs, index, Infinity, span)];
  const { value } = thumbs[index]!;
  const reach = stopsInReach(thumbs, index, span.strict.stops, span);
  return [reach[0] ?? value, reach.at(-1) ?? value];
}

/** Where thumbs dragged together may land: a stop under `strict`, otherwise an end `endAt` picks, or in the finite `range`
 *  on the `step` grid from its start. */
export interface TogetherSnap {
  strict: boolean;
  stops: readonly number[];
  step: number | undefined;
  range: readonly [number, number];
  /** The endless end, or its stop, that a track fraction at or past the range picks; null inside it. */
  endAt: (f: number) => number | null;
}

/** `v` on the step grid, inside the finite range. */
export const gridValue = (v: number, { step, range }: Pick<TogetherSnap, 'step' | 'range'>): number =>
  clamp(snapToStep(v, step, range[0]), range[0], range[1]);

/** The index of the stop nearest track fraction `f`. */
function nearestStop(stops: readonly number[], f: number, toFraction: (v: number) => number): number {
  let best = 0;
  for (let i = 1; i < stops.length; i++) {
    if (Math.abs(toFraction(stops[i]!) - f) < Math.abs(toFraction(stops[best]!) - f)) best = i;
  }
  return best;
}

/**
 * Thumbs at `startValues` moved together under strict stops, by as many stops as the pointer crossed going from
 * track fraction `fromF` to `toF`: each lands on the stop that many past its own nearest. The move is cut back a stop
 * at a time until `fits` takes the result, and to none, which leaves the thumbs where they started.
 */
export function stopShifted(
  startValues: readonly number[],
  fromF: number,
  toF: number,
  stops: readonly number[],
  toFraction: (v: number) => number,
  fits: (values: readonly number[]) => boolean = () => true,
): number[] {
  const at = startValues.map(v => nearestStop(stops, toFraction(v), toFraction));
  let k = nearestStop(stops, toF, toFraction) - nearestStop(stops, fromF, toFraction);
  k = clamp(k, -minOf(at), stops.length - 1 - maxOf(at));
  for (; k !== 0; k -= Math.sign(k)) {
    const values = at.map(i => stops[i + k]!);
    if (fits(values)) return values;
  }
  return [...startValues];
}

/** Whether thumbs in order at `from` are still apart at `to`: two between stops can share their nearest one. */
export const staysOrdered = (from: readonly number[], to: readonly number[]): boolean =>
  to.every((v, i) => i === 0 || v > to[i - 1]! || from[i] === from[i - 1]);

/** How a shift-all drag reads the track: the map between values and fractions, the span, and where thumbs may land. */
export interface ShiftScale {
  valueToFraction: (v: number) => number;
  fractionToValue: (f: number) => number;
  min: number;
  max: number;
  ordered: boolean;
  snap: TogetherSnap;
  /** Each thumb's `bounds` with the others at `values` and itself where it started; absent where none has bounds. */
  boundsAt?: (values: readonly number[]) => readonly (readonly [number, number])[];
  /** Each thumb's `bounds` where they are a fixed pair rather than a function, which limit the shift up front. */
  fixedBounds?: readonly (readonly [number, number] | undefined)[];
  /** Whether thumbs at `values` keep off the thumbs the drag does not hold. */
  keeps?: (values: readonly number[]) => boolean;
}

/**
 * Every thumb's value after the pointer has moved from track fraction `anchor` to `at` since a shift-all drag
 * began from `startValues`. The thumbs move the same track distance, and the first to reach an end of the track
 * stops them all. Each lands where a dragged thumb could, rounded by itself: on the step grid or an endless end, or
 * under strict stops each the same number of stops on. Under `ordered` no two may come closer than a step, or than they
 * started where that is closer, and none may leave its own `bounds`: the first to meet its bound stops them all, as a
 * track end does. A move that would break either lands on the nearest one that does not ({@link placeTogether}).
 */
export function shiftedValues(startValues: readonly number[], anchor: number, at: number, scale: ShiftScale): number[] {
  const { min, max, snap } = scale;
  const inBounds = (values: readonly number[]) => (!scale.keeps || scale.keeps(values))
    && (!scale.boundsAt || scale.boundsAt(values).every(([lo, hi], i) => values[i]! >= lo - 1e-9 && values[i]! <= hi + 1e-9));
  if (snap.strict) {
    const fits = (values: readonly number[]) => (!scale.ordered || staysOrdered(startValues, values)) && inBounds(values);
    return stopShifted(startValues, anchor, at, snap.stops, scale.valueToFraction, fits);
  }
  const starts = startValues.map(scale.valueToFraction);
  const cut: [number, number] = [-minOf(starts), 1 - maxOf(starts)];
  scale.fixedBounds?.forEach((b, i) => {
    if (!b) return;
    cut[0] = Math.max(cut[0], scale.valueToFraction(b[0]) - starts[i]!);
    cut[1] = Math.min(cut[1], scale.valueToFraction(b[1]) - starts[i]!);
  });
  const landing = (d: number): Placement => ({ d, values: starts.map((f) => snap.endAt(f + d) ?? gridValue(scale.fractionToValue(f + d), snap)) });
  const legal = ({ values }: Placement) => (!scale.ordered || keepsApart(startValues, values, snap.step, min, max)) && inBounds(values);
  const continuous = !(snap.step !== undefined && snap.step > 0);
  // Without a step the thumbs move smoothly, so the halving closes near a limit: these are where each one falls exactly.
  const edges = function* (ok: number): Generator<number> {
    if (!continuous) return;
    const bounds = scale.boundsAt?.(landing(ok).values) ?? [];
    for (let i = 0; i < starts.length; i++) {
      yield* (bounds[i] ?? []).map((v) => scale.valueToFraction(v) - starts[i]!);
      yield* snap.range.map((v) => scale.valueToFraction(v) - starts[i]!);
    }
  };
  const steps = (r: number) => roundingPoints(starts, r, scale);
  return placeTogether(startValues, at - anchor, { landing, legal, cut, edges, steps, walk: 4 * (starts.length + 1) });
}

/** How a track maps values to fractions, and where its finite range and step grid are. */
export type RoundingScale = Pick<ShiftScale, 'valueToFraction' | 'fractionToValue' | 'min' | 'max'> & { snap: Pick<TogetherSnap, 'range' | 'step'> };

/**
 * The shifts from `r` back toward none where the rounded value of a thumb starting at one of track fractions `starts`
 * changes, nearest `r` first and `r` itself where it is one: the step grid's midpoints, and where an endless end starts
 * and stops sending a thumb to the finite end or its stop. Lazy, a thumb at a time, starting at `r`.
 */
export function roundingPoints(starts: readonly number[], r: number, { valueToFraction, fractionToValue, min, max, snap }: RoundingScale): Iterable<number> {
  const sign = Math.sign(r);
  // A point a rounding error past `r` is still `r`'s own.
  const inside = (c: number) => c * sign > 0 && Math.abs(c) <= Math.abs(r) + 1e-12;
  const [lo, hi] = snap.range;
  const [low, high] = [valueToFraction(lo), valueToFraction(hi)];
  const ends = [...(hi < max ? [high - AT_END, high + (1 - high) / 2] : []), ...(lo > min ? [low + AT_END, low / 2] : [])];
  const of = function* (f: number): Generator<number> {
    const points = ends.map((t) => t - f).filter(inside).sort((a, b) => Math.abs(b) - Math.abs(a));
    const step = snap.step;
    if (step !== undefined && step > 0) {
      // Midpoints between grid values, from the one at or short of the request back toward the thumb's own value.
      const [from, to] = [fractionToValue(f), fractionToValue(f + r)];
      let k = sign > 0 ? Math.floor((to - lo) / step - 0.5) : Math.ceil((to - lo) / step - 0.5);
      for (;; k -= sign) {
        const mid = lo + (k + 0.5) * step;
        const c = valueToFraction(mid) - f;
        if (!(c * sign > 0) || (sign > 0 ? mid <= from : mid >= from)) break;
        while (points.length > 0 && Math.abs(points[0]!) > Math.abs(c)) yield points.shift()!;
        if (inside(c)) yield c;
      }
    }
    yield* points;
  };
  const farFirst = (c: number) => -Math.abs(c);
  return starts.map(of).reduce<Iterable<number>>((a, b) => mergeBy(a, b, farFirst), []);
}

/** Whether ordered thumbs moved from `from` to `to` stay as far apart as `clampOrdered` keeps them: a step, or a
 *  thousandth of the span without one, or as far as they started where that was closer. */
export function keepsApart(from: readonly number[], to: readonly number[], step: number | undefined, min: number, max: number): boolean {
  const gap = step !== undefined && step > 0 ? step : (max - min) / 1000;
  for (let i = 1; i < to.length; i++) {
    const need = Math.min(gap, from[i]! - from[i - 1]!);
    if (to[i]! - to[i - 1]! < need - 1e-9) return false;
  }
  return true;
}
