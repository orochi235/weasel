import { sampleColorRamp, tryParseColor, type ColorRamp, type GradStop, type GradientPaint } from '@weasel-js/paint';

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
  return { ...ramp, stops };
}

/** The color of a stop added at `at`: the gradient's own there, or, where a stop's color cannot be read here, the
 *  color of the stop nearest `at` as it is written, so a `var()` stays one rather than turning into a blend of black. */
export function addedStopColor(ramp: GradientPaint, at: number): string {
  if (ramp.stops.every((stop) => readable(stop.color))) return sampleColorRamp(ramp, at);
  let nearest = ramp.stops[0]!;
  for (const stop of ramp.stops) {
    if (Math.abs(stop.offset - at) < Math.abs(nearest.offset - at)) nearest = stop;
  }
  return nearest.color;
}
