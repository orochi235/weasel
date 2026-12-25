import { srgbBlender, type ColorSpace } from './colorSpaces';
import type { HueInterpolation } from './hue';
import { lerp } from './scalar';

type Rgba = readonly [number, number, number, number];

/** {@link mixRgba} by how far along from `a` to `b` it is, `u`: the one blend every mix, ramp, and gradient runs. */
export function blendRgba(a: Rgba, b: Rgba, u: number, space: ColorSpace, hue: HueInterpolation): [number, number, number, number] {
  return rgbaBlender(a, b, space, hue)(u);
}

/** {@link blendRgba} for many places between two colors. Each answer is an array of its own. */
export function rgbaBlender(a: Rgba, b: Rgba, space: ColorSpace, hue: HueInterpolation): (u: number) => [number, number, number, number] {
  const blend = srgbBlender([a[0], a[1], a[2]], [b[0], b[1], b[2]], space, hue);
  return (u) => {
    const alpha = lerp(a[3], b[3], u);
    if (alpha === 0) return [0, 0, 0, 0];
    // Premultiplying each side and dividing by the mixed alpha is a plain lerp at this parameter.
    const rgb = blend((b[3] * u) / alpha, u);
    return [rgb[0], rgb[1], rgb[2], alpha];
  };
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
  // Left out before reducing: a member weighing nothing would seed the mix, or meet a clear one at a share of 0,
  // and either way take a clear color's hue with it.
  const weighed = members.filter(({ weight }) => weight !== 0);
  if (weighed.length === 0) return [0, 0, 0, 0];
  let mixed: [number, number, number, number] = [...weighed[0]!.color];
  let total = weighed[0]!.weight;
  for (const { color, weight } of weighed.slice(1)) {
    total += weight;
    if (total > 0) mixed = mixRgba(color, mixed, weight / total, space, hue);
  }
  return total > 0 ? mixed : [0, 0, 0, 0];
}

/** `t` of the way from `a` to `b` through `space`, along the shorter hue. Where the mix is clear its color still
 *  travels, so a clear red stays red rather than turning black. */
export function mixColor(a: Rgba, b: Rgba, t: number, space: ColorSpace = 'oklab'): [number, number, number, number] {
  const mixed = blendRgba(a, b, t, space, 'shorter');
  if (mixed[3] > 0) return mixed;
  const [r, g, bl] = blendRgba([a[0], a[1], a[2], 1], [b[0], b[1], b[2], 1], t, space, 'shorter');
  return [r, g, bl, 0];
}
