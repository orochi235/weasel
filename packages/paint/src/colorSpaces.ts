import { lerpHueDeg, wrapDeg, type HueInterpolation } from './hue';
import { clamp01, lerp } from './scalar';
import { byteHex, hexToRgbBytes } from './hex';
import { hslToSrgb, srgbToHsl } from './hsl';
import { clipToGamut } from './gamut';
import { linearSrgbToOklab } from './oklab';
import { shortArc } from './shortArc';

export { linearSrgbToOklab, oklabToLinearSrgb } from './oklab';

const SRGB_TO_LINEAR: Float64Array = (() => {
  const lut = new Float64Array(256);
  for (let i = 0; i < 256; i++) {
    const c = i / 255;
    lut[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
  return lut;
})();

function linearToSrgbByte(c: number): number {
  if (c <= 0) return 0;
  if (c >= 1) return 255;
  const v = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(v * 255);
}

/** 0..1 float channel to the 8-bit index the LUTs are cut for. Rounds and
 *  clamps; `& 0xff` would truncate, and wrap anything out of range. */
const f2u = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255)));

/**
 * Convert a 0..1 float sRGB triple to OKLab — the renderer's own color space,
 * and what a caller holding a `parseColor` result has. Rounds into the u8
 * grid the way every other float→u8 crossing in this file does, rather than
 * leaving each caller to pick a convention.
 */
export function srgbFloatToOklab(r: number, g: number, b: number): [number, number, number] {
  return srgbU8ToOklab(f2u(r), f2u(g), f2u(b));
}

/** Convert an 8-bit sRGB triple to OKLab. Channels are indices into a 256-entry
 *  LUT: pass integers, or `srgbFloatToOklab` for 0..1 floats. */
export function srgbU8ToOklab(r: number, g: number, b: number): [number, number, number] {
  return linearSrgbToOklab(SRGB_TO_LINEAR[r & 0xff], SRGB_TO_LINEAR[g & 0xff], SRGB_TO_LINEAR[b & 0xff]);
}

/** Convert OKLab back to an 8-bit sRGB triple, clamped into gamut. */
export function oklabToSrgbU8(L: number, A: number, B: number): [number, number, number] {
  const [rl, gl, bl] = clipToGamut(L, A, B);
  return [linearToSrgbByte(rl), linearToSrgbByte(gl), linearToSrgbByte(bl)];
}

/** Blend two OKLab colors, component by component, `t` of the way from `from` to `to`. Perceptually even,
 *  and it does not pass through the muddy midpoints an sRGB blend produces between complementary hues. */
export function lerpOklab(
  from: readonly [number, number, number],
  to: readonly [number, number, number],
  t: number,
): [number, number, number] {
  return [
    lerp(from[0], to[0], t),
    lerp(from[1], to[1], t),
    lerp(from[2], to[2], t),
  ];
}

/** Convert OKLab (L, a, b) to OKLCh (L, C, h). h is in radians, range [-π, π]. */
export function oklabToOklch(L: number, A: number, B: number): [number, number, number] {
  const C = Math.hypot(A, B);
  const h = Math.atan2(B, A);
  return [L, C, h];
}

/** Convert OKLCh (L, C, h) to OKLab (L, a, b). h is in radians. */
export function oklchToOklab(L: number, C: number, h: number): [number, number, number] {
  return [L, C * Math.cos(h), C * Math.sin(h)];
}

/** Lerp OKLCh values with shortest-arc hue interpolation. Lightness and
 *  chroma lerp linearly. When chroma is near zero on either endpoint, hue
 *  is taken from the other endpoint (avoids hue snap-from-undefined).
 *  h inputs are in radians. The hue travels `hueT` of its arc, for a
 *  premultiplied blend, whose alpha weights every channel but the hue. */
