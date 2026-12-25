import { MAX_DATE_MS, utcMs, wallOf } from './instantZone';

const SECOND = 1000;
const MINUTE = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

/** The most wall-clock runs the scan walks before it hands the rest to a search: past a year of days. */
const MAX_STEPS = 400;

/**
 * The longest step a scan of an instant's text can take without stepping over a whole run of text, from the fields
 * its formatter writes (`hour`, `dayPeriod`, `fractionalSecond`, …): a run of the finest field shown. A day period,
 * an hour or a zone name holds for at least an hour of wall clock, measured from a wall-clock hour; `noon` turns
 * within a minute, but only once in the hour, so the hour's own step still finds both its ends.
 */
export function wallStepOf(types: ReadonlySet<string>, fractionDigits: number): number {
  if (types.has('fractionalSecond')) return 10 ** (3 - Math.min(3, Math.max(1, fractionDigits)));
  if (types.has('second')) return SECOND;
  if (types.has('minute')) return MINUTE;
  if (types.has('hour') || types.has('dayPeriod') || types.has('timeZoneName')) return HOUR;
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
 * end of the same run of text, then halves the step whose text differs down to adjacent doubles. A clock change
 * inside a step moves the boundary, which the next step, taken from the far side of the change, corrects.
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
  for (let i = 0; i < MAX_STEPS; i++) {
    const into = wallInto(near, timeZone, step);
    // Forward the next boundary itself; back, a whole millisecond before the boundary at or below, which a time
    // value truncated toward zero still shows as the run before it.
    const far = dir > 0 ? near + (step - into) : near - into - 1;
    if (!(Math.abs(far) <= MAX_DATE_MS) || textAt(far) !== from) return { at: pastChange(near, far, from, textAt, dir), changed: true };
    near = far;
  }
  return { at: near, changed: false };
}

/** How far `ms` is into its wall-clock run of `step` in `timeZone`, in milliseconds. */
function wallInto(ms: number, timeZone: string, step: number): number {
  const second = Math.floor(ms / SECOND) * SECOND;
  // Offsets are whole seconds, so the wall clock's milliseconds are the instant's.
  const local = utcMs(wallOf(second, timeZone)!) + (ms - second);
  return ((local % step) + step) % step;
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
