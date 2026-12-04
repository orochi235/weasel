import { describe, expect, it } from 'vitest';
import type { Step } from './insertPlan';
import { createInsertPump } from './insertPump';
import type { Slot } from './insertSlot';
import { createFakeAudioContext } from './testing/fakeAudioContext';
import { fakeTimers } from './testing/fakeTimers';

describe('createInsertPump', () => {
  it('stops the fade after one that ended at once, not only the spent one', async () => {
    const ctx = createFakeAudioContext();
    await ctx.resume();
    const timers = fakeTimers();
    const steps: Step[] = [
      { kind: 'out', slot: {} as Slot },
      { kind: 'out', slot: {} as Slot },
    ];
    const fades = [0.0005, 100];
    const finished: number[] = [];
    let taken = 0;
    const pump = createInsertPump(
      ctx as never, timers, () => fades[taken - 1] ?? 0,
      () => (taken < steps.length ? steps[taken++] : null),
      () => { const n = taken; return () => finished.push(n); },
    );
    pump.pump();
    expect(finished).toEqual([1]);
    pump.stop();
    ctx._advance(200);
    timers.fire();
    expect(finished).toEqual([1]);
  });
});
