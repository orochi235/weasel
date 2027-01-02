import { afterEach, describe, expect, it, vi } from 'vitest';
import { after } from './after';

afterEach(() => { vi.useRealTimers(); });

describe('after', () => {
  it('waits out a delay longer than one timer holds, and can be canceled partway', () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    after(2 ** 32, fn);
    vi.advanceTimersByTime(2 ** 32 - 1);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
    const kept = vi.fn();
    const cancel = after(2 ** 32, kept);
    vi.advanceTimersByTime(2 ** 31);
    cancel();
    vi.advanceTimersByTime(2 ** 33);
    expect(kept).not.toHaveBeenCalled();
  });

  it('never runs for an infinite delay', () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    after(Infinity, fn);
    vi.advanceTimersByTime(2 ** 40);
    expect(fn).not.toHaveBeenCalled();
  });

  it('keeps no process alive where it is asked not to', () => {
    const made: { isHeld: boolean; unref(): void }[] = [];
    vi.stubGlobal('setTimeout', () => {
      const timer = { isHeld: true, unref: () => { timer.isHeld = false; } };
      made.push(timer);
      return timer;
    });
    after(5, () => {});
    after(5, () => {}, false);
    vi.unstubAllGlobals();
    expect(made.map(({ isHeld }) => isHeld)).toEqual([true, false]);
  });
});

describe('after, past one timer', () => {
  it('does not extend the delay when the wall clock moves backward', () => {
    vi.useFakeTimers({ toFake: ['Date', 'performance', 'setTimeout', 'clearTimeout'] });
    const fn = vi.fn();
    const first = 2 ** 31 - 1;
    after(first + 60_000, fn);
    vi.setSystemTime(Date.now() - 100_000);
    vi.advanceTimersByTime(first + 59_999);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('runs on the first wakeup that finds the whole delay passed, as after a sleep through the deadline', () => {
    vi.useFakeTimers();
    let now = 1_000;
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => now);
    try {
      const fn = vi.fn();
      after(2 ** 31 - 1 + 60_000, fn);
      // The machine sleeps: the clock passes the whole delay before the first timer runs.
      now += 2 ** 31 - 1 + 60_000;
      vi.advanceTimersByTime(2 ** 31 - 1);
      // Fake timers give a timer set during a tick at least 1 ms.
      vi.advanceTimersByTime(1);
      expect(fn).toHaveBeenCalledTimes(1);
    } finally {
      clock.mockRestore();
    }
  });
});
