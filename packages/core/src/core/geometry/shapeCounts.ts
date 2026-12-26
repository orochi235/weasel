import { clamp } from '@weasel-js/geom';

/** The range of a polygon's side count and a star's point count. */
export const SHAPE_COUNT_RANGE = { min: 3, max: 32 } as const;

/** The range of a star's `innerRadiusRatio`. */
export const STAR_RATIO_RANGE = { min: 0.01, max: 1 } as const;

/** What a polygon or star is drawn with where its data names no count or ratio: the insert params form's defaults. */
export const SHAPE_DEFAULTS = { sides: 6, points: 5, innerRadiusRatio: 0.5 } as const;

/** `v` rounded and held in {@link SHAPE_COUNT_RANGE}. */
export const clampShapeCount = (v: number): number => clamp(Math.round(v), SHAPE_COUNT_RANGE.min, SHAPE_COUNT_RANGE.max);

/** The side or point count a polygon or star is drawn with for a declared `v`: rounded and held in
 *  {@link SHAPE_COUNT_RANGE}, and `fallback` where `v` is absent or not a number. */
export function shapeCountFor(v: number | undefined, fallback: number): number {
  return typeof v === 'number' && !Number.isNaN(v) ? clampShapeCount(v) : fallback;
}
