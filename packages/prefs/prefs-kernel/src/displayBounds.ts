// A number leaf's bounds, step, and stops as its display unit shows them.

import type { PrefNumber } from './schema';
import { isPrefLinearUnit, resolvePrefUnit, type ResolvedPrefUnit } from './unit';

/** The fields of a number leaf its display conversion reads. */
export type PrefNumberConversionInput = Pick<PrefNumber, 'unit' | 'min' | 'max' | 'step' | 'default' | 'endless'>;
/** A number leaf's bounds, step, and stops in the unit it is displayed in. */
export type PrefDisplayBounds = { min?: number; max?: number; step: number; endless?: PrefNumber['endless']; stops?: readonly number[] };
const identity = (value: number): number => value;

/** A leaf's display conversion, including its designated infinity stops. */
export function prefNumberConversion(
  p: PrefNumberConversionInput,
  unit: ResolvedPrefUnit | undefined = p.unit && resolvePrefUnit(p.unit),
) {
  const backward = unit !== undefined && decreasing(p, unit.toDisplayExact);
  const endless = backward && p.endless !== 'both' && p.endless !== undefined
    ? (p.endless === 'min' ? 'max' : 'min')
    : p.endless;
  const convert = (value: number, end: PrefNumber['endless'], fallback: (n: number) => number): number => {
    const stop = (value === Infinity && (end === 'max' || end === 'both'))
      || (value === -Infinity && (end === 'min' || end === 'both'));
    return stop ? (backward ? -value : value) : fallback(value);
  };
  return {
    endless,
    backward,
    toDisplay: (value: number) => convert(value, p.endless, unit?.toDisplay ?? identity),
    fromDisplay: (value: number) => convert(value, endless, unit?.fromDisplay ?? identity),
  };
}

/**
 * A number leaf's bounds in the unit it is displayed in.
 *
 * Only what the leaf declares converts: an omitted bound has no stored
 * counterpart to put through the conversion, and its fallback — 0..100 for a
 * slider's track, a step of 1 — is a display-space number already. `min` and
 * `max` are points, so they convert the way the value does; `step` is a
 * distance, and a unit with an offset maps zero somewhere else, so converting
 * it as a point would scale it wrong: a linear unit's is divided by its `scale` alone; a nonlinear unit's is measured where the
 * leaf sits (`nonlinearStep`); under a unit's `places` it is rounded
 * up to the smallest step that changes the shown value; `stops` are points. Under `places`, `min` rounds up
 * and `max` down, so no shown bound stores past the leaf's, and a stop stays within the shown bounds. A decreasing conversion swaps which end is the lower
 * one, which end is `endless`, and the order of `stops`, which come out ascending as the bounds do.
 */
export function prefDisplayBounds(p: PrefNumber): PrefDisplayBounds {
  return prefNumberDisplay(p).bounds;
}

/** A number control's bounds and value conversion, using the same display direction. */
export function prefNumberDisplay(p: PrefNumber, unit = p.unit && resolvePrefUnit(p.unit)) {
  const conversion = prefNumberConversion(p, unit);
  return { ...conversion, bounds: displayBounds(p, unit, conversion) };
}

function displayBounds(
  p: PrefNumber, unit: ResolvedPrefUnit | undefined, { backward, endless }: ReturnType<typeof prefNumberConversion>,
): PrefDisplayBounds {
  const ends = endless === undefined ? {} : { endless };
  if (!unit) return { min: p.min, max: p.max, step: p.step ?? 1, ...ends, ...(p.stops ? { stops: shownStops(p, identity, p.min, p.max) } : {}) };
  const { toDisplay, toDisplayExact, fromDisplay, places } = unit;
  const [low, high] = backward ? [p.max, p.min] : [p.min, p.max];
  const keepsMin = (shown: number): boolean => p.min === undefined || fromDisplay(shown) >= p.min;
  const keepsMax = (shown: number): boolean => p.max === undefined || fromDisplay(shown) <= p.max;
  let min = low === undefined ? undefined : shownBound(toDisplayExact(low), places, Math.ceil, backward ? keepsMax : keepsMin);
  let max = high === undefined ? undefined : shownBound(toDisplayExact(high), places, Math.floor, backward ? keepsMin : keepsMax);
  // A range narrower than one shown place has no shown bounds inside it.
  if (min !== undefined && max !== undefined && min > max) [min, max] = [toDisplayExact(low!), toDisplayExact(high!)];
  const step = p.step === undefined ? 1 : displayStep(p.unit && isPrefLinearUnit(p.unit) ? Math.abs(p.step / p.unit.scale) : nonlinearStep(p, p.step, toDisplayExact), places);
  const stops = p.stops && shownStops(p, toDisplay, min, max);
  return {
    min,
    max,
    step,
    ...ends,
    ...(stops ? { stops } : {}),
  };
}

