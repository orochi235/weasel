import { describe, expect, it, vi } from 'vitest';
import { recordPlayhead } from './recordPlayhead';
import { createTrialClock, reopenTrialClock, type TrialClockHandle } from './trialClock';

/** A clock of one 1000 ms pass waiting for 2500, and the writes its record gets. */
function waiting(seekable: boolean) {
  const at = { elapsed: 2500, rate: 0 };
  const { handle, reopenAt } = reopenTrialClock({ duration: 1000, seekable, step: 100 }, at);
  const write = vi.fn();
  const record = () => recordPlayhead(handle, { reopenAt, unrecorded: false, write });
  return { handle, write, record };
}

describe('the record of a clock waiting for a stored position', () => {
  it.each<[string, boolean, (h: TrialClockHandle) => void, number]>([
    ['a duration that reaches it', true, (h) => (h.clock.duration = 3000), 2500],
    ['a declaration that reaches it', true, (h) => h.declare({ duration: 3000 }), 2500],
    ['a seek elsewhere', true, (h) => h.clock.seek(300), 300],
    ['a duration that reaches it, not seekable', false, (h) => (h.clock.duration = 3000), 2500],
  ])('is written once on %s', (_name, seekable, work, elapsed) => {
    const { handle, write, record } = waiting(seekable);
    record();
    expect(write).not.toHaveBeenCalled();
    work(handle);
    expect(handle.clock.elapsed).toBe(elapsed);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('is written once for a position reached before recording starts', () => {
    const { handle, write, record } = waiting(true);
    handle.clock.duration = 3000;
    record();
    expect(handle.clock.elapsed).toBe(2500);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('is written once per change after that', () => {
    const { clock } = createTrialClock({ duration: 1000 });
    const write = vi.fn();
    recordPlayhead({ clock } as TrialClockHandle, { reopenAt: null, unrecorded: false, write });
    clock.seek(100);
    clock.rate = 1;
    expect(write).toHaveBeenCalledTimes(2);
  });
});
