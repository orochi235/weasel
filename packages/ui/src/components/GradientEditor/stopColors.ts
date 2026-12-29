import { placedStops, sampleColorRamp, tryParseColor, type ColorRamp, type GradStop, type GradientPaint } from '@weasel-js/paint';

/** What an unreadable stop is drawn as here: black, as `ColorField` shows such a color. */
const UNREADABLE = '#000000ff';

const readable = (color: string): boolean => tryParseColor(color) !== null;
const colorOf = (stop: string | GradStop): string => (typeof stop === 'string' ? stop : stop.color);

/** The editor draws unreadable colors as black, as the color field does. */
export function readableStopColor(color: string): string {
  return readable(color) ? color : UNREADABLE;
}

/** The ramp with the same readable colors as the stop faces and fields. */
export function readableRamp(ramp: ColorRamp): ColorRamp {
  const stops = ramp.stops.map((stop) => {
    const color = readableStopColor(colorOf(stop));
    if (color === colorOf(stop)) return stop;
    return typeof stop === 'string' ? color : { ...stop, color };
  });
  return stops.some((stop, i) => stop !== ramp.stops[i]) ? { ...ramp, stops } : ramp;
}

/** The color of a stop added at `at`: the gradient's own there, or, where a stop's color cannot be read here, the
 *  color of the stop nearest `at` as it is written, so a `var()` stays one rather than turning into a blend of black. */
export function addedStopColor(ramp: GradientPaint, at: number): string {
  const stops = placedStops(ramp.stops);
  const above = stops.findIndex((stop) => stop.offset > at);
  const left = above < 0 ? stops.at(-1) : stops[Math.max(0, above - 1)];
  const right = above < 0 || left?.offset === at ? left : stops[above];
  if (left && right && (!readable(left.color) || !readable(right.color))) {
    return left === right || at - left.offset <= right.offset - at ? left.color : right.color;
  }
  return sampleColorRamp(readableRamp(ramp), at);
}
