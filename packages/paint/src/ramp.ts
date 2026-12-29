import { placeStops, sampler, type RampStop } from '@msb235/blits';
import { chromaAt, type ChromaCurve } from './chromaCurve';
import { hexToRgba, parseColor, rgbaToHex } from './color';
import { hexToOklchDeg, interpolateSrgb, isColorSpace, oklchDegToHex, type ColorSpace } from './colorSpaces';
import { easeKey, plainEase } from './ease';
import type { HueInterpolation } from './hue';
import { rgbaBlender } from './mix';
import type { GradStop } from './paint';
import { clamp01 } from './scalar';

/**
 * How {@link rampColor} and {@link colorRamp} travel between two endpoints.
 *
 * What each space interpolates:
 *
 * | `space`         | components lerped            | hue                  |
 * | --------------- | ---------------------------- | -------------------- |
 * | `'oklch'`       | L, C, H                      | around the wheel     |
 * | `'hsl'`         | H, S, L                      | around the wheel     |
 * | `'oklab'`       | L, a, b                      | through the wheel    |
 * | `'rgb'`         | gamma-encoded R, G, B        | through the wheel    |
 * | `'srgb-linear'` | linear-light R, G, B         | through the wheel    |
 *
 * A lightness ramp is two endpoints that differ in lightness, and a hue ramp
 * two that differ in hue: the polar spaces keep chroma or saturation fixed
 * while they move, and the others cut a straight line between the two colors,
 * which for a hue ramp passes through gray.
 *
 * `chroma` is an OKLCH envelope in every space, since {@link ChromaCurve}'s
 * numbers are OKLCH chroma over OKLCH lightness. It runs after the
 * interpolation: each sample keeps its lightness and hue, and its chroma is
 * replaced with the curve's value at that lightness. A sample left with no
 * hue (a gray midpoint) takes the hue an OKLCH ramp would have had there.
 */
export interface ColorRampOptions {
  /** Default `'oklch'`. */
  space?: ColorSpace;
  /** Polar spaces only. Default `'shorter'`. */
  hue?: HueInterpolation;
  chroma?: ChromaCurve;
}

/**
 * Colors along a line, blended between neighbors: what a gradient paint is, less its geometry, and what a scale or a
 * heat map shades along. Any gradient `Paint` is one.
 */
export interface ColorRamp {
  /** Any CSS colors, a `var()` included where only CSS draws them. A bare color, or a stop whose `offset` is not
   *  finite, is placed evenly, as CSS places one. */
  readonly stops: readonly (string | GradStop)[];
  /** The space neighbors blend in. Default `'rgb'`. */
  readonly interpolate?: ColorSpace;
  /** Polar spaces only. Default `'shorter'`. */
  readonly hue?: HueInterpolation;
}

type Rgba = readonly [number, number, number, number];

const CLEAR: Rgba = [0, 0, 0, 0];

/** The space and hue direction `ramp` blends in: what it leaves out or holds as `null` is its default, and what untyped
 *  data names that there is none of is what the blend falls back to. */
export function rampBlend({ interpolate, hue }: Pick<ColorRamp, 'interpolate' | 'hue'>): { space: ColorSpace; hue: HueInterpolation } {
  const space = interpolate ?? 'rgb';
  return { space: isColorSpace(space) ? space : 'oklab', hue: hue === 'longer' ? 'longer' : 'shorter' };
}

/** A ramp's stops as a blits ramp takes them, each color read by `read`, and each `ease` in its plain form. An
 *  `offset` that is not finite and an `ease` that cannot be built are left out. */
export function rampStops<T>(stops: ColorRamp['stops'], read: (color: string) => T): RampStop<T>[] {
  return stops.map((stop) => {
    if (typeof stop === 'string') return { value: read(stop) };
    return { value: read(stop.color), ease: plainEase(stop.ease), ...(Number.isFinite(stop.offset) ? { at: stop.offset } : {}) };
  });
}

/** A ramp's stops as a gradient paint holds them: each with a color and a finite `offset`, in order, placed as
 *  {@link colorSampler} places them. */
export function placedStops(stops: ColorRamp['stops']): GradStop[] {
  if (stops.length === 0) return [];
  return placeStops(rampStops(stops, (color) => color)).map(({ at, value, ease }) => ({ offset: at, color: value, ...(ease === undefined ? {} : { ease }) }));
}

