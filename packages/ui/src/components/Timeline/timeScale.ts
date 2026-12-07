import { linearScale, type LinearScale } from '@weasel-js/scale';
import type { Span } from '@weasel-js/ui-input';
import { spanFraction, spanShare } from '@weasel-js/ui-input';
import { millisecondsText, secondsText } from '../Transport/timeText';

/** A visible span of timeline time, in ms. */
export type TimeWindow = Span;

/** Narrowest window the user can zoom to, in ms. Below this the playhead and
 *  the keys it sits between stop being separable at any sane track width. */
export const MIN_SPAN_MS = 1;

/** The window laid across a track `widthPx` wide: ms to px along it, and back. An empty window puts every time at the
 *  track's start, as {@link spanFraction} places the lanes' keys. */
export function windowScale(window: TimeWindow, widthPx: number): LinearScale {
  const scale = linearScale({ domain: [window.from, window.to], range: [0, widthPx] });
  return window.to - window.from === 0 ? { ...scale, position: () => 0 } : scale;
}

/** Where `ms` sits in the window, as a fraction, and a duration as a fraction of it. */
export { spanFraction, spanShare };

/** Where `ms` sits in the window, as a CSS percentage. */
export function toPercent(window: TimeWindow, ms: number): string {
  return `${spanFraction(window, ms) * 100}%`;
}

/** A time on the timeline in `locale`, as the ruler writes it: seconds from 1s up at `secondsPlaces` decimals (`1.50s`),
 *  milliseconds below at `msPlaces` (`500ms`). */
export function timeText(ms: number, secondsPlaces: number, msPlaces: number, locale: string): string {
  return ms >= 1000 ? secondsText(ms, secondsPlaces, locale).text : millisecondsText(ms, msPlaces, locale);
}

/** A key's or segment's time as its name reads it: to `msPlaces` decimals of a ms, the whole ms by default, with a ruler
 *  label's decimals (`1.25s`, `2s`) and no trailing zero past the whole ms. */
export function markTimeText(ms: number, locale: string, msPlaces = 0): string {
  const scale = 10 ** msPlaces;
  const r = Math.round(ms * scale) / scale;
  const d = placesIn(r, msPlaces);
  const whole = Math.round(r);
  const seconds = d > 0 ? 3 + d : whole % 1000 === 0 ? 0 : whole % 10 === 0 ? 2 : 3;
  return timeText(r, seconds, d, locale);
}

/** The decimals of a ms a mark's name needs in `window` to tell apart times a thousandth of it apart, up to three. */
export function markPlacesOf(window: TimeWindow): number {
  const places = Math.ceil(-Math.log10((window.to - window.from) / 1000));
  return Number.isNaN(places) ? 0 : Math.max(0, Math.min(3, places));
}

/** The fewest decimals, up to `max`, that write `x` exactly. */
function placesIn(x: number, max: number): number {
  for (let d = 0; d < max; d++) {
    const scaled = x * 10 ** d;
    if (Math.abs(scaled - Math.round(scaled)) < 1e-6) return d;
  }
  return max;
}

/** Whether `ms` lies in the window, either end included. */
export function inWindow(window: TimeWindow, ms: number): boolean {
  return ms >= window.from && ms <= window.to;
}

/** A run from `from` to `to`, cut to the window, as CSS `left` and `width` percentages; empty where it misses it. */
export function windowRun(window: TimeWindow, from: number, to: number): { left: string; width: string } {
  const start = Math.max(from, window.from);
  return { left: toPercent(window, start), width: spanPercent(window, Math.max(0, Math.min(to, window.to) - start)) };
}

/** A duration as a CSS percentage, for a width. */
export function spanPercent(window: TimeWindow, ms: number): string {
  return `${spanShare(window, ms) * 100}%`;
}

/** Minimum gap between time ticks, in px — the ruler's and the graph grid's. */
export const TICK_SPACING_PX = 64;
