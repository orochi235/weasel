import { sampler } from '@msb235/blits';
import { lerp } from './scalar';

/**
 * A chroma envelope over lightness, as three linear segments: flat at `cBot`
 * below `lRange[0]`, rising to `cPeak` at `midL`, falling to `cTop` at
 * `lRange[1]`, flat beyond. Keeps a color ramp inside gamut at the light and
 * dark ends while staying saturated through the middle.
 */
export type ChromaCurve = {
  lRange: [number, number];
  midL: number;
  cBot: number;
  cPeak: number;
  cTop: number;
};

/** A single lightness/chroma sample. */
export type ChromaCurvePoint = { L: number; C: number };

/** Evaluates a {@link ChromaCurve} at a lightness, clamping outside its range. */
export function chromaAt(L: number, curve: ChromaCurve): number {
  const { lRange: [lo, hi], midL, cBot, cPeak, cTop } = curve;
  // Where the peak sits at `lo`, a ramp would answer the peak there.
  if (L <= lo) return cBot;
  return sampler({ stops: [{ at: lo, value: cBot }, { at: midL, value: cPeak }, { at: hi, value: cTop }] }, lerp)(L);
}
