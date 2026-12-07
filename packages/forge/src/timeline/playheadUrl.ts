import type { Clock } from '@weasel-js/clock';
import { PLAYHEAD_PARAM } from '../route/url';
import { readRouteParams, replaceRouteParams } from '../shell/useRoute';
import { shownTime } from './shown';

export function formatSeconds(ms: number): string {
  const rounded = Math.round(ms) / 1000;
  return String(rounded === 0 ? 0 : rounded);
}

/** Ms from a seconds string, or null for anything but a finite number. An exponent is read, as `formatSeconds`
 *  writes one past 1e21 seconds. */
export function parseSeconds(text: string | null | undefined): number | null {
  if (text == null || !/^\s*-?(\d+(?:\.\d*)?|\.\d+)(e[+-]?\d+)?\s*$/i.test(text)) return null;
  const ms = Math.round(Number(text) * 1000);
  return Number.isFinite(ms) ? ms : null;
}

/** The playhead the URL holds, in ms, or null. */
export function readPlayheadParam(): number | null {
  return parseSeconds(readRouteParams()[PLAYHEAD_PARAM]);
}

/** Holds `ms` in the URL, or drops it for null, in place. */
export function writePlayheadParam(ms: number | null): void {
  replaceRouteParams(({ [PLAYHEAD_PARAM]: _held, ...rest }) =>
    ms === null ? rest : { ...rest, [PLAYHEAD_PARAM]: formatSeconds(ms) },
  );
}

/** The time a link to `clock`'s trial holds, in ms: the time shown within the pass while paused off the span's start,
 *  else null, as playing or at the start a link names none. */
export function heldPlayhead(clock: Clock): number | null {
  const time = shownTime(clock);
  return clock.rate !== 0 || time === clock.origin ? null : time;
}

/** The route params naming `ms` as the playhead, none for null. */
export const playheadParams = (ms: number | null): Record<string, string> =>
  ms === null ? {} : { [PLAYHEAD_PARAM]: formatSeconds(ms) };
