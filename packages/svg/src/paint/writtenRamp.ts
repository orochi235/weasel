/** A gradient's ramp as SVG can state it: every stop inside 0..1. */
import type { GradStop } from '@weasel-js/core';
import type { WrittenStop } from './straightStops';
import {
  hexBlend, isPolar, placedStops, plainSamples, rampBlend, rgbaToHex, tryParseColor,
  type ColorRamp, type ColorSpace, type HueInterpolation,
} from '@weasel-js/paint';

/** A gradient's ramp as a file states it: its stops in order and inside 0..1, and its blend by name. */
export interface WrittenRamp {
  readonly stops: readonly WrittenStop[];
  readonly interpolate: ColorSpace;
  readonly hue: HueInterpolation;
  /** Whether its stops say what SVG draws, beside what the kit reads back ({@link straightened}). */
  readonly straight?: boolean;
}

type Blend = Pick<WrittenRamp, 'interpolate' | 'hue'>;
type Warn = (m: string) => void;

const outside = ({ offset }: GradStop): boolean => offset < 0 || offset > 1;

/** Whether the way from `from` to `to` runs past either end of 0..1 and is drawn in part. */
const crosses = (from: GradStop, to: GradStop): boolean => [0, 1].some((end) => from.offset < end && to.offset > end);

/**
 * `ramp` as SVG reads it back into the one the kit paints. SVG clamps an offset to 0..1 and raises one below an
 * earlier stop's, so a span that runs past either end is cut there, and sampled where two plain stops do not draw what
 * is left of it. The rest goes out as it is. A hue going the longer way around is stated for the whole gradient, and
 * half of such a span may go the shorter, so a ramp cut in one is written sampled throughout.
 */
export function writtenRamp(ramp: ColorRamp, onWarn?: Warn): WrittenRamp {
  const { space: interpolate, hue } = rampBlend(ramp);
  const blend = { interpolate, hue };
  const stops = placedStops(ramp.stops);
  if (!stops.some(outside)) return { ...blend, stops };
  const longer = hue === 'longer' && isPolar(interpolate);
  if (longer && stops.some((to, i) => i > 0 && crosses(stops[i - 1]!, to))) {
    return { interpolate, hue: 'shorter', stops: clippedStops(stops, blend, () => true, onWarn) };
  }
  return { ...blend, stops: clippedStops(stops, blend, crosses, onWarn) };
}

/** `stops` inside 0..1, each span `sampled` holds for as the stops {@link spanStops} gives it, and the rest as they are. */
function clippedStops(
  stops: readonly GradStop[], blend: Blend, sampled: (from: GradStop, to: GradStop) => boolean, onWarn?: Warn,
): GradStop[] {
  const out: GradStop[] = [];
  stops.forEach((to, i) => {
    const from = stops[i - 1];
    if (from && from.offset < to.offset && Math.max(0, from.offset) < Math.min(1, to.offset) && sampled(from, to)) {
      const span = spanStops(from, to, blend, onWarn);
      out.push(...(outside(from) ? span : span.slice(1)));
    } else if (!outside(to)) out.push(to);
  });
  // With every stop past one end, the ramp is the nearest one's color.
  if (out.length === 0) out.push(stops[0]!.offset > 1 ? { offset: 1, color: stops[0]!.color } : { offset: 0, color: stops.at(-1)!.color });
  return out;
}

/** The part of the span from `from` to `to` inside 0..1, as stops a plain blend in the same space draws alike. */
function spanStops(from: GradStop, to: GradStop, blend: Blend, onWarn?: Warn): GradStop[] {
  const ends: [number, number] = [Math.max(0, from.offset), Math.min(1, to.offset)];
  const unread = [from, to].find(({ color }) => tryParseColor(color) === null);
  if (unread) {
    if (crosses(from, to)) onWarn?.(`a gradient's blend past its ends cannot be cut there, since its color "${unread.color}" is not known; the nearest stop is moved to the end`);
    return [{ ...from, offset: ends[0] }, { ...to, offset: ends[1] }];
  }
  const bends = to.ease !== undefined || (blend.hue === 'longer' && isPolar(blend.interpolate));
  const samples = plainSamples({ ...blend, stops: [from, to] }, hexBlend(blend.interpolate), ends, bends ? undefined : 1);
  const out: GradStop[] = [];
  samples.forEach(({ t, before, after }, i) => {
    const [left, right] = [rgbaToHex(before), rgbaToHex(after)];
    // An end that is a stop of the ramp's own keeps its color as written.
    const starts = i === 0 && from.offset === t, stops = i === samples.length - 1 && to.offset === t;
    out.push({ offset: t, color: starts ? from.color : stops && left === right ? to.color : left });
    if (left !== right) out.push({ offset: t, color: stops ? to.color : right });
  });
  return out;
}

/** `ramp` as the kit draws it along a line with no length: in the color at its start, where SVG takes the last stop's. */
export function startThroughout(ramp: WrittenRamp): WrittenRamp {
  const start = ramp.stops.filter(({ offset }) => offset === 0).at(-1) ?? ramp.stops[0];
  return start ? { ...ramp, stops: [0, 1].map((offset) => ({ offset, color: start.color })) } : ramp;
}
