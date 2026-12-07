import { decimalPlaces, fixedTo } from './places';

/** Which ends of a number's range stand for infinity. */
export type Endless = 'min' | 'max' | 'both';

/** Whether the `max` end (`sign` 1) or the `min` end (`sign` −1) is endless. */
export function endlessAt(endless: Endless | undefined, sign: 1 | -1): boolean {
  return endless === 'both' || endless === (sign > 0 ? 'max' : 'min');
}

/** Whether `n` is an infinity that `endless` allows as a value. */
export function endlessAllows(endless: Endless | undefined, n: number): boolean {
  return (n === Infinity && endlessAt(endless, 1)) || (n === -Infinity && endlessAt(endless, -1));
}

/** A slider's track with a stop for infinity added beyond each endless end,
 *  so every value from `min` to `max` stays reachable. */
export interface EndlessTrack {
  /** The track's own ends: `min` and `max`, each moved out by one stop where endless. */
  min: number;
  max: number;
  /** Where a value sits on the track: ±Infinity at the end it belongs to. */
  toTrack: (value: number) => number;
  /** The value a track position stands for: beyond the range, infinity or the
   *  range's end, whichever is nearer. */
  fromTrack: (at: number) => number;
}

/** The added stop sits one `step` beyond the range, or a twentieth of the
 *  range where the track has no step, or 1 where the range has no width either. */
export function endlessTrack(min: number, max: number, step: number | undefined, endless: Endless | undefined): EndlessTrack {
  const gap = step !== undefined && step > 0 ? step : (max - min) / 20 || 1;
  const lo = endlessAt(endless, -1) ? beside(min, -gap) : min;
  const hi = endlessAt(endless, 1) ? beside(max, gap) : max;
  const hiHalf = beside(max, gap / 2);
  const loHalf = beside(min, -gap / 2);
  return {
    min: lo,
    max: hi,
    toTrack: value => (value === Infinity ? hi : value === -Infinity ? lo : value),
    fromTrack: at =>
      at > max ? (hi > max && at >= hiHalf ? Infinity : max)
      : at < min ? (lo < min && at <= loHalf ? -Infinity : min)
      : at,
  };
}

/** `end + gap` written with the places the two carry, so a stop a step past 4.1 is 4.2 and not 4.199999999999999. */
function beside(end: number, gap: number): number {
  return Number.isFinite(end) ? fixedTo(end + gap, Math.max(decimalPlaces(end), decimalPlaces(gap)), gap) : end + gap;
}
