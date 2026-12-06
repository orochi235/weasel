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

/** A key's or segment's time as its name reads it: to the whole ms, with a ruler label's decimals (`1.25s`, `2s`). */
export function markTimeText(ms: number, locale: string): string {
  const r = Math.round(ms);
  return timeText(r, r % 1000 === 0 ? 0 : r % 10 === 0 ? 2 : 3, 0, locale);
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
