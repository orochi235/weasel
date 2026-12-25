import type { ShapeModule, ShapeComposeSpec } from '../types';
import { clampParam, withDefaults } from './params';

/** What `shapeParams` takes on a `house` badge. */
export interface BadgeHouseShapeParams {
  eaveY?: number;
  /** How far the peak rises above the eave, at most to the top of the box. */
  peakHeight?: number;
  roofOverhang?: number;
}

const DEFAULTS: Required<BadgeHouseShapeParams> = { eaveY: 32, peakHeight: 32, roofOverhang: 0 };

const House: ShapeModule<BadgeHouseShapeParams> = {
  compose: (params): ShapeComposeSpec => {
    const cfg = withDefaults(DEFAULTS, params);
    const ey = clampParam(cfg.eaveY, 2, 95, DEFAULTS.eaveY);
    const peakY = ey - clampParam(cfg.peakHeight, 0, ey, DEFAULTS.peakHeight);
    const ov = clampParam(cfg.roofOverhang, 0, 12, DEFAULTS.roofOverhang);
    // A roof with no rise has no thickness: its eaves would run out along the eave line and back.
    const vertices: [number, number][] = peakY === ey
      ? [[0, ey], [100, ey], [100, 100], [0, 100]]
      : [[50, peakY], [100 + ov, ey], [100, ey], [100, 100], [0, 100], [0, ey], [-ov, ey]];
    return { base: 'polygon', baseParams: { vertices } };
  },
  insets: { top: 10, right: 4, bottom: 0, left: 4 },
  stretches: true,
  defaults: DEFAULTS,
};

export default House;