export function lerpOklch(
  from: readonly [number, number, number],
  to: readonly [number, number, number],
  t: number,
  hueT: number = t,
): [number, number, number] {
  const [L1, C1, h1Raw] = from;
  const [L2, C2, h2Raw] = to;
  // When one endpoint is near-achromatic, take hue from the other endpoint
  // to avoid spurious arc rotation through undefined hue space.
  const h1 = C1 < OKLCH_ACHROMATIC_EPS ? h2Raw : h1Raw;
  const h2 = C2 < OKLCH_ACHROMATIC_EPS ? h1Raw : h2Raw;
  const arc = shortArc(h2 - h1);
  const turn = 2 * Math.PI;
  const wrap = (h: number): number => ((h % turn) + turn) % turn;
  const dh = Math.abs(arc) === Math.PI ? Math.sign(wrap(h2) - wrap(h1)) * Math.PI : arc;
  return [
    lerp(L1, L2, t),
    lerp(C1, C2, t),
    h1 + dh * hueT,
  ];
}

/**
 * The space a color blend runs in. `'rgb'` blends gamma-encoded sRGB channels, which CSS spells `srgb`, and
 * `'srgb-linear'` linear-light ones; `'oklab'` is perceptually even; `'oklch'` and `'hsl'` are polar, so their hue
 * travels around the wheel rather than through it.
 */
export type ColorSpace = 'rgb' | 'srgb-linear' | 'hsl' | 'oklab' | 'oklch';

const POLAR: Readonly<Record<ColorSpace, boolean>> = { rgb: false, 'srgb-linear': false, hsl: true, oklab: false, oklch: true };

/** Every space a blend can run in, in the order a picker lists them. */
export const COLOR_SPACES: readonly ColorSpace[] = Object.keys(POLAR) as ColorSpace[];

/** Whether `value` names a space a blend can run in. Untyped data can hold one that does not, which blends through OKLab. */
export const isColorSpace = (value: unknown): value is ColorSpace => typeof value === 'string' && Object.hasOwn(POLAR, value);

/** Whether a space has a hue, which {@link HueInterpolation} steers. */
export const isPolar = (space: ColorSpace): boolean => isColorSpace(space) && POLAR[space];

/** Lerp a flat RGBA color array `from` toward `to`, both 0..1 floats, the
 *  renderer's color space, and so is the result. Alpha is always linearly
 *  lerped and does not weight the color; the RGB channels blend in `space` as
 *  {@link interpolateSrgb} blends them, along the shorter hue. A polar
 *  space's hue travels `hueT` of its arc. */
export function lerpColorArray(
  from: readonly number[],
  to: readonly number[],
  t: number,
  space: ColorSpace = 'rgb',
  hueT: number = t,
): number[] {
  if (from.length !== to.length) {
    throw new Error(`lerpColorArray: length mismatch (from=${from.length}, to=${to.length})`);
  }
  if (from.length % 4 !== 0) {
    throw new Error(`lerpColorArray: length ${from.length} not divisible by 4`);
  }
  const out = from.map((v, i) => lerp(v, to[i], t));
  if (space === 'rgb') return out;
  for (let k = 0; k < out.length; k += 4) {
    [out[k], out[k + 1], out[k + 2]] = interpolateSrgbSplit(
      [from[k], from[k + 1], from[k + 2]], [to[k], to[k + 1], to[k + 2]], t, hueT, space, 'shorter',
    );
  }
  return out;
}

// ---------------------------------------------------------------------------
// OKLCh in degrees
// ---------------------------------------------------------------------------

/**
 * OKLCh with the hue in **degrees**, and `#rrggbb` on the other side.
 *
 * The helpers above take radians, because that is what the math wants. Every
 * consumer that authors colors — a theme ramp, a palette generator — wants
 * degrees and a hex string, and two packages independently built the same
 * wrapper before this existed.
 */
export interface OklchDeg {
  readonly L: number;
  readonly C: number;
  /** 0..360. */
  readonly H: number;
}

/**
 * OKLCh (hue in degrees) to `#rrggbb`. Over-saturated requests come back at
 * the gamut boundary: `oklabToSrgbU8` clips chroma at constant lightness, which
 * is what lets a caller find a hue's ceiling by asking for far more than exists.
 */
export function oklchDegToHex(L: number, C: number, hueDeg: number): string {
  const [l, a, b] = oklchToOklab(L, C, (hueDeg * Math.PI) / 180);
  const [r, g, bl] = oklabToSrgbU8(l, a, b);
  return `#${byteHex(r)}${byteHex(g)}${byteHex(bl)}`;
}

