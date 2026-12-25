import { placeStops, sampler, type RampStop } from '@msb235/blits';
import { tryParseColor } from './color';
import { isPolar, type ColorSpace } from './colorSpaces';
import type { HueInterpolation } from './hue';
import { blendRgba } from './mix';
import { rampBlend, rampStops, type ColorRamp } from './ramp';
import { hexBlend, hexSamples, plainSamples } from './plainStops';
import { easeBreaks, percent, RAMP_SAMPLES, rampSamples, segmentStops, spanSteps, type RampSample } from './rampSamples';
import { clamp01, lerp } from './scalar';

type Placed = RampStop<{ readonly color: string }> & { readonly at: number };

const methodOf = (space: ColorSpace, hue: HueInterpolation): string =>
  `in ${space === 'rgb' ? 'srgb' : space}${isPolar(space) && hue === 'longer' ? ' longer hue' : ''}`;

/** Whether CSS blends the way into `to` otherwise than `colorSampler` does: it has no easing, and going the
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

/** The way between two stops, eased, as samples a plain blend in `space` draws alike: hex, or, where either color is one
 *  only CSS can read, a `color-mix()` at even steps and at the easing's own turns. */
function segmentSamples(from: Placed, to: Placed, space: ColorSpace, hue: HueInterpolation): RampSample[] {
  const a = from.value.color, b = to.value.color, { ease } = to;
  if (tryParseColor(a) !== null && tryParseColor(b) !== null) {
    const segment: ColorRamp = { stops: [{ offset: 0, color: a }, { offset: 1, color: b, ease }], interpolate: space, hue };
    return hexSamples(plainSamples(segment, hexBlend(space), [0, 1], spanSteps(to.at - from.at)));
  }
  const share = sampler({ stops: [{ at: 0, value: 0 }, { at: 1, value: 1, ease }] }, lerp);
  return rampSamples((f) => `color-mix(${methodOf(space, hue)}, ${a} ${percent(1 - clamp01(share(f)))}, ${b})`, RAMP_SAMPLES, [0, ...easeBreaks(ease), 1]);
}

/** Every segment of `stops` as colors a plain blend runs through as `colorSampler` reads them. */
function sampledStops(stops: readonly Placed[], space: ColorSpace, hue: HueInterpolation): string[] {
  return stops.flatMap((stop, i) => {
    const own = `${stop.value.color} ${percent(stop.at)}`;
    const next = stops[i + 1];
    if (next === undefined || next.at === stop.at) return [own];
    return [own, ...segmentStops(segmentSamples(stop, next, space, hue)).map(({ f, color }) => `${color} ${percent(lerp(stop.at, next.at, f))}`)];
  });
}

/**
 * `ramp` as a CSS `linear-gradient` running low to high toward `to`, or `undefined` where it has no stops. The browser
 * does the blending, so a `var()` color follows its theme. A ramp CSS cannot blend, as one with an `ease` in it, is
 * written as many stops along each segment, and a color among them that only CSS can read is mixed by `color-mix()`.
 * Going the longer way between two colors of one hue, `colorSampler` stays put where CSS goes a full turn, so such a
 * ramp is written sampled; a `var()` whose hue cannot be read here still gets CSS's full turn beside a different color.
 */
export function colorRampCss(ramp: ColorRamp, to: 'right' | 'left' | 'top' | 'bottom' = 'right'): string | undefined {
  const { space, hue } = rampBlend(ramp);
  const given = rampStops(ramp.stops, (color) => ({ color }));
  if (given.length === 0) return undefined;
  // A lone color fills the strip, so it has no hue to go the long way around; nor has one color written at every
  // stop, though only CSS can read it, and however it is eased.
  const plain = (stops: readonly string[]): string => `linear-gradient(${methodOf(space, 'shorter')} to ${to}, ${stops.join(', ')})`;
  const first = given[0].value.color;
  if (given.every(({ value }) => value.color === first)) return plain([first, first]);
  const stops = placeStops(given);
  if (stops.some((stop, i) => i > 0 && blendsUnlikeCss(stops[i - 1], stop, space, hue))) return plain(sampledStops(stops, space, hue));
  // CSS reads its stops as listed, so ones that were not in order are written with every place.
  const inOrder = stops.every((stop, i) => stop.value === given[i].value);
  const list = stops.map(({ value, at }, i) => (inOrder && given[i].at === undefined ? value.color : `${value.color} ${percent(at)}`));
  return `linear-gradient(${methodOf(space, hue)} to ${to}, ${list.join(', ')})`;
}
