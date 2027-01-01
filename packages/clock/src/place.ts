import { passAt, passesOf as blitsPassesOf, phaseAt } from '@msb235/blits';

/** Which pass `elapsed` falls in and how far through it. `edge` reads the
 *  start of a pass after the first as the end of the one before. */
export function placeOf(
  elapsed: number,
  duration: number,
  passes: number,
  edge: boolean,
): { pass: number; phase: number } {
  return { pass: passAt(elapsed, duration, passes, edge), phase: phaseAt(elapsed, duration, passes, edge) };
}

/** Where `within` ms into pass `pass` stands, and whether that is the pass's end. A pass's end is written as the
 *  next pass's start, which is how `placeOf` finds the line; a sum from the later half of a pass that rounds onto or
 *  past that line stands at its end. */
export function passPoint(pass: number, within: number, duration: number): { elapsed: number; end: boolean } {
  const line = (pass + 1) * duration;
  const sum = pass * duration + within;
  const end = within > 0 && (within === duration || (within > duration / 2 && sum >= line));
  return { elapsed: end ? line : sum, end };
}

/** Carries a time between origins without rounding through the displayed time. */
export const shiftOrigin = (elapsed: number, from: number, to: number): number => elapsed + (from - to);

/** How many passes `loop` makes; a fraction ends partway through the last, and a run makes at least one. */
export const passesOf = (loop: boolean | number): number => Math.max(1, blitsPassesOf(loop));

/** What a recorded position names of where it stood: its time, and its pass and pass end where it kept them. */
export interface RecordedPlace {
  elapsed: number;
  pass?: number;
  passEnd?: true;
}

/** Where `at` stood, counted in `duration` over a run of `passes`: its pass, how far into it, and whether it stood at
 *  that pass's end. The one reading of a record's side of a pass line, for a reopen and a hold alike.
 *
 *  A record that names its pass is read by it: at the pass's end when it says so (`passEnd`, which takes a hair short
 *  of the line as on it) or stands on or past the line the clock draws, `(pass + 1) * duration`, since a difference
 *  from the pass's start can round short there. One that does not takes a position at the end of the run for that run
 *  ended, at the end of its last pass when that pass is whole; a fractional last pass ends off any line. */
export function recordedPlace(
  at: RecordedPlace,
  duration: number,
  passes: number,
): { pass: number; into: number; end: boolean } {
  if (!Number.isFinite(duration)) return { pass: 0, into: at.elapsed, end: false };
  if (at.pass !== undefined) {
    if (at.passEnd || at.elapsed >= (at.pass + 1) * duration) return { pass: at.pass, into: duration, end: true };
    return { pass: at.pass, into: Math.max(0, at.elapsed - at.pass * duration), end: false };
  }
  // One beyond the run's end came from a run of more passes, and keeps its pass.
  const ended = at.elapsed === duration * passes;
  if (ended && Number.isInteger(passes)) return { pass: passes - 1, into: duration, end: true };
  // Split as the clock splits its own elapsed, so a quotient that rounds up a pass does not land a pass off.
  let pass = ended ? Math.ceil(passes) - 1 : placeOf(at.elapsed, duration, Number.POSITIVE_INFINITY, false).pass;
  let into = at.elapsed - pass * duration;
  if (!ended && at.passEnd && into === 0 && pass > 0) {
    pass -= 1;
    into = duration;
  }
  return { pass, into, end: at.passEnd === true };
}
