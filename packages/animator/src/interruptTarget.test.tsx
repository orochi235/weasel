import { describe, expect, it } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import { useAnimator } from './useAnimator';
import { createTarget, type Target } from './target';

function setup() {
  let now = 0;
  const callbacks = new Map<number, (t: number) => void>();
  let next = 1;
  const clock = {
    now: () => now,
    requestFrame: (cb: (t: number) => void): number => { callbacks.set(next, cb); return next++; },
    cancelFrame: (h: number): void => { callbacks.delete(h); },
  };
  const { result } = renderHook(() => useAnimator(clock));
  const step = (ms: number): void => act(() => {
    now += ms;
    const due = [...callbacks.values()];
    callbacks.clear();
    for (const cb of due) cb(now);
  });
  return { animator: result.current, step };
}

function box(start = 0): { committed: number; target: Target<number> } {
  const b = { committed: start, target: null as unknown as Target<number> };
  b.target = createTarget<number>({ get: () => b.committed, set: (v) => { b.committed = v; }, show: () => {} });
  return b;
}

describe("interrupt: 'target'", () => {
  it('leaves an animation under the same key on another target running', () => {
    const { animator, step } = setup();
    const a = box(0);
    const b = box(0);
    act(() => {
      animator.tween({ target: a.target, to: 100, ms: 1000, easing: linear, cancelKey: 'k' });
      animator.tween({ target: b.target, to: 100, ms: 1000, easing: linear, cancelKey: 'k' });
    });
    step(0);
    step(500);
    act(() => { animator.spring({ target: a.target, to: 0, cancelKey: 'k', interrupt: 'target', preset: 'stiff' }); });
    expect(animator.live().filter((r) => r.key === 'k')).toHaveLength(2);
    step(250);
    expect(b.target.read()).toBeCloseTo(75, 6);
    step(250);
    expect(b.target.read()).toBeCloseTo(100, 6);
    expect(b.target.active).toBe(false);
  });

  it("interrupts its own target's holders and starts at their velocity", () => {
    const { animator, step } = setup();
    const a = box(0);
    act(() => { animator.tween({ target: a.target, to: 100, ms: 1000, easing: linear, cancelKey: 'k' }); });
    step(0);
    step(500);
    const at = a.target.read();
    act(() => { animator.spring({ target: a.target, to: at, cancelKey: 'k', interrupt: 'target', stiffness: 1, damping: 1, mass: 1 }); });
    expect(animator.live()).toHaveLength(1);
    step(10);
    // The tween was moving at 100 a second: a soft spring leaves that speed almost untouched.
    expect(a.target.read() - at).toBeGreaterThan(0.9);
  });

  it('reaches every target through cancelKey all the same', () => {
    const { animator, step } = setup();
    const a = box(0);
    const b = box(0);
    act(() => {
      animator.tween({ target: a.target, to: 100, ms: 1000, easing: linear, cancelKey: 'k', interrupt: 'target' });
      animator.tween({ target: b.target, to: 100, ms: 1000, easing: linear, cancelKey: 'k', interrupt: 'target' });
    });
    step(0);
    expect(animator.live()).toHaveLength(2);
    act(() => { animator.cancelKey('k'); });
    expect(animator.isActive('k')).toBe(false);
  });

  it("lets a hold take its own target's key and leave another's", () => {
    const { animator, step } = setup();
    const a = box(0);
    const b = box(0);
    act(() => {
      animator.tween({ target: a.target, to: 100, ms: 1000, easing: linear, cancelKey: 'k' });
      animator.tween({ target: b.target, to: 100, ms: 1000, easing: linear, cancelKey: 'k' });
    });
    step(0);
    act(() => { animator.hold({ target: a.target, value: 40, cancelKey: 'k', interrupt: 'target' }); });
    expect(animator.live().map((r) => r.kind).sort()).toEqual(['hold', 'tween']);
    step(500);
    expect(a.target.read()).toBeCloseTo(40, 6);
    expect(b.target.read()).toBeCloseTo(50, 6);
  });
});