/** A hex color (`#rgb`, `#rgba`, `#rrggbb`, or `#rrggbbaa`, alpha ignored) to
 *  OKLCh with the hue wrapped into 0..360. Throws on anything else. */
export function hexToOklchDeg(hex: string): OklchDeg {
  const [L, A, B] = srgbU8ToOklab(...hexToRgbBytes(hex));
  const [l, c, h] = oklabToOklch(L, A, B);
  return { L: l, C: c, H: wrapDeg((h * 180) / Math.PI) };
}

// ---------------------------------------------------------------------------
// Float sRGB transfer and interpolation across spaces
// ---------------------------------------------------------------------------

/** sRGB-encoded channel (0..1) to linear light. Unclamped; odd-symmetric
 *  below zero, as CSS `srgb-linear` extends it. */
export function srgbToLinear(c: number): number {
  const a = Math.abs(c);
  const v = a <= 0.04045 ? a / 12.92 : Math.pow((a + 0.055) / 1.055, 2.4);
  return c < 0 ? -v : v;
}

/** Linear-light channel to sRGB encoding (0..1). Unclamped. */
export function linearToSrgb(c: number): number {
  const a = Math.abs(c);
  const v = a <= 0.0031308 ? a * 12.92 : 1.055 * Math.pow(a, 1 / 2.4) - 0.055;
  return c < 0 ? -v : v;
}

const OKLCH_ACHROMATIC_EPS = 1e-4;

type Polar = readonly [radius: number, hueDeg: number, axis: number, hasHue: boolean];

function lerpPolar(a: Polar, b: Polar, t: number, method: HueInterpolation, hueT: number): [number, number, number] {
  const h1 = a[3] ? a[1] : b[1];
  const h2 = b[3] ? b[1] : a[1];
  return [lerp(a[0], b[0], t), lerpHueDeg(h1, h2, hueT, method), lerp(a[2], b[2], t)];
}

type Rgb = readonly [number, number, number];

const lerp3 = (a: Rgb, b: Rgb, t: number): [number, number, number] => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

const linear3 = (c: Rgb): Rgb => [srgbToLinear(c[0]), srgbToLinear(c[1]), srgbToLinear(c[2])];

const srgbToOklabFloat = (c: Rgb): [number, number, number] =>
  linearSrgbToOklab(srgbToLinear(c[0]), srgbToLinear(c[1]), srgbToLinear(c[2]));

/** OKLab to 0..1 sRGB, chroma-clipped into gamut at constant lightness: the one gamut mapping the package uses. */
export function oklabToSrgbClipped(L: number, A: number, B: number): [number, number, number] {
  const [rl, gl, bl] = clipToGamut(L, A, B);
  return [clamp01(linearToSrgb(rl)), clamp01(linearToSrgb(gl)), clamp01(linearToSrgb(bl))];
}

/**
 * Interpolate between two sRGB colors (0..1 floats) in `space`, at `t` in 0..1.
 * Float precision throughout, with no byte round-trip. The result is sRGB;
 * only OKLab and OKLCH blends can leave gamut, and those come back
 * chroma-clipped at constant OKLab lightness.
 *
 * `hue` applies to the polar spaces only. An endpoint with no chroma (OKLCH)
 * or no saturation (HSL) borrows the other endpoint's hue, so a ramp to white
 * or black holds its hue instead of sweeping from red.
 */
export function interpolateSrgb(
  from: readonly [number, number, number],
  to: readonly [number, number, number],
  t: number,
  space: ColorSpace = 'oklch',
  hue: HueInterpolation = 'shorter',
): [number, number, number] {
  return interpolateSrgbSplit(from, to, t, t, space, hue);
}

/** {@link interpolateSrgb} with the hue of a polar space at `hueT` and everything else at `t`, as a premultiplied mix needs. */
export function interpolateSrgbSplit(
  from: Rgb,
  to: Rgb,
  t: number,
  hueT: number,
  space: ColorSpace,
  hue: HueInterpolation,
): [number, number, number] {
  return srgbBlender(from, to, space, hue)(t, hueT);
}

