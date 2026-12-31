import { endlessAt, endlessTrack } from '@weasel-js/quantity';
import type { Bounds } from '../../NumberField/typedNumber';
import type { PropertyNumberFieldProps } from '../controls/fieldTypes';

/** How far a slider's track runs from the one end it has, or from 0 with neither. */
const OPEN_SPAN = 100;

/** A slider's track and the values it holds: `min` and `max` are the track's ends, one stop beyond the
 *  range at an endless end, and `OPEN_SPAN` from the other where an end is
 *  missing. `settle` turns a track position into a value, ±Infinity at that
 *  stop, and `toTrack` puts a value back on the track. `values` are the bounds
 *  a typed value is held to, in value units as a typed field's are: `valueRange`,
 *  else the declared `min` and `max`, an absent end holding none back. `keys`
 *  are the same, but that a missing endless end is the track's, so the arrow
 *  keys still reach its stop and step back off it. */
export function sliderBounds(p: PropertyNumberFieldProps): {
  min: number;
  max: number;
  step: number;
  settle: (v: number) => number;
  toTrack: (v: number) => number;
  values: Bounds;
  keys: Bounds;
} {
  const step = p.step ?? 1;
  const lo = p.min ?? (p.max === undefined ? 0 : p.max - OPEN_SPAN);
  const hi = p.max ?? lo + OPEN_SPAN;
  const track = endlessTrack(lo, hi, step, p.endless);
  const openMin = p.min === undefined && track.min === lo;
  const openMax = p.max === undefined && track.max === hi;
  const within = (a: number, b: number) => (v: number) => Math.min(b, Math.max(a, track.toTrack(v)));
  const toTrack = within(track.min, track.max);
  const range = p.valueRange;
  const values: Bounds = { step, min: range ? range.min : p.min, max: range ? range.max : p.max, endless: p.endless };
  const keys: Bounds = {
    ...values,
    min: values.min ?? (endlessAt(p.endless, -1) ? lo : undefined),
    max: values.max ?? (endlessAt(p.endless, 1) ? hi : undefined),
  };
  if (range !== undefined) {
    // The track only places the thumb: a typed value past it is kept, held to `valueRange` instead.
    const floor = range.min ?? -Infinity;
    const ceiling = range.max ?? Infinity;
    const hold = (v: number) => (Number.isFinite(v) ? Math.min(ceiling, Math.max(floor, v)) : v);
    return {
      min: track.min,
      max: track.max,
      step,
      settle: (v) => hold(v < track.min || v > track.max ? v : track.fromTrack(v)),
      toTrack,
      values,
      keys,
    };
  }
  const settle = (v: number) => ((openMax && v > hi) || (openMin && v < lo) ? v : track.fromTrack(v));
  return {
    min: track.min,
    max: track.max,
    step,
    settle,
    toTrack,
    values,
    keys,
  };
}
