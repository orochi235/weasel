import { MAX_DATE_MS, offsetAt, turnBetween } from './instantZone';

const SECOND = 1000;
const MINUTE = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

/** The most wall-clock runs the scan walks before it hands the rest to a search: past a year of days, in any calendar. */
const MAX_STEPS = 400;

/**
 * The longest step a scan of an instant's text can take without stepping over a whole run of text, from the fields
 * its formatter writes (`hour`, `dayPeriod`, `fractionalSecond`, …): a run of the finest field shown. A day period
 * or an hour holds for at least an hour of wall clock, measured from a wall-clock hour; `noon` turns within a minute,
 * but only once in the hour, so the hour's own step still finds both its ends. A zone name holds
 * for days, and Intl writes one only beside a date or a time.
 */
export function wallStepOf(types: ReadonlySet<string>, fractionDigits: number): number {
  if (types.has('fractionalSecond')) return 10 ** (3 - Math.min(3, Math.max(1, fractionDigits)));
  if (types.has('second')) return SECOND;
  if (types.has('minute')) return MINUTE;
  if (types.has('hour') || types.has('dayPeriod')) return HOUR;
  return DAY;
}

/** Where a scan of an instant's text stopped: a hair past the change, or where it gave up looking. */
export interface InstantScan {
  at: number;
  changed: boolean;
}

/**
 * The epoch milliseconds, from `ms` moving in `dir`, at which `textAt` first differs from `textAt(ms)`, landed a
 * hair past the change; or, unchanged, where the scan stopped after {@link MAX_STEPS} wall-clock runs of `step`.
 *
 * It steps from one wall-clock boundary of `step` in `timeZone` to the next, so a step never holds the start and the
 * end of the same run of text, then halves the step whose text differs down to adjacent doubles. A step ends early at
 * a clock change inside it, which can turn the text back to an earlier run and out of it again.
 */
export function instantChangeMs(
  ms: number,
  dir: 1 | -1,
  textAt: (ms: number) => string,
  timeZone: string,
  step: number,
): InstantScan {
  const from = textAt(ms);
  let near = ms;
  let offset = offsetAt(near, timeZone);
  for (let i = 0; i < MAX_STEPS; i++) {
    const into = (((near + offset) % step) + step) % step;
    // Forward the next boundary itself; back, a whole millisecond before the boundary at or below, which a time
    // value truncated toward zero still shows as the run before it.
    let far = dir > 0 ? near + (step - into) : near - into - 1;
    if (!(Math.abs(far) <= MAX_DATE_MS)) return { at: pastChange(near, far, from, textAt, dir), changed: true };
    let farOffset = offsetAt(far, timeZone);
    if (farOffset !== offset) {
      far = toTurn(near, far, timeZone);
      farOffset = offsetAt(far, timeZone);
    }
    if (textAt(far) !== from) return { at: pastChange(near, far, from, textAt, dir), changed: true };
    near = far;
    offset = farOffset;
  }
  return { at: near, changed: false };
}

/** `far`, or the near side of it where the clock change between it and `near` first shows. */
function toTurn(near: number, far: number, timeZone: string): number {
  const whole = (ms: number): number => Math.floor(ms / SECOND) * SECOND;
  const turn = turnBetween(whole(Math.min(near, far)), whole(Math.max(near, far)), timeZone);
  if (turn === undefined) return far;
  return far > near ? Math.min(far, turn) : Math.max(far, turn - 1);
}

/** The first place between `near` (showing `from`) and `far` (not) whose text is not `from`, a hair past it. */
function pastChange(near: number, far: number, from: string, textAt: (ms: number) => string, dir: 1 | -1): number {
  let same = near;
  let changed = far;
  for (;;) {
    const mid = same + (changed - same) / 2;
    // No double between the bounds: they are as close as they can be.
    if (mid === same || mid === changed) break;
    if (textAt(mid) === from) same = mid;
    else changed = mid;
  }
  // A hair past, relative to the instant, so `value + rate * t` lands on the far side after its own rounding.
  return changed + dir * Math.max(Math.abs(changed) * 1e-14, 1e-9);
}
