import { describe, expect, it, vi } from 'vitest';
import { createAudioEngine } from './createAudioEngine';
import { createScheduler } from './scheduler';
import { createFakeAudioContext } from './testing/fakeAudioContext';

function harness() {
  let nowMs = 0;
  let pass: (() => void) | null = null;
  const onLate = vi.fn();
  const scheduler = createScheduler({
    now: () => nowMs,
    setTimer: (cb) => { pass = cb; return 1; },
    clearTimer: () => { pass = null; },
    lookahead: 100,
    interval: 25,
    onLate,
  });
  scheduler.start();
  return { scheduler, onLate, tickAt: (t: number) => { nowMs = t; pass?.(); } };
}

describe('createScheduler onLate', () => {
  it('reports an event its pass reached only after its time, and still fires it', () => {
    const { scheduler, onLate, tickAt } = harness();
    const fire = vi.fn();
    scheduler.schedule(500, fire);
    tickAt(300);
    expect(fire).not.toHaveBeenCalled();
    // The passes between stalled: the next one arrives 120 ms past the event.
    tickAt(620);
    expect(fire).toHaveBeenCalledWith(500);
    expect(onLate.mock.calls).toEqual([[120, 500]]);
  });

  it('says nothing of a late event booked with reportLate: false, and still fires it', () => {
    const { scheduler, onLate, tickAt } = harness();
    const fire = vi.fn();
    scheduler.schedule(500, fire, undefined, { reportLate: false });
    tickAt(620);
    expect(fire).toHaveBeenCalledWith(500);
    expect(onLate).not.toHaveBeenCalled();
  });

  it('says nothing of an event a pass reached inside the lookahead', () => {
    const { scheduler, onLate, tickAt } = harness();
    scheduler.schedule(500, () => {});
    tickAt(425);
    expect(onLate).not.toHaveBeenCalled();
  });

  it('says nothing of an event booked for a time already past', async () => {
    const { scheduler, onLate, tickAt } = harness();
    tickAt(300);
    const fire = vi.fn();
    scheduler.schedule(250, fire);
    await Promise.resolve();
    expect(fire).toHaveBeenCalled();
    expect(onLate).not.toHaveBeenCalled();
  });
});

describe('createAudioEngine onLate', () => {
  it('reports a voice that started late, in ms on the audio clock', async () => {
    const ctx = createFakeAudioContext();
    let pass: (() => void) | null = null;
    const onLate = vi.fn();
    const engine = createAudioEngine({
      context: ctx as never,
      setTimer: (cb) => { pass = cb; return 1; },
      clearTimer: () => { pass = null; },
      onLate,
    });
    await engine.unlock();
    engine.playNote({ pitch: 220, when: 500, duration: 50 });
    const tick = (): void => pass?.();
    ctx._advance(650);
    tick();
    expect(ctx._oscillators).toHaveLength(1);
    expect(onLate.mock.calls).toEqual([[150, 500]]);
  });

  it('keeps firing and re-arming when onLate throws', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let nowMs = 0;
    let pass: (() => void) | null = null;
    const scheduler = createScheduler({
      now: () => nowMs,
      setTimer: (cb) => { pass = cb; return 1; },
      clearTimer: () => { pass = null; },
      onLate: () => { throw new Error('telemetry down'); },
    });
    scheduler.start();
    const fired: number[] = [];
    scheduler.schedule(500, (w) => fired.push(w));
    scheduler.schedule(510, (w) => fired.push(w));
    nowMs = 620;
    const run = pass!;
    pass = null;
    run();
    expect(fired).toEqual([500, 510]);
    expect(pass).not.toBeNull();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});

describe('createScheduler onLate reaching the event it reports', () => {
  function lateHarness(onLate: (s: ReturnType<typeof createScheduler>) => void) {
    let nowMs = 0;
    let pass: (() => void) | null = null;
    const scheduler: ReturnType<typeof createScheduler> = createScheduler({
      now: () => nowMs,
      setTimer: (cb) => { pass = cb; return 1; },
      clearTimer: () => { pass = null; },
      onLate: () => onLate(scheduler),
    });
    scheduler.start();
    return { scheduler, tickAt: (t: number) => { nowMs = t; const run = pass; pass = null; run?.(); } };
  }

  it('drops the reported event when onLate cancels its key', () => {
    const fire = vi.fn();
    const { scheduler, tickAt } = lateHarness((s) => s.cancelKey('k'));
    scheduler.schedule(500, fire, 'k');
    tickAt(620);
    expect(fire).not.toHaveBeenCalled();
  });

  it('drops the reported event and the rest when onLate clears', () => {
    const fire = vi.fn();
    const { scheduler, tickAt } = lateHarness((s) => s.clear());
    scheduler.schedule(500, fire);
    scheduler.schedule(510, fire);
    tickAt(620);
    expect(fire).not.toHaveBeenCalled();
    expect(scheduler.pending()).toBe(0);
  });

  it('requeues the reported event when onLate stops, and fires it unreported after a start', () => {
    const fire = vi.fn();
    const reports = vi.fn();
    const { scheduler, tickAt } = lateHarness((s) => { reports(); s.stop(); });
    scheduler.schedule(500, fire);
    tickAt(620);
    expect(fire).not.toHaveBeenCalled();
    expect(scheduler.pending()).toBe(1);
    scheduler.start();
    tickAt(650);
    expect(fire).toHaveBeenCalledWith(500);
    expect(reports).toHaveBeenCalledTimes(1);
  });

  it('fires the reported event later when onLate stops and starts again', () => {
    const fire = vi.fn();
    const { scheduler, tickAt } = lateHarness((s) => { s.stop(); s.start(); });
    scheduler.schedule(500, fire);
    tickAt(620);
    expect(fire).not.toHaveBeenCalled();
    tickAt(650);
    expect(fire).toHaveBeenCalledTimes(1);
  });

  it('reads the clock for each event, so one made late by an earlier callback is reported', () => {
    let nowMs = 0;
    let pass: (() => void) | null = null;
    const onLate = vi.fn();
    const scheduler = createScheduler({
      now: () => nowMs,
      setTimer: (cb) => { pass = cb; return 1; },
      clearTimer: () => { pass = null; },
      onLate,
    });
    scheduler.start();
    // Both booked outside the lookahead; the pass at 400 takes both, inside the window.
    scheduler.schedule(410, () => { nowMs += 80; });
    scheduler.schedule(430, () => {});
    nowMs = 400;
    pass!();
    expect(onLate.mock.calls).toEqual([[50, 430]]);
  });
});
