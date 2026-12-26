import { describe, expect, it, vi } from 'vitest';
import { afterRamp, atAudioTime, defaultTimers, resolveTimers } from './audioTime';
import { createFakeAudioContext } from './testing/fakeAudioContext';

const timers = { setTimer: () => 1, clearTimer: () => {} };

describe('afterRamp', () => {
  it('stays canceled when it was armed while the context was suspended', () => {
    const ctx = createFakeAudioContext();
    let ran = 0;
    const cancel = afterRamp(ctx as never, timers, 1, () => { ran++; });
    cancel();
    expect(ctx._listenerCount()).toBe(0);
    ctx._setState('running');
    expect(ran).toBe(0);
  });

  it('waits out an interrupted context instead of ending the ramp', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'interrupted';
    let ran = 0;
    afterRamp(ctx as never, timers, 1, () => { ran++; });
    expect(ran).toBe(0);
    ctx._setState('suspended');
    expect(ran).toBe(0);
    ctx.currentTime = 1;
    ctx._setState('running');
    expect(ran).toBe(1);
  });

  it('ends the wait when the context closes', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'interrupted';
    let ran = 0;
    afterRamp(ctx as never, timers, 1, () => { ran++; });
    ctx._setState('closed');
    expect(ran).toBe(1);
  });
});

describe('atAudioTime', () => {
  it('clears a timer whose handle is null when canceled', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    let armed: (() => void) | null = null;
    const slot = {
      setTimer: (cb: () => void) => { armed = cb; return null; },
      clearTimer: (h: unknown) => { if (h === null) armed = null; },
    };
    const cb = vi.fn();
    const cancel = atAudioTime(ctx as never, slot, 1, cb);
    expect(armed).not.toBeNull();
    cancel();
    expect(armed).toBeNull();
    expect(ctx._listenerCount()).toBe(0);
    expect(cb).not.toHaveBeenCalled();
  });

  it('ends the wait when a running context stops, not when the timer fires', () => {
    for (const state of ['suspended', 'closed'] as const) {
      const ctx = createFakeAudioContext();
      ctx.state = 'running';
      const live = new Set<number>();
      let next = 0;
      const t = {
        setTimer: () => { next += 1; live.add(next); return next; },
        clearTimer: (h: unknown) => { live.delete(h as number); },
      };
      const cb = vi.fn();
      atAudioTime(ctx as never, t, 5, cb);
      ctx._setState(state);
      expect(cb).toHaveBeenCalledTimes(1);
      expect(live.size).toBe(0);
      expect(ctx._listenerCount()).toBe(0);
    }
  });
});

describe('afterRamp on a running context', () => {
  it('ends at once when the context closes partway, rather than on wall time', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    const cb = vi.fn();
    afterRamp(ctx as never, timers, 5, cb);
    expect(cb).not.toHaveBeenCalled();
    ctx._setState('closed');
    expect(cb).toHaveBeenCalledTimes(1);
    expect(ctx._listenerCount()).toBe(0);
  });

  it('waits out a suspension partway and ends once the clock reaches the ramp', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    const cb = vi.fn();
    afterRamp(ctx as never, timers, 5, cb);
    ctx._setState('suspended');
    expect(cb).not.toHaveBeenCalled();
    ctx.currentTime = 5;
    ctx._setState('running');
    expect(cb).toHaveBeenCalledTimes(1);
  });
});

describe('atAudioTime past a clearTimer that cannot cancel', () => {
  /** A timer service whose cancel does nothing: every callback it was handed can still fire. */
  function leakyTimers() {
    const fired: (() => void)[] = [];
    const cleared: unknown[] = [];
    let next = 0;
    return {
      fired,
      cleared,
      t: {
        setTimer: (cb: () => void) => { next += 1; fired.push(cb); return { id: next }; },
        clearTimer: (h: unknown) => { cleared.push(h); },
      },
    };
  }

  it('ignores a cleared arm\'s callback after a statechange re-arms, and cancels the live arm', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    const { fired, cleared, t } = leakyTimers();
    const cb = vi.fn();
    const cancel = atAudioTime(ctx as never, t, 5, cb);
    // A statechange that finds the context running again re-arms the wait.
    ctx.state = 'suspended';
    ctx._setState('running');
    expect(fired).toHaveLength(2);
    // The first arm's timer was "cleared" but fires anyway: it must not end the second arm's wait.
    fired[0]();
    expect(cb).not.toHaveBeenCalled();
    expect(fired).toHaveLength(2);
    cancel();
    expect(cleared.at(-1)).toEqual({ id: 2 });
    fired[1]();
    fired[0]();
    expect(cb).not.toHaveBeenCalled();
    expect(ctx._listenerCount()).toBe(0);
  });

  it('runs cb at most once however many stale callbacks fire', () => {
    const ctx = createFakeAudioContext();
    ctx.state = 'running';
    const { fired, t } = leakyTimers();
    const cb = vi.fn();
    atAudioTime(ctx as never, t, 0.005, cb);
    ctx.state = 'suspended';
    ctx._setState('running');
    ctx.currentTime = 1;
    fired[1]();
    fired[0]();
    fired[1]();
    expect(cb).toHaveBeenCalledTimes(1);
  });
});

describe('resolveTimers', () => {
  const set = (): number => 1;
  const clear = (): void => {};

  it('answers the caller\'s pair, or the fallback when neither half is given', () => {
    expect(resolveTimers({ setTimer: set, clearTimer: clear })).toEqual({ setTimer: set, clearTimer: clear });
    expect(resolveTimers({})).toBe(defaultTimers);
  });

  it('refuses half a pair', () => {
    expect(() => resolveTimers({ setTimer: set })).toThrow(TypeError);
    expect(() => resolveTimers({ clearTimer: clear })).toThrow(TypeError);
  });
});
