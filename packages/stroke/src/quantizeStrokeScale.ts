/** Screen-pixel bound on how far a quantized `{ px }` ribbon's width may
 *  drift from the width asked for: each edge moves at most half of it. */
export const PX_WIDTH_TOLERANCE = 1 / 8;

/**
 * `scale` snapped to a log-spaced grid, for resolving a `{ px }` width against.
 * Resolving against the raw scale gives a continuous zoom a new cache key every
 * frame. The grid is fine enough that the resolved ribbon stays within
 * `PX_WIDTH_TOLERANCE` screen pixels of `px`, so it is coarser for thin
 * strokes, and powers of two land on it exactly.
 */
export function quantizeStrokeScale(px: number, scale: number): number {
  if (!(px > 0) || !(scale > 0) || !Number.isFinite(scale)) return scale;
  const stepsPerOctave = Math.ceil(Math.LN2 / (2 * Math.log1p(PX_WIDTH_TOLERANCE / px)));
  return 2 ** (Math.round(Math.log2(scale) * stepsPerOctave) / stepsPerOctave);
}

/** The most screen pixels a `{ px }` length of `px` is drawn at under a view of `scale`: the snapped scale's, or the
 *  length itself, which an export draws. */
export function drawnPxAt(px: number, scale: number): number {
  const snapped = quantizeStrokeScale(px, scale);
  return snapped > 0 ? px * Math.max(1, scale / snapped) : px;
}
