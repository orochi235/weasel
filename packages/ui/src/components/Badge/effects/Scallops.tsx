import type { EffectModule } from '../bases/types';
import { finiteOr } from '@weasel-js/registry';
import { BUMP_ANGLES, bumpStations, bumpRadius, nearestBump } from './bumps';
import { rangeBreaks, rangeMask, type BadgeRangeMaskParams } from './rangeMask';

/** What an effect of type `scallops` takes as `params`. */
export interface BadgeScallopsEffectParams extends BadgeRangeMaskParams {
  scallopRadius?: number;
  scallopSpacing?: number;
  irregularity?: number;
}

const DEFAULTS: Required<Omit<BadgeScallopsEffectParams, 'range'>> = {
  scallopRadius: 4,
  scallopSpacing: 10,
  irregularity: 0,
};

/** How many scallops fit round `totalCss`, and how wide each is before irregularity. */
function scallopLayout(params: BadgeScallopsEffectParams, totalCss: number) {
  const sr = Math.max(0.5, finiteOr(params.scallopRadius, DEFAULTS.scallopRadius));
  const ss = Math.max(2 * sr + 0.5, finiteOr(params.scallopSpacing, DEFAULTS.scallopSpacing));
  return { radius: sr, count: Math.max(2, Math.floor(totalCss / ss)) };
}

const Scallops: EffectModule<BadgeScallopsEffectParams> = {
  crawls: true,
  offsetAt: (s, { params, phase, totalCss, perimeterAt }) => {
    const cfg = { ...DEFAULTS, ...params };
    const mask = rangeMask(s, totalCss, cfg.range);
    if (mask === 0) return { dx: 0, dy: 0 };
    const { radius: sr, count: N } = scallopLayout(cfg, totalCss);
    const { index, offset: ds } = nearestBump(s, totalCss, N, phase);
    const localR = bumpRadius(sr, cfg.irregularity, index, totalCss / N);
    if (Math.abs(ds) > localR) return { dx: 0, dy: 0 };
    // Half-circle outward: peak at ds=0 = localR; zero at ±localR.
    const disp = Math.sqrt(Math.max(0, localR * localR - ds * ds)) * mask;
    const pt = perimeterAt(s);
    return { dx: pt.nx * disp, dy: pt.ny * disp };
  },
  breaksAt: ({ params, phase, totalCss }) => {
    const cfg = { ...DEFAULTS, ...params };
    const { radius, count } = scallopLayout(cfg, totalCss);
    const step = totalCss / count;
    const feet = bumpStations(totalCss, count, phase, (index) => {
      const r = bumpRadius(radius, cfg.irregularity, index, step);
      return [-r, r];
    }, (s) => rangeMask(s, totalCss, cfg.range) === 1);
    return [...feet, ...rangeBreaks(totalCss, cfg.range)];
  },
  stationsAt: ({ params, phase, totalCss }, spacing) => {
    const { radius, count } = scallopLayout(params, totalCss);
    const step = totalCss / count;
    const cosines = BUMP_ANGLES.map(Math.cos);
    return bumpStations(totalCss, count, phase, (index) => {
      const r = bumpRadius(radius, params.irregularity ?? DEFAULTS.irregularity, index, step);
      return spacing <= r * (1 - cosines[0]) ? [] : cosines.map((cosine) => r * cosine);
    }, (s) => rangeMask(s, totalCss, params.range) === 1);
  },
  defaults: DEFAULTS,
};

export default Scallops;
