import type { EffectModule } from '../bases/types';
import { OUTLINE_SAMPLES } from '../composeOutline';
import { finiteOr } from '@weasel-js/registry';
import { clampParam, repeatCount } from '../shapes/params';
import { bumpBreaks, bumpWobble, nearestBump } from './bumps';
import { rangeBreaks, rangeMask, type BadgeRangeMaskParams } from './rangeMask';

/** What an effect of type `spikes` takes as `params`. */
export interface BadgeSpikesEffectParams extends BadgeRangeMaskParams {
  count?: number;
  length?: number;
  /** Each spike's width at the outline, in CSS px; 0 or less draws none. Drawn no narrower than the outline can show. */
  baseWidth?: number;
  /** How much longer a spike is whose normal points up or down; blends toward `diagonalScale` between. */
  vertScale?: number;
  /** How much longer a spike is whose normal points left or right; blends toward `diagonalScale` between. */
  horzScale?: number;
  /** How much longer a spike is whose normal points at 45°; blends toward the axis scales between. */
  diagonalScale?: number;
  /** 0..1 how far each spike's length wobbles, by up to half; held to that range. */
  irregularity?: number;
  /**
   * 0..1 strength of curvature-based shortening on corners. At 1 we fully cancel the tip-arc
   * expansion `(1 + κL)` so neighbouring spike tips stay roughly evenly spaced even on tight
   * corner arcs; at 0 curvature does not shorten a spike, so spikes fan outward around corners,
   * while the direction scales and `irregularity` still vary their length.
   */
  cornerCompensation?: number;
}

const DEFAULTS: Required<Omit<BadgeSpikesEffectParams, 'range'>> = {
  count: 44,
  length: 8,
  baseWidth: 3,
  vertScale: 1.4,
  horzScale: 1,
  diagonalScale: 0.5,
  irregularity: 0,
  cornerCompensation: 1,
};

/** How many spikes run round `totalCss`, how far apart, and how far each reaches either side of its center; null for none. */
function spikeLayout(params: BadgeSpikesEffectParams, totalCss: number) {
  const baseWidth = finiteOr(params.baseWidth ?? DEFAULTS.baseWidth, DEFAULTS.baseWidth);
  if (baseWidth <= 0) return null;
  const count = repeatCount(params.count ?? DEFAULTS.count, 3);
  const step = totalCss / count;
  // A spike spans a few outline samples, so it stays visible wherever a reader samples it, and ends
  // before its neighbor begins.
  const narrowest = (2 * totalCss) / OUTLINE_SAMPLES;
  return { count, step, halfBase: Math.min(step / 2, Math.max(narrowest, baseWidth / 2)) };
}

const Spikes: EffectModule<BadgeSpikesEffectParams> = {
  crawls: true,
  offsetAt: (s, { params, phase, totalCss, perimeterAt }) => {
    const given = { ...DEFAULTS, ...params };
    const cfg = {
      length: finiteOr(given.length, DEFAULTS.length),
      baseWidth: finiteOr(given.baseWidth, DEFAULTS.baseWidth),
      vertScale: finiteOr(given.vertScale, DEFAULTS.vertScale),
      horzScale: finiteOr(given.horzScale, DEFAULTS.horzScale),
      diagonalScale: finiteOr(given.diagonalScale, DEFAULTS.diagonalScale),
      irregularity: clampParam(finiteOr(given.irregularity, DEFAULTS.irregularity), 0, 1, DEFAULTS.irregularity),
      cornerCompensation: clampParam(finiteOr(given.cornerCompensation, DEFAULTS.cornerCompensation), 0, 1, DEFAULTS.cornerCompensation),
    };
    const mask = rangeMask(s, totalCss, given.range);
    const layout = spikeLayout(given, totalCss);
    if (mask === 0 || !layout) return { dx: 0, dy: 0 };
    const { count: N, step, halfBase } = layout;
    const { index, center: sc, offset: ds } = nearestBump(s, totalCss, N, phase);
    if (Math.abs(ds) > halfBase) return { dx: 0, dy: 0 };
    // Triangular: peak at ds=0, zero at the base edges.
    const t = 1 - Math.abs(ds) / halfBase;
    const pCenter = perimeterAt(sc);
    // Use the actual perimeter normal — no 45° quantization, so spike angles
    // sweep smoothly through corner arcs.
    const dirX = pCenter.nx;
    const dirY = pCenter.ny;
    // Smoothly blend axis (vert/horz) and diagonal scales by how diagonal the
    // normal points. d = |sin(2θ)| ∈ [0,1]: 0 on the cardinal axes, 1 at 45°.
    const nxAbs = Math.abs(pCenter.nx);
    const nyAbs = Math.abs(pCenter.ny);
    const d = Math.min(1, 2 * nxAbs * nyAbs);
    const axisScale = nyAbs > nxAbs ? cfg.vertScale : cfg.horzScale;
    const scale = axisScale * (1 - d) + cfg.diagonalScale * d;
    const irrMult = 1 + cfg.irregularity * 0.5 * bumpWobble(index);
    // Numerical curvature κ ≈ |dn/ds| in CSS units. We average over a window roughly the
    // size of a spike footprint so the corner's influence smoothly bleeds onto adjacent
    // flat-edge samples instead of switching off at the arc boundary.
    const eps = Math.max(step * 0.5, halfBase);
    const SAMPLES = 5;
    let kappa = 0;
    for (let k = 0; k < SAMPLES; k++) {
      const u = (k + 0.5) / SAMPLES; // 0..1 across the window
      const sA = sc - eps + u * 2 * eps - eps / SAMPLES;
      const sB = sc - eps + u * 2 * eps + eps / SAMPLES;
      const pA = perimeterAt(sA);
      const pB = perimeterAt(sB);
      kappa += Math.hypot(pB.nx - pA.nx, pB.ny - pA.ny) / (sB - sA);
    }
    kappa /= SAMPLES;
    // Compensate the peak, then ramp it, so the flanks stay straight.
    const peak = Math.max(0, cfg.length * scale * irrMult);
    const lenCss = (peak / (1 + cfg.cornerCompensation * kappa * peak)) * t * mask;
    return { dx: dirX * lenCss, dy: dirY * lenCss };
  },
  breaksAt: ({ params, phase, totalCss }) => {
    const layout = spikeLayout(params, totalCss);
    if (!layout) return [];
    return [...bumpBreaks(totalCss, layout.count, phase, () => layout.halfBase), ...rangeBreaks(totalCss, params.range)];
  },
  defaults: DEFAULTS,
};

export default Spikes;
