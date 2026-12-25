import { clamp, clamp01 } from '@weasel-js/geom';
import { linearScale } from './linear';
import type { ContinuousScaleFactory } from './types';

/** Options for {@link rampScale}. */
export interface RampScaleOptions<T> {
  /** The values at the ramp's start and its end, either way round. */
  domain: readonly [number, number];
  /** How values between them spread along the ramp. Default `linearScale`. */
  scale?: ContinuousScaleFactory;
  /** Reads the ramp at a place along it, 0..1, as `colorSampler(ramp)` from `@weasel-js/paint` does. It is never
   *  given `NaN` or a place outside 0..1. */
  sample: (t: number) => T;
}

/** A scale from numbers onto a ramp, as a heat map's cells are colored. */
export interface RampScale<T> {
  readonly kind: 'ramp';
  /** The domain as `scale` laid it, so a `nice` one is already widened. */
  readonly domain: readonly [number, number];
  /** What the ramp holds at `value`'s place. For `NaN`, what it holds at its start, or at its middle where the domain is
   *  one value. */
  map(value: number): T;
  /** `value`'s place along the ramp, 0..1: where a legend puts its tick. `NaN` for `NaN`, but 0.5 for
   *  anything where the domain is one value. */
  position(value: number): number;
  /** The values a legend marks, about `count` of them. */
  ticks(count?: number): number[];
  /** `value` as a legend's label reads it, among the ticks `ticks()` gives. */
  format(value: number): string;
  /** A formatter for the ticks `ticks(count)` gives, at the precision they need: `format` for a scale without one. */
  tickFormat(count?: number): (value: number) => string;
}

/**
 * A scale that reads a ramp of anything, colors most often, at each value's place in `domain`.
 *
 * A value past either end of the domain takes what the ramp holds there, which for 0 or less on a log scale is the
 * smaller end's. In a domain of one value everything sits at the middle, `NaN` included, as on any other scale here.
 */
export function rampScale<T>(opts: RampScaleOptions<T>): RampScale<T> {
  const { sample } = opts;
  const scale = (opts.scale ?? linearScale)({ domain: opts.domain, range: [0, 1] });
  const [d0, d1] = scale.domain;
  const lo = Math.min(d0, d1), hi = Math.max(d0, d1);
  // The value is held to the domain first: past it a scale may have no place to give, as a logarithm of -1 has none.
  const position = (value: number): number => clamp01(scale.position(clamp(value, lo, hi)));
  return {
    kind: 'ramp',
    domain: [d0, d1],
    map(value) {
      const at = position(value);
      return sample(Number.isNaN(at) ? 0 : at);
    },
    position,
    ticks: (count) => scale.ticks(count),
    format: (value) => scale.format(value),
    tickFormat: (count) => scale.tickFormat?.(count) ?? ((value) => scale.format(value)),
  };
}
