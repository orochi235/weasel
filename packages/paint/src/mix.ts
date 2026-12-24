import { interpolateSrgbSplit, type ColorSpace } from './colorSpaces';
import type { HueInterpolation } from './hue';
import { lerp } from './scalar';

/** {@link mixRgba} by how far along from `a` to `b` it is, `u`: the one blend every mix, ramp, and gradient runs. */
export function blendRgba(
  a: readonly [number, number, number, number], b: readonly [number, number, number, number], u: number, space: ColorSpace, hue: HueInterpolation,
): [number, number, number, number] {
  const alpha = lerp(a[3], b[3], u);
  if (alpha === 0) return [0, 0, 0, 0];
  // Premultiplying each side and dividing by the mixed alpha is a plain lerp at this parameter.
  const t = (b[3] * u) / alpha;
  const [r, g, bl] = interpolateSrgbSplit([a[0], a[1], a[2]], [b[0], b[1], b[2]], t, u, space, hue);
  return [r, g, bl, alpha];
}

/**
 * `color-mix(in <space>, a p%, b)` for two 0..1 sRGBA colors, `p` as 0..1. The
 * channels mix premultiplied by alpha, as CSS does, so a transparent side lends
 * the result its opacity and none of its color; a polar space's hue is not
 * premultiplied, as in CSS. Out-of-gamut results come back chroma-clipped.
 */
export function mixRgba(
  a: readonly [number, number, number, number],
  b: readonly [number, number, number, number],
  p: number,
  space: ColorSpace = 'oklch',
  hue: HueInterpolation = 'shorter',
): [number, number, number, number] {
  return blendRgba(a, b, 1 - p, space, hue);
}

/** {@link mixRgba} in OKLab. */
export function mixOklab(a: readonly [number, number, number, number], b: readonly [number, number, number, number], p: number): [number, number, number, number] {
  return mixRgba(a, b, p, 'oklab');
}

/**
 * The weighted mix of any number of 0..1 sRGBA colors, premultiplied as
 * {@link mixRgba} mixes two. Weights need not sum to 1; a color weighing
 * nothing contributes nothing, so a list weighing nothing in all mixes to
 * transparent. Throws on an empty list.
 */
export function mixRgbaWeighted(
  members: readonly { readonly color: readonly [number, number, number, number]; readonly weight: number }[],
  space: ColorSpace = 'oklch',
  hue: HueInterpolation = 'shorter',
): [number, number, number, number] {
  if (members.length === 0) throw new Error('mixRgbaWeighted: no colors');
  let mixed: [number, number, number, number] = [...members[0]!.color];
  let total = members[0]!.weight;
  for (const { color, weight } of members.slice(1)) {
    total += weight;
    if (total > 0) mixed = mixRgba(color, mixed, weight / total, space, hue);
  }
  return total > 0 ? mixed : [0, 0, 0, 0];
}
