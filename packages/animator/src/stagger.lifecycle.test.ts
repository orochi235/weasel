import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useAnimator } from './useAnimator';

function mountAnimator() {
  let now = 0;
  const frameCbs: ((t: number) => void)[] = [];
  const { result } = renderHook(() => useAnimator({
    now: () => now,
    requestFrame: (cb) => { frameCbs.push(cb); return frameCbs.length; },
    cancelFrame: () => {},
  }));
  const advance = (ms: number): void => {
    const target = now + ms;
    while (now < target) {
      now += Math.min(16, target - now);
      for (const cb of frameCbs.splice(0)) cb(now);
    }
  };
  return { animator: result.current, advance };
}

describe('animator.stagger: canceling', () => {
  it('cancels every child though one child cancel throws', () => {
    const { animator, advance } = mountAnimator();
    const ticks = [0, 0];
    const handle = animator.stagger([0, 1], 0, (_, i) => animator.tween({
      from: 0, to: 1, ms: 100, onTick: () => { ticks[i]! += 1; },
      onCancel: i === 0 ? () => { throw new Error('boom'); } : undefined,
    }));
    advance(16);
    expect(() => handle.cancel()).toThrow('boom');
    const after = ticks.slice();
    advance(48);
    expect(ticks).toEqual(after);
    expect(animator.isActive()).toBe(false);
  });
});

describe('animator.stagger: pausing from an item', () => {
  it('holds the rest of a frame\'s due items once an item pauses the stagger', () => {
    const { animator, advance } = mountAnimator();
    const started: number[] = [];
    let handle: ReturnType<typeof animator.stagger> | null = null;
    handle = animator.stagger([0, 1], () => 50, (_, i) => {
      started.push(i);
      if (i === 0) handle!.pause();
      return animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {} });
    });
    advance(64);
    expect(started).toEqual([0]);
    handle.resume();
    advance(16);
    expect(started).toEqual([0, 1]);
  });
});
