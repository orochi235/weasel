import type { BaseModule } from './types';
import { clampParam, withDefaults } from '../shapes/params';
import { polygonSampler } from './polygonSampler';

/** How one end of a ribbon is cut: a notch in, a point out, or square. */
export type BadgeRibbonEnd = 'inward' | 'outward' | 'flat';

/** What `baseParams` takes on a badge whose `base` is `ribbon`. */
export interface BadgeRibbonBaseParams {
  left?: BadgeRibbonEnd;
  right?: BadgeRibbonEnd;
  /** Taper depth in CSS px, held to half the badge's width. Stays fixed regardless of badge width — viewBox
   *  vertices are computed at build time using `boxW`. */
  taperWidth?: number;
}

const DEFAULTS: Required<BadgeRibbonBaseParams> = { left: 'inward', right: 'outward', taperWidth: 8 };

interface SidePoints {
  top: [number, number];
  mid: [number, number] | null;
  bottom: [number, number];
}

function sidePoints(mode: BadgeRibbonEnd, xBaseVb: number, signVb: number, taperVb: number): SidePoints {
  switch (mode) {
    case 'flat':
      return { top: [xBaseVb, 0], mid: null, bottom: [xBaseVb, 100] };
    case 'outward':
      return {
        top: [xBaseVb + signVb * taperVb, 0],
        mid: [xBaseVb, 50],
        bottom: [xBaseVb + signVb * taperVb, 100],
      };
    case 'inward':
      return {
        top: [xBaseVb, 0],
        mid: [xBaseVb + signVb * taperVb, 50],
        bottom: [xBaseVb, 100],
      };
    default:
      throw unknownEnd(mode);
  }
}

function unknownEnd(mode: unknown): RangeError {
  return new RangeError(`A ribbon end is 'inward', 'outward', or 'flat', not ${JSON.stringify(mode)}.`);
}

function sideInsetCss(mode: BadgeRibbonEnd, t: number): number {
  switch (mode) {
    case 'flat':    return 4;
    case 'outward': return Math.round(t * 0.7);
    case 'inward':  return Math.round(t * 0.8);
    default:        throw unknownEnd(mode);
  }
}

const Ribbon: BaseModule<BadgeRibbonBaseParams> = {
  build: (params, boxW, boxH) => {
    const cfg = withDefaults(DEFAULTS, params);
    const taperCss = clampParam(cfg.taperWidth, 0, boxW / 2, DEFAULTS.taperWidth);
    // Convert CSS px taper into viewBox-x units so the rendered pointer
    // is the same CSS-px depth regardless of badge width.
    const taperVb = boxW > 0 ? (taperCss / boxW) * 100 : 0;
    const l = sidePoints(cfg.left, 0, 1, taperVb);
    const r = sidePoints(cfg.right, 100, -1, taperVb);
    const verts: [number, number][] = [l.top];
    verts.push(r.top);
    if (r.mid) verts.push(r.mid);
    verts.push(r.bottom);
    verts.push(l.bottom);
    if (l.mid) verts.push(l.mid);
    return polygonSampler(verts, boxW, boxH);
  },
  insets: (params) => {
    const cfg = withDefaults(DEFAULTS, params);
    const taperCss = clampParam(cfg.taperWidth, 0, Infinity, DEFAULTS.taperWidth);
    return {
      top: 0,
      right: sideInsetCss(cfg.right, taperCss),
      bottom: 0,
      left: sideInsetCss(cfg.left, taperCss),
    };
  },
  defaults: DEFAULTS,
  fitsContent: true,
};

export default Ribbon;
