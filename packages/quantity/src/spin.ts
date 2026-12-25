import { endlessAllows, endlessAt, endlessTrack, type Endless } from './endless';
import { decimalPlaces, fixedTo, roundWhole } from './places';

/** The bounds a spin key moves a value within. */
export interface SpinBounds {
  step: number;
  min?: number;
  max?: number;
  /** The ends that stand for infinity: a step past one reaches it, as an endless slider's stop does. */
  endless?: Endless;
}

/** `n` held within the bounds, except an infinity an endless end stands for. */
export function clampToBounds(n: number, { min, max, endless }: SpinBounds): number {
  if (endlessAllows(endless, n)) return n;
  return Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
}

/** The most decimal places a value can be scaled by and still be a whole number a double holds exactly. */
const EXACT_PLACES = 15;

/**
 * `n` moved to the nearest multiple of `step` counted from `origin`, written
 * with the decimals `step` and `origin` carry, so three steps of `0.1` land on
 * `0.3`. A value halfway between two goes to the one farther from `origin`,
 * reckoned in the decimals they are written with: `0.35` at a step of `0.1` is
 * `0.4`, where binary division puts it just short of halfway. No step, no snap.
 * An infinite origin, a range's open end, counts from 0.
 */
export function snapToStep(n: number, step: number | undefined, origin = 0): number {
  if (step === undefined || !(step > 0)) return n;
  if (!Number.isFinite(origin)) origin = 0;
  const places = Math.max(decimalPlaces(step), decimalPlaces(origin));
  const snapped = fixedTo(stepsFrom(origin, n, step, places) * step + origin, places, step, origin);
  // Steps too many to count overflow; at that size the grid is finer than a double's spacing, so `n` is on it.
  return Number.isFinite(snapped) || !Number.isFinite(n) ? snapped : n;
}

/** How many whole steps `n` is from `origin`, a half rounded away from it, counted in whole units of the
 *  smallest place any of the three is written with so a decimal half is exactly one. */
function stepsFrom(origin: number, n: number, step: number, places: number): number {
  const all = Math.max(places, decimalPlaces(n));
  if (places > EXACT_PLACES) return roundWhole((n - origin) / step);
  const scale = 10 ** (all <= EXACT_PLACES ? all : places);
  const at = all <= EXACT_PLACES ? Math.round(n * scale) : n * scale;
  const from = Math.round(origin * scale);
  const by = Math.round(step * scale);
  // Past a double's whole numbers the subtraction itself rounds, and can carry `n` across the half.
  if (Math.max(Math.abs(at), Math.abs(from), by) > Number.MAX_SAFE_INTEGER) return roundWhole((n - origin) / step);
  return roundWhole((at - from) / by);
}

/**
 * The value a spin-button key moves `from` to, or `null` for a key that does
 * not spin: the arrows by a step, Page Up and Page Down by ten, and Home and
 * End to a bound, where there is one. A sum of steps is rounded to the places
 * its operands carry, so `0.1 + 0.2` lands on `0.3`. A value already past a
 * bound, stepped back toward it, lands on the bound first. From an endless stop
 * with an open bound, an inward step lands on the opposite finite bound or zero.
 */
export function spinKey(key: string, from: number, bounds: SpinBounds): number | null {
  const { endless, step, min, max } = bounds;
  if (endless === undefined) return finiteSpin(key, from, bounds);
  if (from === Infinity && endlessAt(endless, 1) && !Number.isFinite(max)
    && (key === 'ArrowDown' || key === 'PageDown')) {
    return min !== undefined && Number.isFinite(min) ? min : 0;
  }
  if (from === -Infinity && endlessAt(endless, -1) && !Number.isFinite(min)
    && (key === 'ArrowUp' || key === 'PageUp')) {
    return max !== undefined && Number.isFinite(max) ? max : 0;
  }
  const track = endlessTrack(min ?? -Infinity, max ?? Infinity, step, endless);
  const at = finiteSpin(key, track.toTrack(from), {
    step,
    endless,
    ...(min === undefined && !endlessAt(endless, -1) ? {} : { min: track.min }),
    ...(max === undefined && !endlessAt(endless, 1) ? {} : { max: track.max }),
  });
  if (at === null) return null;
  // A step that would carry a value past an endless bound, or bring one already past it back, lands on the bound first.
  if (key !== 'End' && max !== undefined && from !== max && from !== Infinity && (at > max || (from > max && key !== 'Home'))) return max;
  if (key !== 'Home' && min !== undefined && from !== min && from !== -Infinity && (at < min || (from < min && key !== 'End'))) return min;
  return track.fromTrack(at);
}

/** Whether `key` spins `from` anywhere: false for a key that does not spin, and at the bound it heads for. */
export function canSpin(key: string, from: number, bounds: SpinBounds): boolean {
  const next = spinKey(key, from, bounds);
  return next !== null && next !== from;
}

/** How many steps a coarse key press takes: an arrow with Shift held, or Page Up and Page Down. */
export const COARSE_STEPS = 10;

/** Steps an arrow key asks for on a plane, in screen axes: `dy` is positive toward ArrowDown.
 *  One step, or {@link COARSE_STEPS} with Shift; `null` for any other key. */
export function arrowMove(key: string, shift: boolean): { dx: number; dy: number } | null {
  const n = shift ? COARSE_STEPS : 1;
  switch (key) {
    case 'ArrowRight': return { dx: n, dy: 0 };
    case 'ArrowLeft': return { dx: -n, dy: 0 };
    case 'ArrowDown': return { dx: 0, dy: n };
    case 'ArrowUp': return { dx: 0, dy: -n };
    default: return null;
  }
}

/** A bound Home or End can go to: a finite one, or an infinity an endless end stands for. An infinite bound
 *  otherwise is an open end, as an absent one is. */
const boundOf = (bound: number | undefined, endless: Endless | undefined): number | null =>
  bound !== undefined && (Number.isFinite(bound) || endlessAllows(endless, bound)) ? bound : null;

function finiteSpin(key: string, from: number, bounds: SpinBounds): number | null {
  const by = (n: number) => {
    // A value already past a bound comes back to it first, as a native spin button's does.
    if (n < 0 && bounds.max !== undefined && from > bounds.max) return bounds.max;
    if (n > 0 && bounds.min !== undefined && from < bounds.min) return bounds.min;
    // Digits past a double's fifteen significant ones are binary noise (0.1 + 0.2), not places `from` is written with.
    const places = Math.max(decimalPlaces(Number(from.toPrecision(15))), decimalPlaces(bounds.step));
    return clampToBounds(fixedTo(from + n * bounds.step, places, bounds.step), bounds);
  };
  switch (key) {
    case 'ArrowUp':
      return by(1);
    case 'ArrowDown':
      return by(-1);
    case 'PageUp':
      return by(COARSE_STEPS);
    case 'PageDown':
      return by(-COARSE_STEPS);
    case 'Home':
      return boundOf(bounds.min, bounds.endless);
    case 'End':
      return boundOf(bounds.max, bounds.endless);
    default:
      return null;
  }
}
