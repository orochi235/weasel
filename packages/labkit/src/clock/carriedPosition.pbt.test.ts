/**
 * Property tests of the two ways a clock is opened again. One replacing a clock whose declaration changed stands where
 * `declare` would have moved the clock it replaces, over durations, origins, loops, and clocks that cannot seek, with a
 * duration or loop set on it since. One opened from a stored position stands where `holdPosition` holds it.
 */
import { holdPosition } from '@weasel-js/clock';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { runs, tally, timeoutFor } from '../pbt.fixture';
import { carriedPosition } from './carriedPosition';
import {
  type ClockCapability,
  clockPosition,
  createTrialClock,
  reopenTrialClock,
  type TrialClock,
} from './trialClock';

const RUNS = 500;
const duration = fc.constantFrom(600, 1000, 2500, undefined);
const loop = fc.constantFrom<boolean | number>(false, 2, 3, 2.5, true);
const span = fc.record({ duration, loop, origin: fc.constantFrom(0, 300, -200) });
const at = fc.record({
  elapsed: fc.constantFrom(0, 250, 600, 1000, 1500, 2000, 2600, 4000),
  line: fc.constantFrom('start' as const, 'end' as const),
});

const declared = (s: { duration: number | undefined; loop: boolean | number; origin: number }) => {
  const { duration, ...rest } = s;
  return duration === undefined ? rest : { ...rest, duration };
};

const reads = (c: TrialClock) => ({
  elapsed: Number(c.elapsed.toFixed(6)),
  pass: c.pass,
  phase: Number(c.phase.toFixed(6)),
  duration: c.duration,
  loop: c.loop,
  origin: c.origin,
  rate: c.rate,
});

describe('a clock opened in place of another', () => {
  it(
    'stands where declaring the change on the other leaves it',
    async () => {
      const t = tally();
      await fc.assert(
        fc.property(
          span,
          span,
          at,
          fc.boolean(),
          fc.option(fc.constantFrom(800, 3000), { nil: null }),
          fc.option(loop, { nil: null }),
          (was, next, place, seekable, written, looped) => {
            const from: ClockCapability = { ...declared(was), seekable, step: 10 };
            const to: ClockCapability = { ...declared(next), seekable, step: 10 };
            const handle = createTrialClock(from);
            const { clock } = handle;
            if (written !== null) clock.duration = written;
            if (looped !== null) clock.loop = looped;
            if (seekable) clock.seek(place.elapsed, place.line);
            else handle.runTo(place.elapsed, { line: place.line });
            clock.rate = 1;
            const carried = carriedPosition(clock, from, to, null);
            const { handle: opened } = reopenTrialClock(to, carried);
            const { ended } = clock;
            handle.declare(to);
            if (!seekable && ended) {
              // On a pass's line, `declare` reads one of a run made longer as the next pass's start or this one's end
              // by how it got there, which nothing reports; the opened one stays at the end it showed.
              expect(opened.clock.elapsed).toBe(clock.elapsed);
              return;
            }
            expect(reads(opened.clock)).toEqual(reads(clock));
            t.count(seekable ? 'seekable' : 'not seekable');
          },
        ),
        runs(RUNS),
      );
      t.atLeast('seekable', 50);
      t.atLeast('not seekable', 50);
    },
    timeoutFor(RUNS, 20),
  );
});

describe('a clock opened from a stored position', () => {
  it(
    'stands where a hold at the position puts it, and waits where the hold does',
    async () => {
      const t = tally();
      await fc.assert(
        fc.property(span, span, at, (was, next, place) => {
          const source = createTrialClock(declared(was)).clock;
          source.seek(place.elapsed, place.line);
          const stored = clockPosition(source, was.duration, was.origin, was.loop);
          const { handle, reopenAt } = reopenTrialClock(declared(next), stored);
          const held = createTrialClock(declared(next));
          const hold = holdPosition(held, stored);
          expect(reads(handle.clock)).toEqual(reads(held.clock));
          expect(reopenAt === null).toBe(hold.pending() === null);
          t.count(reopenAt ? 'waits' : 'reached');
        }),
        runs(RUNS),
      );
      t.atLeast('waits', 50);
      t.atLeast('reached', 50);
    },
    timeoutFor(RUNS, 20),
  );
});
