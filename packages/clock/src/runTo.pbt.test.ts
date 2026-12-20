/**
 * Properties of running a clock to a time, as a still or a held clock that cannot seek does: it lands paused exactly
 * where a seekable clock of the same declaration would seek to, on the same side of a pass's line, never in a frame
 * longer than its step, and the same wherever it was declared to open, short of opening past that time.
 */
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createClock } from './clock';
import { emptyMix, reading, runs, tally, timeoutFor } from './pbt.fixture';

const RUNS = 200;

const spec = fc
  .record(
    {
      duration: fc.integer({ min: 1, max: 2000 }),
      loop: fc.oneof(fc.boolean(), fc.integer({ min: 1, max: 4 })),
      start: fc.oneof(fc.integer({ min: 0, max: 3000 }), fc.constant('end' as const)),
      rate: fc.constantFrom(0, 1, 2, 0.5),
      mix: fc.constant(emptyMix),
    },
    { requiredKeys: [] },
  )
  // A run that never ends has no end to open at, which `createClock` refuses.
  .filter((s) => s.start !== 'end' || (s.duration !== undefined && s.loop !== true));
const step = fc.oneof(fc.integer({ min: 1, max: 500 }), fc.double({ min: 0.5, max: 64, noNaN: true }));
const line = fc.constantFrom<'start' | 'end'>('start', 'end');
/** A time to run to: anywhere, or so many passes in, on the line. */
const at = fc.oneof(
  fc.integer({ min: 0, max: 6000 }).map((ms) => () => ms),
  fc.double({ min: 0, max: 6000, noNaN: true }).map((ms) => () => ms),
  fc.integer({ min: 1, max: 4 }).map((n) => (duration = 1000) => n * duration),
);

describe('running a clock to a time', () => {
  it('lands paused where a seek would put it, in frames no longer than its step', async () => {
    const t = tally();
    await fc.assert(fc.property(spec, step, line, at, (s, dt, side, target) => {
      const to = target(s.duration);
      const h = createClock({ ...s, seekable: false, step: dt });
      const sought = createClock({ ...s, rate: 0, speed: h.clock.speed, seekable: true }).clock;
      const from = h.clock.elapsed;
      let was = from;
      let frames = 0;
      h.onFrame((elapsed) => {
        frames++;
        expect(elapsed - was).toBeLessThanOrEqual(dt + 1e-9 * Math.max(1, elapsed));
        was = elapsed;
      });
      h.runTo(to, { line: side });
      expect(h.clock.rate).toBe(0);
      if (to < from) {
        t.count('opens past it');
        expect(h.clock.elapsed).toBe(from);
        return;
      }
      sought.seek(to, side);
      t.count(sought.ended ? 'ends first' : 'reaches it');
      if (s.duration !== undefined && !sought.ended && to > 0 && to % s.duration === 0) t.count(`on a line, ${side}`);
      expect(reading(h.clock)).toEqual(reading(sought));
      expect(frames).toBeLessThanOrEqual(Math.ceil((to - from) / dt) + 2);
    }), runs(RUNS));
    t.atLeast('reaches it', RUNS / 10);
    t.atLeast('ends first', RUNS / 10);
    t.atLeast('opens past it', RUNS / 20);
    t.atLeast('on a line, start', RUNS / 100);
    t.atLeast('on a line, end', RUNS / 100);
  }, timeoutFor(RUNS, 5));
});