/** The places a ramp draws its stops at, in their original storage order. */
export function placedStopOffsets(stops: ColorRamp['stops']): number[] {
  if (stops.length === 0) return [];
  const indexed = rampStops(stops, () => null).map((stop, index) => ({ ...stop, value: index }));
  const offsets = new Map(placeStops(indexed).map(({ at, value }) => [value, at]));
  return stops.map((_, index) => offsets.get(index)!);
}

/**
 * A reader of `ramp`: straight RGBA, 0..1, at a place along it. Neighbors blend premultiplied by alpha, as
 * {@link mixRgba} does, and the color holds flat past either end. Of stops sharing a place, a hard break, the last
 * wins there. Transparent black everywhere for a ramp with no stops.
 *
 * Each color is parsed and each easing resolved here, once. Throws naming a color `parseColor` cannot read, as it
 * cannot a `var()`: {@link colorRampCss} still writes one. An `ease` that cannot be
 * built, which untyped data can hold, is read as none.
 */
export function colorSampler(ramp: ColorRamp): (t: number) => readonly [number, number, number, number] {
  const { stops } = ramp;
  const { space, hue } = rampBlend(ramp);
  if (stops.length === 0) return () => CLEAR;
  // The blend of the span last read, which a run of places along the ramp keeps asking for.
  let a: Rgba | undefined, b: Rgba | undefined;
  let blend: ReturnType<typeof rgbaBlender>;
  return sampler<Rgba>({ stops: rampStops(stops, parseColor) }, (from, to, u) => {
    if (from !== a || to !== b) blend = rgbaBlender(a = from, b = to, space, hue);
    // An easing can take `u` past either stop, and a channel with it.
    const color = blend(u);
    for (let i = 0; i < 4; i++) color[i] = clamp01(color[i]!);
    return color;
  });
}

/** Parts the fields of a key: no color that can be read holds one. */
const SEP = '\0';

/**
 * A string two ramps share only if they blend alike, as a cache of baked ramps needs. A color is keyed as written, so
 * `#f00` and `red` key apart. A stop's `ease` object is read once: changed in place, it keeps the key it had.
 */
export function colorRampKey(ramp: ColorRamp): string {
  // A renderer builds this for every gradient it draws, so it makes a string and no list of parts.
  const { space, hue } = rampBlend(ramp);
  let key = `${space}${SEP}${hue}`;
  for (const stop of ramp.stops) {
    if (typeof stop === 'string') key += `${SEP}${SEP}${stop}${SEP}`;
    // A place that is not finite is no place, as a bare color has none.
    else key += `${SEP}${Number.isFinite(stop.offset) ? stop.offset : ''}${SEP}${stop.color}${SEP}${easeKey(stop.ease)}`;
  }
  return key;
}

/** The color of `ramp` at `t`, as {@link colorSampler} reads it, in hex. For more than one, build the sampler once. */
export function sampleColorRamp(ramp: ColorRamp, t: number): string {
  return rgbaToHex(colorSampler(ramp)(t));
}

const rgb = (hex: string): [number, number, number] => {
  const [r, g, b] = hexToRgba(hex);
  return [r, g, b];
};

/** One sample of a ramp from `from` to `to` (`#rrggbb`), `t` in 0..1. */
export function rampColor(from: string, to: string, t: number, options: ColorRampOptions = {}): string {
  const { space = 'oklch', hue = 'shorter', chroma } = options;
  const a = rgb(from);
  const b = rgb(to);
  const hex = rgbaToHex(interpolateSrgb(a, b, t, space, hue));
  if (!chroma) return hex;
  const s = hexToOklchDeg(hex);
  const H = s.C > 1e-4 ? s.H : hexToOklchDeg(rgbaToHex(interpolateSrgb(a, b, t, 'oklch', hue))).H;
  return oklchDegToHex(s.L, chromaAt(s.L, chroma), H);
}

/** `steps` evenly spaced samples from `from` to `to`, both ends included. A fractional count takes its whole steps. */
export function colorRamp(from: string, to: string, steps: number, options: ColorRampOptions = {}): string[] {
  const n = Math.floor(steps);
  if (!(n > 1)) return n === 1 ? [rampColor(from, to, 0, options)] : [];
  return Array.from({ length: n }, (_, i) => rampColor(from, to, i / (n - 1), options));
}
