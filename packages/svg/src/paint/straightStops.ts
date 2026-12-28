/**
 * SVG blends a stop's color and its opacity each on its own, where the kit weighs each color by its alpha, so a span
 * whose ends differ in both is drawn alike by the two only with stops added along it. The writer adds them and marks
 * them, so a reader of the kit's own file gets the stops it began with.
 */
import type { GradStop } from '@weasel-js/core';
import { lerp } from '@weasel-js/geom';
import {
  lendColor, parseColor, plainSamples, rgbaToHex, straightBlend, straightSamples, tryParseColor, type ColorSpace, type StopBlend,
} from '@weasel-js/paint';
import type { WrittenRamp } from './writtenRamp';

type Rgba = readonly [number, number, number, number];

/** A stop as a file holds it. */
export interface WrittenStop extends GradStop {
  /** It is there for SVG's blend alone. */
  readonly added?: boolean;
  /** The color the kit's stop has, where `color` is one that suits SVG's blend. */
  readonly kitColor?: string;
}

const opaqueHex = ([r, g, b]: Rgba): string => rgbaToHex([r, g, b, 1]);

/** The two colors of a span the kit and SVG draw differently, or `null` for one they draw alike or whose colors only
 *  CSS can read. */
function unlike(from: GradStop, to: GradStop): [from: Rgba, to: Rgba] | null {
  if (to.offset <= from.offset) return null;
  const a = tryParseColor(from.color), b = tryParseColor(to.color);
  return a && b && a[3] !== b[3] && opaqueHex(a) !== opaqueHex(b) ? [a, b] : null;
}

/** What SVG draws between two colors once each is written in hex, and a transparent one is lent the other's. */
const writtenBlend = (space: ColorSpace): StopBlend => (from, to) => {
  const [a, b] = lendColor(parseColor(rgbaToHex(from)), parseColor(rgbaToHex(to)));
  return straightBlend(space)(a, b);
};

/** The way between two stops as SVG is given it: the colors it leaves and reaches them in, `undefined` where that does
 *  not show, and what goes between. */
interface Span {
  readonly start?: string;
  readonly end?: string;
  readonly between: readonly WrittenStop[];
}

const isClear = ({ color }: GradStop): boolean => tryParseColor(color)?.[3] === 0;

function spanBetween(from: GradStop | undefined, to: GradStop | undefined, space: ColorSpace): Span {
  if (!from || !to || from.offset === to.offset || (isClear(from) && isClear(to))) return { between: [] };
  if (!unlike(from, to)) return { start: from.color, end: to.color, between: [] };
  const samples = plainSamples({ interpolate: space, stops: [from, to] }, writtenBlend(space), [from.offset, to.offset], 1);
  // Each sample's color on its way in, then its color on its way out.
  const colors = samples.map(({ before, after }) => [before, after]);
  for (let i = 1; i < colors.length; i++) [colors[i - 1]![1], colors[i]![0]] = lendColor(colors[i - 1]![1]!, colors[i]![0]!);
  const between: WrittenStop[] = [];
  const add = (i: number, side: 0 | 1): void => {
    const [offset, color] = [samples[i]!.t, rgbaToHex(colors[i]![side]!)];
    const last = between.at(-1);
    if (last?.offset !== offset || last.color !== color) between.push({ offset, color, added: true });
  };
  for (let i = 1; i < samples.length - 1; i++) {
    add(i, 0);
    add(i, 1);
  }
  // A color that is seen goes out as written; one that is not wears its neighbor's.
  return {
    start: isClear(from) ? rgbaToHex(colors[0]![1]!) : from.color,
    end: isClear(to) ? rgbaToHex(colors.at(-1)![0]!) : to.color,
    between,
  };
}

/** `ramp`, which the kit blends, with the stops SVG needs to draw it alike, each marked; the same one where it needs none.
 *  A blend SVG has no name for stays as it is, drawn there in sRGB. */
export function straightened(ramp: WrittenRamp): WrittenRamp {
  const { stops, interpolate } = ramp;
  if (interpolate !== 'rgb' && interpolate !== 'srgb-linear') return ramp;
  if (!stops.some((to, i) => i > 0 && unlike(stops[i - 1]!, to))) return ramp;
  const spans = [undefined, ...stops].map((from, i) => spanBetween(from, stops[i], interpolate));
  const out = stops.flatMap((stop, i): WrittenStop[] => {
    const [into, leaving] = [spans[i]!, spans[i + 1]!];
    const color = into.end ?? leaving.start ?? stop.color;
    const last = leaving.start ?? color;
    return [
      ...into.between,
      color === stop.color ? stop : { ...stop, color, kitColor: stop.color },
      ...(last === color ? [] : [{ offset: stop.offset, color: last, added: true }]),
    ];
  });
  return { ...ramp, stops: out, straight: true };
}

/** The kit's own stops of a ramp {@link straightened} wrote. */
export function kitStops(stops: readonly WrittenStop[]): GradStop[] {
  return stops.filter(({ added }) => !added).map(({ added: _, kitColor, ...stop }) => (kitColor === undefined ? stop : { ...stop, color: kitColor }));
}

/** `stops` as SVG blends them, as stops the kit draws alike in `space`. A `wzl:ease` is one only the kit draws, so the way into
 *  such a stop is the kit's already. */
export function stopsOfStraight(stops: readonly WrittenStop[], space: ColorSpace): GradStop[] {
  return stops.flatMap(({ added: _, kitColor: _color, ...stop }, i) => {
    const from = stops[i - 1];
    const colors = from && stop.ease === undefined ? unlike(from, stop) : null;
    if (!from || !colors) return [stop];
    const between = straightSamples(...colors, space).slice(1, -1);
    return [...between.map(({ t, before }) => ({ offset: lerp(from.offset, stop.offset, t), color: rgbaToHex(before) })), stop];
  });
}
