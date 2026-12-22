/**
 * A bus of worklet notes booked at any time, gain and length, under any voice limit and either steal policy, with the
 * main thread stalled for any spans of it and its messages and scheduler pass coming back in either order. The bus
 * never sounds more voices than its limit, and once the main thread has caught up the engine's pool and handles
 * name exactly the voices the processor is sounding.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { runs, tally, timeoutFor } from './pbt.fixture';
import { workletHarness, type CatchUp } from './testing/workletHarness';

const RUNS = 60;
const note = fc.record({
  when: fc.integer({ min: 0, max: 40 }).map((n) => n * 12.5),
  gain: fc.constantFrom(0.1, 0.3, 0.5, 0.5, 0.9),
  duration: fc.option(fc.integer({ min: 0, max: 150 }), { nil: undefined }),
  release: fc.constantFrom(0, 20, 80),
});
const span = fc.record({
  ms: fc.integer({ min: 1, max: 14 }).map((n) => n * 25),
  order: fc.constantFrom<CatchUp>('messages first', 'pass first'),
});
const plan = fc.record({
  voiceLimit: fc.integer({ min: 1, max: 4 }),
  steal: fc.constantFrom('oldest' as const, 'quietest' as const),
  notes: fc.array(note, { minLength: 2, maxLength: 12 }),
  stalls: fc.array(span, { minLength: 1, maxLength: 5 }),
});

describe('the voice limit of a worklet bus', () => {
  it('holds at every quantum, and the pool agrees with the processor once it catches up', async () => {
    const seen = tally();
    await fc.assert(fc.property(plan, async ({ voiceLimit, steal, notes, stalls }) => {
      const h = await workletHarness({ voiceLimit, steal });
      try {
        const handles = notes.map(({ when, gain, duration, release }) =>
          h.engine.playNote({ pitch: 440, when, gain, duration, envelope: { attack: 0, release } }));
        for (const { ms, order } of stalls) {
          h.stall(ms);
          await h.wake(order);
        }
        // Past every start and its lookahead, and a pass for the last messages.
        await h.run(600);
        expect(h.processor().peak()).toBeLessThanOrEqual(voiceLimit);
        const sounding = h.processor().sounding().sort((a, b) => a - b);
        expect(h.engine.activeVoices()).toBe(sounding.length);
        expect(handles.filter((v) => v.isPlaying()).map((v) => v.id)).toEqual(sounding);
        if (h.processor().peak() === voiceLimit) seen.count('full');
        if (stalls.some((s) => s.ms > 100)) seen.count('stalled');
      } finally {
        h.restore();
      }
    }), runs(RUNS));
    seen.atLeast('full', RUNS / 4);
    seen.atLeast('stalled', RUNS / 4);
  }, timeoutFor(RUNS, 150));
});
