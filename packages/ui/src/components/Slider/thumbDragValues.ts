import { snapToStep } from '@weasel-js/quantity';
import { clamp, maxOf, minOf } from '@weasel-js/geom';
import { clampOrdered } from '@weasel-js/ui-input';
import { resolveBounds } from './stops';
import type { Thumb } from './types';

/** What steers a dragged thumb: the span, and under `strict` the stops it must rest on. */
export interface DragSpan {
  min: number;
  max: number;
  step: number | undefined;
  ordered: boolean;
  strict?: { stops: readonly number[]; toFraction: (v: number) => number };
}

/** The value thumb `index` takes when dragged to `v`: held within its bounds, and between its neighbors when ordered.
 *  Under `strict` it is the stop nearest `v` along the track that it can reach, or where it is when it reaches none. */
export function draggedValue<T extends Thumb>(thumbs: readonly T[], index: number, v: number, span: DragSpan): number {
  const [lo, hi] = resolveBounds(thumbs[index], { thumbs, index }, span.min, span.max);
  const held = clamp(v, lo, hi);
  const placed = span.ordered ? clampOrdered(held, thumbs, index, lo, hi, span.step) : held;
  if (!span.strict) return placed;
  const [from, to] = reachOf(thumbs, index, span);
  const { stops, toFraction } = span.strict;
  const f = toFraction(v);
  let best: number | undefined;
  for (const stop of stops) {
    if (stop < from - 1e-9 || stop > to + 1e-9) continue;
    if (best === undefined || Math.abs(toFraction(stop) - f) < Math.abs(toFraction(best) - f)) best = stop;
  }
  return best ?? thumbs[index]!.value;
}

/** How far thumb `index` can go, low and high, stops aside: what its aria-valuemin and aria-valuemax say. */
export function reachOf<T extends Thumb>(thumbs: readonly T[], index: number, span: DragSpan): [number, number] {
  const free = { ...span, strict: undefined };
  return [draggedValue(thumbs, index, -Infinity, free), draggedValue(thumbs, index, Infinity, free)];
}

/** Where thumbs dragged together may land: a stop under `strict`, otherwise the `step` grid from `origin`. */
export interface TogetherSnap {
  strict: boolean;
  stops: readonly number[];
  step: number | undefined;
  origin: number;
}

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
  if (snap.strict) return stopShifted(startValues, anchor, at, snap.stops, scale.valueToFraction);
  // Per-thumb bounds are not enforced: the thumbs translate together as a band.
  const starts = startValues.map(scale.valueToFraction);
  const df = clamp(at - anchor, -minOf(starts), 1 - maxOf(starts));
  const movedBy = (d: number) => starts.map((f) => clamp(snapToStep(scale.fractionToValue(f + d), snap.step, snap.origin), min, max));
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
