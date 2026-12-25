import { sampleColorRamp, tryParseColor, type ColorRamp, type GradStop, type GradientPaint } from '@weasel-js/paint';

/** What an unreadable stop is drawn as here: black, as `ColorField` shows such a color. */
const UNREADABLE = '#000000ff';

const readable = (color: string): boolean => tryParseColor(color) !== null;
const colorOf = (stop: string | GradStop): string => (typeof stop === 'string' ? stop : stop.color);

/** `ramp` with each stop color `parseColor` cannot read (a `var()`, `currentColor`, `lab()`) drawn as black, so the
 *  track can sample it; only CSS can draw such a color, and the ramp here is blended by hand. */
export function readableRamp(ramp: ColorRamp): ColorRamp {
  if (ramp.stops.every((stop) => readable(colorOf(stop)))) return ramp;
  const stops = ramp.stops.map((stop) => {
    if (readable(colorOf(stop))) return stop;
    return typeof stop === 'string' ? UNREADABLE : { ...stop, color: UNREADABLE };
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
