import type { BaseModule } from './types';
import { polygonSampler } from './polygonSampler';
import { polarSweep } from './polarSweep';
import { lerp } from '@weasel-js/geom';
import { finiteOr } from '@weasel-js/registry';
import { clampParam, withDefaults } from '../shapes/params';

/**
 * 8-fold-symmetric polar shape. The whole silhouette is defined by a single curve r(s)
 * over s ∈ [0, 1], where s=0 is the cardinal direction and s=1 is the diagonal. The full
 * shape comes from reflecting that octant curve eight times around the center. The curve
 * itself is two superellipse segments meeting at a valley:
 *
 *   s ∈ [0, valleyAt]      → spike segment, from `spikeR` down to `valleyR`
 *   s ∈ [valleyAt, 1]      → lobe segment, from `valleyR` up to `lobeR`
 *
 * Each segment has its own curvature, bend bias, and tip-erosion controls.
 */
/** What `baseParams` takes on a badge whose `base` is `quatrefoil`. */
export interface BadgeQuatrefoilBaseParams {
  /** Radius at s=0 (cardinal direction). */
  spikeR?: number;
  /** Radius at s=1 (diagonal direction). */
  lobeR?: number;
  /** Radius at the junction between spike and lobe segments. */
  valleyR?: number;
  /** Position of the junction in [0, 1]. 0.5 = symmetric octant; <0.5 narrows the spike side. */
  valleyAt?: number;
  /** Spike-segment curvature (superellipse exponent). 1 = flat diagonal sides; <1 caves
   *  inward (concave/star); >1 bulges outward (convex/square-shouldered). */
  spikeCurvature?: number;
  /** Spike-segment bend bias. Positive shifts the curve's bend toward the tip; negative
   *  toward the base. */
  spikeBend?: number;
  /** Flat-top truncation of the cardinal tip (0..1). */
  spikeTipErosion?: number;
  /** Lobe-segment curvature, same semantics as spike. */
  lobeCurvature?: number;
  /** Lobe-segment bend bias. */
  lobeBend?: number;
  /** Flat-top truncation of the diagonal lobe peak (0..1). */
  lobeTipErosion?: number;
  /** Smooth the corner at the valley junction. 0 = sharp, higher = puffier crossover. */
  valleySmooth?: number;
  /** Rotate the pattern in degrees. */
  rotation?: number;
  /** Polygon sample count, 24 to 1024, rounded up to a multiple of 8 so every octant is sampled alike. */
  samples?: number;
}

const DEFAULTS: Required<BadgeQuatrefoilBaseParams> = {
  spikeR: 50,
  lobeR: 42,
  valleyR: 25,
  valleyAt: 0.5,
  spikeCurvature: 1,
  spikeBend: 0,
  spikeTipErosion: 0,
  lobeCurvature: 1,
  lobeBend: 0,
  lobeTipErosion: 0,
  valleySmooth: 3,
  rotation: 0,
  samples: 192,
};

/** max(a, b), lifted by up to k/4 where the two are within k of each other and exact elsewhere. */
function smoothMax(a: number, b: number, k: number): number {
  if (!(k > 0)) return Math.max(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + (h * h * k) / 4;
}

/** Generalised superellipse-style profile from (0, 0) to (1, 1) with asymmetric exponents
 *  controlled by curvature and bend. erosion truncates the top of the curve. */
function curveSegment(t: number, curvature: number, bend: number, erosion: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1 - erosion;
  const expA = Math.max(0.1, curvature * (1 + bend));
  const expB = Math.max(0.1, curvature * (1 - bend));
  const v = Math.pow(1 - Math.pow(1 - t, expA), 1 / expB);
  return Math.min(v, 1 - erosion);
}

/**
 * {@link curveSegment} carried past the valley (t < 0) as its point reflection there, so a branch keeps its slope
 * through the join. Held flat at the valley instead, each branch would have a corner of its own there, which the
 * smooth max would average into a corner of the outline.
 */
function branch(t: number, curvature: number, bend: number, erosion: number): number {
  return t >= 0 ? curveSegment(t, curvature, bend, erosion) : -curveSegment(-t, curvature, bend, erosion);
}

/** The radius profile r(s) of one octant: s = 0 is the cardinal direction, s = 1 the diagonal. */
export function quatrefoilRadius(params: BadgeQuatrefoilBaseParams = {}): (s: number) => number {
  const cfg = withDefaults(DEFAULTS, params);
  const d = DEFAULTS;
  const spike = clampParam(cfg.spikeR, 5, 50, d.spikeR);
  const lobe = clampParam(cfg.lobeR, 5, 50 * Math.SQRT2, d.lobeR);
  const valley = clampParam(cfg.valleyR, 0, Math.min(spike, lobe), d.valleyR);
  const vAt = clampParam(cfg.valleyAt, 0.05, 0.95, d.valleyAt);
  const sCurv = clampParam(cfg.spikeCurvature, 0.2, Infinity, d.spikeCurvature);
  const sBend = clampParam(cfg.spikeBend, -0.95, 0.95, d.spikeBend);
  const sErode = clampParam(cfg.spikeTipErosion, 0, 1, d.spikeTipErosion);
  const lCurv = clampParam(cfg.lobeCurvature, 0.2, Infinity, d.lobeCurvature);
  const lBend = clampParam(cfg.lobeBend, -0.95, 0.95, d.lobeBend);
  const lErode = clampParam(cfg.lobeTipErosion, 0, 1, d.lobeTipErosion);
  // Narrow enough that each tip, which sits its own height above the valley, is left at its radius.
  const band = Math.min(
    2 * clampParam(cfg.valleySmooth, 0, Infinity, d.valleySmooth), (spike - valley) * (1 - sErode), (lobe - valley) * (1 - lErode),
  );
  return (s) => {
    // t1: spike-side parameter, 1 at cardinal (s=0), 0 at valley (s=vAt), negative past it.
    const t1 = (vAt - s) / vAt;
    // t2: lobe-side parameter, 0 at valley (s=vAt), 1 at diagonal (s=1), negative before it.
    const t2 = (s - vAt) / (1 - vAt);
    const rSpike = lerp(valley, spike, branch(t1, sCurv, sBend, sErode));
    const rLobe  = lerp(valley, lobe, branch(t2, lCurv, lBend, lErode));
    return smoothMax(rSpike, rLobe, band);
  };
}

export function quatrefoilVertices(params: BadgeQuatrefoilBaseParams = {}): [number, number][] {
  const cfg = withDefaults(DEFAULTS, params);
  const radiusAt = quatrefoilRadius(cfg);
  // s runs 0..1 across each octant.
  return polarSweep(cfg.samples, 24, 8, finiteOr(cfg.rotation, DEFAULTS.rotation), (a) => radiusAt(Math.abs(Math.sin(2 * a))));
}

const Quatrefoil: BaseModule<BadgeQuatrefoilBaseParams> = {
  build: (params, boxW, boxH) => polygonSampler(quatrefoilVertices(params), boxW, boxH),
  defaults: DEFAULTS,
  insets: { top: 10, right: 14, bottom: 10, left: 14 },
  fitsContent: true,
};

export default Quatrefoil;
