/** What a radial or conic gradient's `transform` does to the space its center and its radius or angle are in. */
import type { GradientPaint, PatternTransform } from '@weasel-js/paint';
import { invert, isNonUniform, mat3, type GlMat3 } from '@weasel-js/geom';

/** A gradient that holds a `transform`. */
export type ShapedGradient = Exclude<GradientPaint, { kind: 'linear-gradient' }>;

/** `fill` with its shape mapped through `m` about its center, its center, radius, and angle as they are. A `transform`
 *  that comes to nothing is left off: one that only turns or mirrors a radial gradient, or only scales a conic one. */
export function shapeThrough<T extends ShapedGradient>(fill: T, m: PatternTransform): T {
  const { transform: own, ...rest } = fill;
  const [a, b, c, d] = own ?? [1, 0, 0, 1];
  const transform: PatternTransform = [
    m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d,
  ];
  return (showsNothing(fill.kind, transform) ? rest : { ...rest, transform }) as T;
}

function showsNothing(kind: ShapedGradient['kind'], [a, b, c, d]: PatternTransform): boolean {
  if (isNonUniform([a, b, c, d, 0, 0])) return false;
  // A conic gradient's own scale never shows; a radial one's would be its radius.
  if (kind === 'conic-gradient') return a > 0 && d > 0 && Math.abs(b) <= 1e-4 * a;
  return Math.abs(Math.hypot(a, b) - 1) <= 1e-4;
}

/** `about`, a map into coordinates measured from a gradient's center, taken on into those its radius or angle is
 *  stated in, before `transform`. `null` where `transform` has no inverse, and the gradient draws nothing. */
export function beforeTransform(about: GlMat3, transform: PatternTransform | undefined): GlMat3 | null {
  if (transform === undefined) return about;
  const back = invert([transform[0], transform[1], transform[2], transform[3], 0, 0]);
  return back && mat3.multiply(mat3.fromAffine(back), about);
}
