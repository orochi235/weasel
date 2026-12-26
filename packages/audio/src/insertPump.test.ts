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
      () => -Infinity,
    );
    pump.pump();
    expect(finished).toEqual([1]);
    pump.stop();
    ctx._advance(200);
    timers.fire();
    expect(finished).toEqual([1]);
  });

  it('runs the steps behind a finish that throws, and settles', async () => {
    const ctx = createFakeAudioContext();
    await ctx.resume();
    const timers = fakeTimers();
    let taken = 0;
    const begun: number[] = [];
    const pump = createInsertPump(
      ctx as never, timers, () => 100,
      () => (taken < 2 ? ({ kind: 'out', slot: {} as Slot } as Step) : null),
      () => {
        taken += 1;
        begun.push(taken);
        const n = taken;
        return () => { if (n === 1) throw new Error('dispose'); };
      },
      () => -Infinity,
    );
    pump.pump();
    const settled = pump.settled();
    ctx._advance(100);
    expect(() => timers.fire()).toThrow('dispose');
    expect(begun).toEqual([1, 2]);
    ctx._advance(100);
    timers.fire();
    await expect(settled).resolves.toBeUndefined();
  });
});
