import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import { useAnimator } from '../useAnimator';
import { createTarget } from '../target';
import type { Animator, AnimationHandle } from '../types';

function setup() {
  const cbs: ((t: number) => void)[] = [];
  let clock = 0;
  const { result } = renderHook(() => useAnimator({
    requestFrame: (cb) => { cbs.push(cb); return cbs.length; },
    cancelFrame: () => {},
    now: () => clock,
  }));
  const frame = (t: number) => {
    clock = t;
    act(() => { for (const cb of cbs.splice(0)) cb(t); });
  };
  return { animator: (): Animator => result.current, frame };
}

afterEach(() => { vi.restoreAllMocks(); });

describe('an animation that finishes on a frame', () => {
  it('reports its end and runs its onDone once every animation has ticked that frame', () => {
    const { animator, frame } = setup();
    const log: string[] = [];
    let v = 0;
    const box = createTarget<number>({ get: () => v, set: (x) => { v = x; } });
    act(() => {
      animator().watch((e) => { if (e.type === 'end') log.push(`end ${e.animation.label}`); });
      animator().tween({ target: box, to: 1, ms: 10, easing: linear, label: 'short', onDone: () => log.push('done short') });
      animator().tween<number>({
        from: 0, to: 1, ms: 100, easing: linear, label: 'long', onTick: () => log.push('tick long'),
      });
    });
    frame(0);
    log.length = 0;
    frame(10);
    expect(log).toEqual(['tick long', 'end short', 'done short']);
  });

  it('ends rather than cancels when a later tick that frame cancels it', () => {
    const { animator, frame } = setup();
    const events: string[] = [];
    let done = 0;
    let canceled = 0;
    let short: AnimationHandle | null = null;
    act(() => {
      animator().watch((e) => { if (e.animation.label === 'short') events.push(e.type); });
      short = animator().tween<number>({
        from: 0, to: 1, ms: 10, label: 'short', onTick: () => {}, onDone: () => { done += 1; }, onCancel: () => { canceled += 1; },
      });
      animator().tween<number>({ from: 0, to: 1, ms: 100, onTick: (x) => { if (x > 0) short?.cancel(); } });
    });
    frame(0);
    frame(10);
    expect(events).toEqual(['start', 'end']);
    expect(done).toBe(1);
    expect(canceled).toBe(0);
    expect(animator().live()).toHaveLength(1);
  });

  it('runs the next onDone when one throws, after an end and then an error for the thrower', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { animator, frame } = setup();
    const events: string[] = [];
    let second = 0;
    act(() => {
      animator().watch((e) => { if (e.type !== 'start') events.push(`${e.type} ${e.animation.label}`); });
      animator().tween<number>({ from: 0, to: 1, ms: 10, label: 'a', onTick: () => {}, onDone: () => { throw new Error('a'); } });
      animator().tween<number>({ from: 0, to: 1, ms: 10, label: 'b', onTick: () => {}, onDone: () => { second += 1; } });
    });
    frame(0);
    frame(10);
    expect(events).toEqual(['end a', 'error a', 'end b']);
    expect(second).toBe(1);
    expect(animator().isActive()).toBe(false);
  });
});
