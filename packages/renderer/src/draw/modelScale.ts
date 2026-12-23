import type { GlMat3 } from '@weasel-js/geom';

/**
 * Uniform scale the model matrix applies, as the geometric mean of its two
 * axis lengths, so a non-uniform scale answers with something between the
 * two. Being one glyph-size late or early only changes which of two correct
 * renderings is used.
 */
export function modelScale(m: GlMat3, scaleX = 1, scaleY = 1): number {
  const sx = Math.hypot(m[0] * scaleX, m[1] * scaleY);
  const sy = Math.hypot(m[3] * scaleX, m[4] * scaleY);
  return Math.sqrt(sx * sy) || 1;
}