type Rgba = readonly [number, number, number, number];

/** A mesh column's premultiplied color blend in OKLab or OKLCh, mapped to sRGB after both axes have blended. */
export function perceptualColumnBlender(
  corners: readonly [
    readonly [number, number, number, number],
    readonly [number, number, number, number],
    readonly [number, number, number, number],
    readonly [number, number, number, number],
  ],
  space: 'oklab' | 'oklch',
): (u: number) => (v: number) => [number, number, number, number] {
  const rgb = (c: Rgba): Rgb => [c[0], c[1], c[2]];
  if (space === 'oklab') {
    return columnBlender(corners, (c) => srgbToOklabFloat(rgb(c)), lerp3, (lab) => oklabToSrgbClipped(...lab));
  }
  return columnBlender(corners, (c) => toPolarLab(rgb(c)), (a, b, t, hueT): Polar => {
    const [C, H, L] = lerpPolar(a, b, t, 'shorter', hueT);
    return [C, H, L, C >= OKLCH_ACHROMATIC_EPS];
  }, polarLabToSrgb);
}

function columnBlender<T>(
  corners: readonly Rgba[], convert: (c: Rgba) => T,
  mix: (a: T, b: T, t: number, hueT: number) => T, render: (c: T) => [number, number, number],
): (u: number) => (v: number) => [number, number, number, number] {
  const [a, b, c, d] = corners.map(convert);
  const [aa, ba, ca, da] = corners.map((color) => color[3]);
  const share = (t: number, alpha: number, to: number): number => alpha > 0 ? t * to / alpha : t;
  return (u) => {
    const al = lerp(aa, ba, u), ar = lerp(da, ca, u);
    const left = mix(a, b, share(u, al, ba), u), right = mix(d, c, share(u, ar, ca), u);
    return (v) => {
      const alpha = lerp(al, ar, v);
      const [r, g, blue] = render(mix(left, right, share(v, alpha, ar), v));
      return [r, g, blue, alpha];
    };
  };
}

const toPolarLab = (c: Rgb): Polar => {
  const [L, C, h] = oklabToOklch(...srgbToOklabFloat(c));
  return [C, wrapDeg((h * 180) / Math.PI), L, C >= OKLCH_ACHROMATIC_EPS];
};

function polarLabToSrgb([C, H, L]: Rgb | Polar): [number, number, number] {
  return oklabToSrgbClipped(...oklchToOklab(L, C, (H * Math.PI) / 180));
}

/** {@link interpolateSrgbSplit} for many places between two colors, which are taken into `space` once. */
export function srgbBlender(from: Rgb, to: Rgb, space: ColorSpace, hue: HueInterpolation): (t: number, hueT: number) => [number, number, number] {
  switch (space) {
    case 'rgb':
      return (t) => lerp3(from, to, t);
    case 'srgb-linear': {
      const a = linear3(from), b = linear3(to);
      return (t) => {
        const [r, g, bl] = lerp3(a, b, t);
        return [linearToSrgb(r), linearToSrgb(g), linearToSrgb(bl)];
      };
    }
    // A space untyped data names that is none of these blends here too, rather than failing in the middle of a frame.
    case 'oklab':
    default: {
      const a = srgbToOklabFloat(from), b = srgbToOklabFloat(to);
      return (t) => {
        const [L, A, B] = lerp3(a, b, t);
        return oklabToSrgbClipped(L, A, B);
      };
    }
    case 'oklch': {
      const a = toPolarLab(from), b = toPolarLab(to);
      return (t, hueT) => polarLabToSrgb(lerpPolar(a, b, t, hue, hueT));
    }
    case 'hsl': {
      const polar = (c: Rgb): Polar => {
        const [h, s, l] = srgbToHsl(c[0], c[1], c[2]);
        return [s, h, l, Math.max(...c) - Math.min(...c) > 4 * Number.EPSILON];
      };
      const a = polar(from), b = polar(to);
      return (t, hueT) => {
        const [s, h, l] = lerpPolar(a, b, t, hue, hueT);
        return hslToSrgb(h, s, l);
      };
    }
  }
}
