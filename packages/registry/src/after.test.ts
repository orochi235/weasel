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
});

describe('after, past one timer', () => {
  it('runs on the first wakeup that finds the whole delay passed, as after a sleep through the deadline', () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    after(2 ** 31 - 1 + 60_000, fn);
    // The machine sleeps: the clock moves past the whole delay before the first timer runs.
    vi.setSystemTime(Date.now() + 2 ** 31 - 1 + 60_000);
    vi.advanceTimersByTime(2 ** 31 - 1);
    vi.advanceTimersByTime(0);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
