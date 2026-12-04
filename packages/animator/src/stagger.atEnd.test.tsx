import { describe, expect, it } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import { useAnimator } from './useAnimator';
import { createTarget } from './target';

function setup() {
  let now = 0;
  const callbacks = new Map<number, (t: number) => void>();
  let next = 1;
  const clock = {
    now: () => now,
    requestFrame: (cb: (t: number) => void): number => { callbacks.set(next, cb); return next++; },
    cancelFrame: (h: number): void => { callbacks.delete(h); },
  };
  const step = (ms: number) => act(() => {
    now += ms;
    const due = Array.from(callbacks.values());
    callbacks.clear();
    for (const cb of due) cb(now);
  });
  const { result } = renderHook(() => useAnimator(clock));
  return { animator: result.current, step };
}

describe('a stagger started at its end', () => {
  it('starts every item at its end and runs them all back', () => {
    const { animator, step } = setup();
    let a = 0;
    let b = 0;
    const ta = createTarget<number>({ get: () => a, set: (v) => { a = v; } });
    const tb = createTarget<number>({ get: () => b, set: (v) => { b = v; } });
    const passes: number[] = [];
    act(() => {
      animator.loop((pass, next) => {
        passes.push(pass);
        let done = 0;
        return animator.stagger([ta, tb], 300, (t) => animator.tween({
          target: t, from: 0, to: 100, ms: 1000, easing: linear, onDone: () => { if (++done === 2) next(); },
        }));
      }, { count: 2 });
    });
    step(0);
    step(300);
    step(1000);
    step(300);
    step(200);
    expect(passes).toEqual([0, 1]);
    act(() => { animator.setTimeScale(-1); });
    step(500);
    expect(passes).toEqual([0, 1, 0]);
    expect(ta.read()).toBe(100);
    expect(tb.read()).toBe(100);
    step(250);
    expect(ta.read()).toBeCloseTo(75, 6);
    expect(tb.read()).toBeCloseTo(75, 6);
    expect(animator.isActive()).toBe(true);
  });

  it('runs its other items back when one item\'s handle has already ended', () => {
    const { animator, step } = setup();
    let b = 0;
    const tb = createTarget<number>({ get: () => b, set: (v) => { b = v; } });
    const passes: number[] = [];
    act(() => {
      animator.loop((pass, next) => {
        passes.push(pass);
        return animator.stagger(['gone', 'live'], 300, (item) => {
          if (item === 'gone') {
            const h = animator.tween({ from: 0, to: 1, ms: 10, onTick: () => {} });
            h.cancel();
            return h;
          }
          return animator.tween({ target: tb, from: 0, to: 100, ms: 1000, easing: linear, onDone: next });
        });
      }, { count: 2 });
    });
    step(0);
    step(300);
    step(1000);
    step(500);
    expect(passes).toEqual([0, 1]);
    act(() => { animator.setTimeScale(-1); });
    step(500);
    expect(passes).toEqual([0, 1, 0]);
    step(250);
    expect(tb.read()).toBeCloseTo(75, 6);
    expect(animator.isActive()).toBe(true);
  });
});