/** `stops` converted by `toDisplay`, held to `min` and `max` and in ascending order. */
function shownStops(p: PrefNumber, toDisplay: (stored: number) => number, min?: number, max?: number): number[] {
  return (p.stops ?? [])
    .map((stop) => toDisplay(Math.min(p.max ?? Infinity, Math.max(p.min ?? -Infinity, stop))))
    .filter((stop) => !Number.isNaN(stop))
    .map((stop) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, stop)))
    .sort((a, b) => a - b);
}

/** Whether `exact` runs backward where the leaf sits: measured across its bounds, else outward from its `default`, else
 *  inward from a lone bound, else at stored 0 and 1, the first of those it converts to a finite, nonzero distance. */
function decreasing(p: PrefNumberConversionInput, exact: (stored: number) => number): boolean {
  if (p.unit && isPrefLinearUnit(p.unit)) return p.unit.scale < 0;
  const step = Math.abs(p.step ?? 1) || 1;
  const across = p.min === undefined || p.max === undefined ? 0 : direction(exact, p.min, p.max);
  const found = across || directionNear(exact, p.default, step) || directionNear(exact, p.min, step)
    || directionNear(exact, p.max, -step) || direction(exact, 0, 1);
  return found < 0;
}

/** 1 where `exact` rises from the lesser of `from` and `to` to the greater, -1 where it falls, and 0 where its values
 *  there are equal or not finite. */
function direction(exact: (stored: number) => number, from: number, to: number): number {
  const d = exact(to) - exact(from);
  return Number.isFinite(d) ? Math.sign(d) * Math.sign(to - from) : 0;
}

/** {@link direction} within `step` of `at`, over the shortest of a few distances that shows one: a long one can cross a
 *  pole and read backward, and a short one can fall inside a rounding unit's plateau. Where `at` converts to nothing
 *  finite, both ends are taken inside the span. */
function directionNear(exact: (stored: number) => number, at: number | undefined, step: number): number {
  if (at === undefined) return 0;
  const ended = Number.isFinite(exact(at));
  const near = Math.sign(step) * Math.min(Math.abs(step), Math.abs(at) || Infinity);
  for (const by of [near / 1024, near / 64, near / 8, near / 2, near, step]) {
    const found = direction(exact, ended ? at : at + by / 2, at + by);
    if (found !== 0) return found;
  }
  return 0;
}

/** A nonlinear unit's `step` has no one display size: it is measured at the leaf's `default`, else at an end, and
 *  left as declared where none of those converts to a finite distance (a decibel unit at a stored 0). */
function nonlinearStep(p: PrefNumber, step: number, exact: (stored: number) => number): number {
  const atDefault = p.default ?? NaN;
  const up = atDefault + step;
  const down = atDefault - step;
  const toward = up > (p.max ?? Infinity) && down >= (p.min ?? -Infinity) ? down : up;
  const spans: [number | undefined, number][] = [[p.default, toward], [p.min, p.min! + step], [p.max, p.max! - step]];
  for (const [at, to] of spans) {
    if (at === undefined) continue;
    const d = Math.abs(exact(to) - exact(at));
    if (Number.isFinite(d) && d > 0) return d;
  }
  return step;
}

/** `exact` rounded by `round` to a whole number of the last place `places` shows, or to the nearest one where `keeps`
 *  says it stores within the leaf's bound: converting a bound under an offset can miss it by more than binary dust. */
function shownBound(exact: number, places: number | undefined, round: (n: number) => number, keeps: (shown: number) => boolean): number {
  if (places === undefined || !Number.isFinite(exact)) return exact;
  const quantum = 10 ** -places;
  const shownAt = (quanta: number): number => Number((quanta * quantum).toFixed(places));
  const nearest = shownAt(Math.round(exact / quantum));
  return keeps(nearest) ? nearest : shownAt(wholeBy(exact / quantum, round));
}

/** `exact` rounded up to a whole number of the last place `places` shows, so a step always changes what is shown. */
function displayStep(exact: number, places: number | undefined): number {
  if (places === undefined) return exact;
  const quantum = 10 ** -places;
  const quanta = Math.max(1, wholeBy(exact / quantum, Math.ceil));
  return Number((quanta * quantum).toFixed(places));
}

/** `n` rounded by `round`, or the whole number it misses only by binary dust (1.1 / 0.1 = 11.000000000000002): a few
 *  units in its last place, so a real difference however small still rounds. */
function wholeBy(n: number, round: (n: number) => number): number {
  const near = Math.round(n);
  return Math.abs(n - near) <= Math.abs(n) * 16 * Number.EPSILON ? near : round(n);
}
