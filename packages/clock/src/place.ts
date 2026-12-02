import { passAt, passesOf as blitsPassesOf, phaseAt } from '@msb235/blits';

/** Which pass `elapsed` falls in and how far through it. `edge` reads the
 *  start of a pass after the first as the end of the one before. */
export function placeOf(
  elapsed: number,
  duration: number,
  passes: number,
  edge: boolean,
): { pass: number; phase: number } {
  // A pass too short for the quotient to stay in the double range counts no pass; the largest double stands for it.
  if (!Number.isFinite(passes) && Number.isFinite(duration) && elapsed / duration === Number.POSITIVE_INFINITY)
    return { pass: Number.MAX_VALUE, phase: 0 };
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

/** How many passes `loop` makes; a fraction ends partway through the last, and a run makes at least one. */
export const passesOf = (loop: boolean | number): number => Math.max(1, blitsPassesOf(loop));
