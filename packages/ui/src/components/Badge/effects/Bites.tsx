import type { EffectModule } from '../bases/types';
import { finiteOr } from '@weasel-js/registry';
import { bumpBreaks, bumpRadius, nearestBump } from './bumps';
import { rangeBreaks, rangeMask, type BadgeRangeMaskParams } from './rangeMask';

/** What an effect of type `bites` takes as `params`. */
export interface BadgeBitesEffectParams extends BadgeRangeMaskParams {
  biteRadius?: number;
  biteSpacing?: number;
  irregularity?: number;
}

const DEFAULTS: Required<Omit<BadgeBitesEffectParams, 'range'>> = {
  biteRadius: 3,
  biteSpacing: 8,
  irregularity: 0,
};

/** How many bites fit round `totalCss`, and how wide each is before irregularity. */
function biteLayout(params: BadgeBitesEffectParams, totalCss: number) {
  const br = Math.max(0.5, finiteOr(params.biteRadius, DEFAULTS.biteRadius));
  const bs = Math.max(2 * br + 0.5, finiteOr(params.biteSpacing, DEFAULTS.biteSpacing));
  return { radius: br, count: Math.max(2, Math.floor(totalCss / bs)) };
}

const Bites: EffectModule<BadgeBitesEffectParams> = {
  crawls: true,
  offsetAt: (s, { params, phase, totalCss, perimeterAt }) => {
    const cfg = { ...DEFAULTS, ...params };
    const mask = rangeMask(s, totalCss, cfg.range);
    if (mask === 0) return { dx: 0, dy: 0 };
    const { radius: br, count: N } = biteLayout(cfg, totalCss);
    const { index, offset: ds } = nearestBump(s, totalCss, N, phase);
    const localR = bumpRadius(br, cfg.irregularity, index, totalCss / N);
    if (Math.abs(ds) > localR) return { dx: 0, dy: 0 };
    // Triangular inward dent: deepest at ds=0 (peak −localR), zero at ds=±localR.
    const t = 1 - Math.abs(ds) / localR;
    const inward = -localR * t;
    const pt = perimeterAt(s);
    return { dx: pt.nx * inward * mask, dy: pt.ny * inward * mask };
  },
  breaksAt: ({ params, phase, totalCss }) => {
    const cfg = { ...DEFAULTS, ...params };
    const { radius, count } = biteLayout(cfg, totalCss);
    const step = totalCss / count;
    return [...bumpBreaks(totalCss, count, phase, (k) => bumpRadius(radius, cfg.irregularity, k, step)), ...rangeBreaks(totalCss, cfg.range)];
  },
  defaults: DEFAULTS,
};

export default Bites;
