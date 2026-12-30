import type { EffectModule } from '../bases/types';
import { finiteOr } from '@weasel-js/registry';
import { clampParam } from '../shapes/params';
import { BUMP_ANGLES, bumpStations, bumpBreaks, bumpWobble, nearestBump } from './bumps';
import { rangeBreaks, rangeMask, type BadgeRangeMaskParams } from './rangeMask';

/** What an effect of type `puffs` takes as `params`. */
export interface BadgePuffsEffectParams extends BadgeRangeMaskParams {
  bumpWidth?: number;
  puffiness?: number;
  irregularity?: number;
}

const DEFAULTS: Required<Omit<BadgePuffsEffectParams, 'range'>> = {
  bumpWidth: 18,
  puffiness: 10,
  irregularity: 0,
};

function puffCount(params: BadgePuffsEffectParams, totalCss: number): number {
  return Math.max(2, Math.round(totalCss / Math.max(6, finiteOr(params.bumpWidth, DEFAULTS.bumpWidth))));
}

const Puffs: EffectModule<BadgePuffsEffectParams> = {
  crawls: true,
  offsetAt: (s, { params, phase, totalCss, perimeterAt }) => {
    const cfg = { ...DEFAULTS, ...params };
    const mask = rangeMask(s, totalCss, cfg.range);
    if (mask === 0) return { dx: 0, dy: 0 };
    const N = puffCount(cfg, totalCss);
    const { index, offset } = nearestBump(s, totalCss, N, phase + 0.5);
    const t = offset / (totalCss / N) + 0.5;
    const irr = clampParam(finiteOr(cfg.irregularity, DEFAULTS.irregularity), 0, 1, DEFAULTS.irregularity);
    const localPy = Math.max(0.5, finiteOr(cfg.puffiness, DEFAULTS.puffiness)) * (1 + irr * 0.55 * bumpWobble(index));
    const disp = localPy * Math.sin(Math.PI * t) * mask;
    const pt = perimeterAt(s);
    return { dx: pt.nx * disp, dy: pt.ny * disp };
  },
  // Neighboring puffs meet at a point, half a puff off each one's center.
  breaksAt: ({ params, phase, totalCss }) => {
    const count = puffCount({ ...DEFAULTS, ...params }, totalCss);
    return [...bumpBreaks(totalCss, count, phase, () => 0), ...rangeBreaks(totalCss, params.range)];
  },
  stationsAt: ({ params, phase, totalCss }, spacing) => {
    const count = puffCount(params, totalCss);
    const step = totalCss / count;
    if (spacing <= step / 12) return [];
    const offsets = BUMP_ANGLES.map((angle) => step * (angle / Math.PI - 0.5));
    return bumpStations(totalCss, count, phase + 0.5, () => offsets, (s) => rangeMask(s, totalCss, params.range) === 1);
  },
  defaults: DEFAULTS,
};

export default Puffs;
