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

/**
 * The most and least `m` stretches a length, by direction: its two singular values. `scaleX` and `scaleY` are the
 * device pixels to a unit of its x and y, for an answer in device pixels.
 */
export function stretchOf(m: ArrayLike<number>, scaleX = 1, scaleY = 1): { most: number; least: number } {
  const a = m[0] * scaleX, b = m[1] * scaleY, c = m[3] * scaleX, d = m[4] * scaleY;
  const det = Math.abs(a * d - b * c);
  const sum = a * a + b * b + c * c + d * d;
  const most = Math.sqrt((sum + Math.sqrt(Math.max(0, sum * sum - 4 * det * det))) / 2);
  return { most, least: most > 0 ? det / most : 0 };
}
