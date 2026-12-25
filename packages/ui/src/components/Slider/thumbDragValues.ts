import { snapToStep } from '@weasel-js/quantity';
import { clamp, maxOf, minOf } from '@weasel-js/geom';
import { attract, clampOrdered, reachableStops } from '@weasel-js/ui-input';
import { resolveBounds, type BoundsView } from './stops';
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
}

const boundsOf = (thumbs: readonly Thumb[], index: number, { min, max, view }: DragSpan): [number, number] =>
  resolveBounds(thumbs[index]!, { thumbs, index }, min, max, view);

function stopsInReach(thumbs: readonly Thumb[], index: number, stops: readonly number[], span: DragSpan): number[] {
  const [min, max] = boundsOf(thumbs, index, span);
  return reachableStops(stops, thumbs, index, { min, max, ordered: span.ordered });
}

/** The value thumb `index` takes when dragged to `v`: held within its bounds, and between its neighbors when ordered.
 *  Under `strict` it is the stop nearest `v` along the track that it can reach, or where it is when it reaches none. */
export function draggedValue(thumbs: readonly Thumb[], index: number, v: number, span: DragSpan): number {
  if (span.strict) {
    const reach = stopsInReach(thumbs, index, span.strict.stops, span);
    return reach.length > 0 ? attract(v, reach, Infinity, span.strict.toFraction) : thumbs[index]!.value;
  }
  const [lo, hi] = boundsOf(thumbs, index, span);
  const held = clamp(v, lo, hi);
  return span.ordered ? clampOrdered(held, thumbs, index, lo, hi, span.step) : held;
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

/** How many halvings a move that would crowd ordered thumbs is cut back by, looking for the longest that does not. */
const CUT_BACK_STEPS = 24;

/**
 * Every thumb's value after the pointer has moved from track fraction `anchor` to `at` since a shift-all drag
 * began from `startValues`. The thumbs move the same track distance, and the first to reach an end of the track
 * stops them all. Each lands where a dragged thumb could: on the step grid, or under strict stops each the same
 * number of stops on. Under `ordered` the move is cut back until no two thumbs come closer than a step, or than they
 * started where that is closer.
 */
export function shiftedValues(
  startValues: readonly number[],
  anchor: number,
  at: number,
  scale: {
    valueToFraction: (v: number) => number;
    fractionToValue: (f: number) => number;
    min: number;
    max: number;
    ordered: boolean;
    snap: TogetherSnap;
  },
): number[] {
  const { min, max, snap } = scale;
  if (snap.strict) {
    const fits = (values: readonly number[]) => !scale.ordered || staysOrdered(startValues, values);
    return stopShifted(startValues, anchor, at, snap.stops, scale.valueToFraction, fits);
  }
  // Per-thumb bounds are not enforced: the thumbs translate together as a band.
  const starts = startValues.map(scale.valueToFraction);
  const df = clamp(at - anchor, -minOf(starts), 1 - maxOf(starts));
  const movedBy = (d: number) => starts.map((f) => snap.endAt(f + d) ?? gridValue(scale.fractionToValue(f + d), snap));
  const values = movedBy(df);
  if (!scale.ordered || keepsApart(startValues, values, snap.step, min, max)) return values;
  let [fits, fails] = [0, df];
  for (let i = 0; i < CUT_BACK_STEPS; i++) {
    const mid = (fits + fails) / 2;
    if (keepsApart(startValues, movedBy(mid), snap.step, min, max)) fits = mid;
    else fails = mid;
  }
  const cut = movedBy(fits);
  return keepsApart(startValues, cut, snap.step, min, max) ? cut : [...startValues];
}

/** Whether ordered thumbs moved from `from` to `to` stay as far apart as `clampOrdered` keeps them: a step, or a
 *  thousandth of the span without one, or as far as they started where that was closer. */
function keepsApart(from: readonly number[], to: readonly number[], step: number | undefined, min: number, max: number): boolean {
  const gap = step !== undefined && step > 0 ? step : (max - min) / 1000;
  for (let i = 1; i < to.length; i++) {
    const need = Math.min(gap, from[i]! - from[i - 1]!);
    if (to[i]! - to[i - 1]! < need - 1e-9) return false;
  }
  return true;
}
