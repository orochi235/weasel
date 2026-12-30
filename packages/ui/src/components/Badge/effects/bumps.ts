import { wrapPositive } from '@weasel-js/geom';
import { finiteOr } from '@weasel-js/registry';
import { clampParam } from '../shapes/params';
/** The bump of an evenly spaced run around a closed outline that lies nearest a sample. */
export interface NearestBump {
  /** Which bump, in `[0, count)`: the same bump on both sides of the outline's start. */
  index: number;
  /** The bump's center, as arc length in `[0, totalCss)`. */
  center: number;
  /** The sample's signed distance from that center along the outline, the shorter way round. */
  offset: number;
}

/**
 * The nearest of `count` bumps spaced evenly round an outline `totalCss` long, centered at
 * `(index + phase) * totalCss / count`. `phase` counts bump steps and may run past `count` either way.
 */
export function nearestBump(s: number, totalCss: number, count: number, phase: number): NearestBump {
  const step = totalCss / count;
  const phaseOffset = wrapPositive(phase, count) * step;
  const sm = wrapPositive(s, totalCss);
  const k = Math.round((sm - phaseOffset) / step);
  const index = wrapPositive(k, count);
  const center = wrapPositive(k * step + phaseOffset, totalCss);
  let offset = sm - center;
  if (offset > totalCss / 2) offset -= totalCss;
  if (offset < -totalCss / 2) offset += totalCss;
  return { index, center, offset };
}

/** A bump's fixed pseudo-random wobble in `[-1, 1]`, by its index. */
export function bumpWobble(index: number): number {
  return Math.sin(index * 1.73 + 0.7);
}

/**
 * The radius of bump `index`, `radius` widened or narrowed by up to 55% at full `irregularity`,
 * and never past half of `step` so it ends before its neighbor's begins.
 */
export function bumpRadius(radius: number, irregularity: number, index: number, step: number): number {
  const irr = clampParam(finiteOr(irregularity, 0), 0, 1, 0);
  return Math.min(radius * (1 + irr * 0.55 * bumpWobble(index)), step / 2);
}

/** Where `count` bumps centered at `(index + phase) * step` start, peak, and end, `halfWidth` either side of each center. */
export function bumpBreaks(totalCss: number, count: number, phase: number, halfWidth: (index: number) => number): number[] {
  const step = totalCss / count;
  const shift = wrapPositive(phase, count) * step;
  const out: number[] = [];
  for (let k = 0; k < count; k++) {
    const c = k * step + shift;
    const h = halfWidth(k);
    out.push(c - h, c, c + h);
  }
  return out;
}

/** Interior profile points at up to 15 degrees apart over a half wave. */
export function bumpStations(
  total: number, count: number, phase: number,
  offsets: (index: number) => readonly number[],
  visible: (s: number) => boolean,
): number[] {
  const step = total / count;
  const shift = wrapPositive(phase, count) * step;
  const stations: number[] = [];
  for (let k = 0; k < count; k++) {
    const center = k * step + shift;
    for (const offset of offsets(k)) {
      const s = center + offset;
      if (visible(s)) stations.push(s);
    }
  }
  return stations;
}

/** Angles within a half-turn at 15-degree intervals. */
export const BUMP_ANGLES = Array.from({ length: 11 }, (_, i) => (i + 1) * Math.PI / 12);
