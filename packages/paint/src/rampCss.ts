import { placeStops, sampler, type RampStop } from '@msb235/blits';
import { rgbaToHex, tryParseColor } from './color';
import { isColorSpace, isPolar, type ColorSpace } from './colorSpaces';
import type { HueInterpolation } from './hue';
import { blendRgba } from './mix';
import { colorSampler, rampStops, type ColorRamp } from './ramp';
import { segmentSamples } from './rampSamples';
import { clamp01, lerp } from './scalar';

type Placed = RampStop<{ readonly color: string }> & { readonly at: number };

/** A fraction as a CSS percentage, without the last digits a product by 100 leaves. */
const percent = (v: number): string => `${Number((v * 100).toPrecision(12))}%`;

/** A space {@link colorSampler} does not know blends through OKLab there, so that is what CSS is told. */
const cssSpace = (space: ColorSpace): string => (space === 'rgb' ? 'srgb' : isColorSpace(space) ? space : 'oklab');

const methodOf = (space: ColorSpace, hue: HueInterpolation): string =>
  `in ${cssSpace(space)}${isPolar(space) && hue === 'longer' ? ' longer hue' : ''}`;

/** Whether CSS blends the way into `to` otherwise than {@link colorSampler} does: it has no easing, and going the
 *  longer way between two colors of one hue, or of none, it takes a full turn where `lerpHueDeg` stays put. */
function blendsUnlikeCss(from: Placed, to: Placed, space: ColorSpace, hue: HueInterpolation): boolean {
  if (from.at === to.at) return false;
  if (to.ease !== undefined) return true;
  if (!isPolar(space) || hue !== 'longer') return false;
  const a = tryParseColor(from.value.color), b = tryParseColor(to.value.color);
  if (a === null || b === null) return false;
  // Halfway along, the two arcs meet only where both are no arc at all.
  const [long, short] = [hue, 'shorter' as const].map((way) => blendRgba(a, b, 0.5, space, way));
  return long.every((v, i) => v === short[i]);
}

/** A reader of the colors between two stops, `f` of the way across, eased: hex, or a `color-mix()` where either
 *  color is one only CSS can read. */
function segmentColor(from: Placed, to: Placed, space: ColorSpace, hue: HueInterpolation): (f: number) => string {
  const a = from.value.color, b = to.value.color, { ease } = to;
  if (tryParseColor(a) !== null && tryParseColor(b) !== null) {
    const at = colorSampler({ stops: [{ offset: 0, color: a }, { offset: 1, color: b, ease }], interpolate: space, hue });
    return (f) => rgbaToHex(at(f));
  }
  const share = sampler({ stops: [{ at: 0, value: 0 }, { at: 1, value: 1, ease }] }, lerp);
  return (f) => `color-mix(${methodOf(space, hue)}, ${a} ${percent(1 - clamp01(share(f)))}, ${b})`;
}

/** Every segment of `stops` as colors within a few 8-bit levels of what {@link colorSampler} reads all along, short of
 *  an easing that overshoots so steeply that a channel reaches its limit well between two of them. */
function sampledStops(stops: readonly Placed[], space: ColorSpace, hue: HueInterpolation): string[] {
  return stops.flatMap((stop, i) => {
    const own = `${stop.value.color} ${percent(stop.at)}`;
    const next = stops[i + 1];
    if (next === undefined || next.at === stop.at) return [own];
    const between = segmentSamples(segmentColor(stop, next, space, hue), [next.ease]);
    return [own, ...between.map(({ f, color }) => `${color} ${percent(lerp(stop.at, next.at, f))}`)];
  });
}

/**
 * `ramp` as a CSS `linear-gradient` running low to high toward `to`, or `undefined` where it has no stops. The browser
 * does the blending, so a `var()` color follows its theme. A ramp CSS cannot blend, as one with an `ease` in it, is
 * written as many stops along each segment, and a color among them that only CSS can read is mixed by `color-mix()`.
 */
export function colorRampCss(ramp: ColorRamp, to: 'right' | 'left' | 'top' | 'bottom' = 'right'): string | undefined {
  const { interpolate: space = 'rgb', hue = 'shorter' } = ramp;
  const given = rampStops(ramp.stops, (color) => ({ color }));
  if (given.length === 0) return undefined;
  // A lone color fills the strip, so it has no hue to go the long way around.
  const plain = (stops: readonly string[]): string => `linear-gradient(${methodOf(space, 'shorter')} to ${to}, ${stops.join(', ')})`;
  if (given.length === 1) return plain([given[0].value.color, given[0].value.color]);
  const stops = placeStops(given);
  if (stops.some((stop, i) => i > 0 && blendsUnlikeCss(stops[i - 1], stop, space, hue))) return plain(sampledStops(stops, space, hue));
  // CSS reads its stops as listed, so ones that were not in order are written with every place.
  const inOrder = stops.every((stop, i) => stop.value === given[i].value);
  const list = stops.map(({ value, at }, i) => (inOrder && given[i].at === undefined ? value.color : `${value.color} ${percent(at)}`));
  return `linear-gradient(${methodOf(space, hue)} to ${to}, ${list.join(', ')})`;
}
