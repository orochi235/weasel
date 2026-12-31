import type { ReactNode } from 'react';
import type { BadgeVariant, ShapeInsets } from '../types';

export interface PerimeterPoint {
  /** viewBox coordinate (0..100). */
  x: number;
  /** viewBox coordinate (0..100). */
  y: number;
  /** Outward-pointing normal, unit length in CSS px: the effects scale it by `100 / boxW` and `100 / boxH` into the viewBox. */
  nx: number;
  ny: number;
}

export interface BaseSampler {
  /** SVG path for the body's outline. */
  bodyPath: string;
  /**
   * Sample a perimeter point at arc length `s`. Wraps around `totalCss`. A composed outline is
   * parametrized by its base's arc length, so `s` there measures along the base, not the warped
   * outline. At a break the point and normal are the side arriving.
   */
  perimeterAt: (s: number) => PerimeterPoint;
  /** Total perimeter length in CSS pixels: for a composed outline, its base's. */
  totalCss: number;
  /**
   * Sorted arc lengths in `[0, totalCss)` where the outline may turn sharply: every corner, a
   * spike's peak and feet. A walk of the outline passes through each, since an even grid of samples
   * can step over them (`stationsOf`).
   */
  breaks: readonly number[];
  /** Additional arc lengths needed to draw smooth parts of the outline. */
  stations?: readonly number[];
}

export interface BaseModule<P = Record<string, never>> {
  build: (params: P, boxW: number, boxH: number) => BaseSampler;
  defaults?: P;
  insets?: ShapeInsets | ((params: P) => ShapeInsets);
  /**
   * Set on a base whose outline can dip inside its box. Fixed insets cannot hold content inside
   * such an outline, since how far it dips depends on the content's size, so `insets` is then the
   * least the base pads by: it stands while it keeps the measured content clear of the outline,
   * and otherwise grows to the smallest box that does. The outline is read from `build` at the box
   * the padding makes, so one sized in CSS px fits as well as one sized by the box's proportions.
   */
  fitsContent?: boolean;
}

export interface EffectRenderProps<P = Record<string, never>> {
  sampler: BaseSampler;
  boxW: number;
  boxH: number;
  variant: BadgeVariant;
  params: P;
  /** How far perimeter patterns have crawled, in bump steps; never wrapped, so reduce it by the pattern's repeat count. */
  phase: number;
}

export interface EffectOffsetCtx<P = Record<string, never>> {
  totalCss: number;
  perimeterAt: (s: number) => PerimeterPoint;
  params: P;
  /** How far perimeter patterns have crawled, in bump steps; never wrapped, so reduce it by the pattern's repeat count. */
  phase: number;
}

/**
 * An effect layers visual treatment on top of the base shape. Two modes:
 *
 * - **offsetAt**: warp the perimeter. At each sample point `s` along the base perimeter,
 *   the effect contributes an additive (dx, dy) in CSS px to displace that sample;
 *   the caller scales it to the viewBox. Multiple offset-style effects in the same badge
 *   compose by summing their offsets.
 * - **Component + zone**: draw decoration (bevel, sheen, woodgrain, rivets, shadow)
 *   without changing the silhouette. Decorations typically clip to the current sampler.
 *
 * An effect may provide either or both.
 */
export interface EffectModule<P = Record<string, never>> {
  crawls?: boolean;
  offsetAt?: (s: number, ctx: EffectOffsetCtx<P>) => { dx: number; dy: number };
  /** Where `offsetAt` turns the outline sharply for `ctx`, as arc lengths: added to the composed outline's breaks. */
  breaksAt?: (ctx: EffectOffsetCtx<P>) => readonly number[];
  /** Smooth profile stations needed at the given uniform grid spacing, in CSS px. */
  stationsAt?: (ctx: EffectOffsetCtx<P>, spacing: number) => readonly number[];
  Component?: (props: EffectRenderProps<P>) => ReactNode;
  /** Where decoration sits relative to the body silhouette.
   *  - `'background'` paints before the body (under the fill/stroke).
   *  - `'foreground'` (default) paints after the body.
   *  - `'mask'` contributes black shapes to an SVG mask applied to the body fill/stroke,
   *    effectively punching holes through the silhouette. */
  zone?: 'background' | 'foreground' | 'mask';
  defaults?: P;
}
