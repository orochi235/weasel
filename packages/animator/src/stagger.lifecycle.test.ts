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

describe('animator.stagger: which items it counts', () => {
  it('ends once its items end, counting no hole of a sparse array', () => {
    const { animator, advance } = mountAnimator();
    const items: number[] = [];
    items[2] = 7;
    const started: number[] = [];
    animator.stagger(items, 0, (_, i) => {
      started.push(i);
      return animator.tween({ from: 0, to: 1, ms: 32, onTick: () => {} });
    }, { cancelKey: 's' });
    advance(64);
    expect(started).toEqual([2]);
    expect(animator.isActive('s')).toBe(false);
  });

  it('runs the items it was given though an item removes a later one from the array', () => {
    const { animator, advance } = mountAnimator();
    const items = ['a', 'b'];
    const started: string[] = [];
    animator.stagger(items, 0, (item) => {
      started.push(item);
      if (item === 'a') items.pop();
      return animator.tween({ from: 0, to: 1, ms: 32, onTick: () => {} });
    }, { cancelKey: 's' });
    advance(64);
    expect(started).toEqual(['a', 'b']);
    expect(animator.isActive('s')).toBe(false);
  });
});

describe('animator.stagger: changed from its own start event', () => {
  it('starts no item once a start watcher cancels it', () => {
    const { animator, advance } = mountAnimator();
    animator.watch((e) => {
      if (e.type === 'start' && e.animation.key === 'intro') animator.cancelKey('intro');
    });
    const started: number[] = [];
    animator.stagger([0, 1], 50, (_, i) => {
      started.push(i);
      return animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {} });
    }, { cancelKey: 'intro' });
    advance(128);
    expect(started).toEqual([]);
    expect(animator.isActive()).toBe(false);
  });

  it('pauses its first items once a start watcher pauses it', () => {
    const { animator, advance } = mountAnimator();
    animator.watch((e) => {
      if (e.type === 'start' && e.animation.key === 'intro') animator.pauseKey('intro');
    });
    const seen: number[] = [];
    const handle = animator.stagger([0], 0, () => animator.tween({
      from: 0, to: 1, ms: 100, easing: (t) => t, onTick: (v) => { seen.push(v); },
    }), { cancelKey: 'intro' });
    advance(64);
    expect(seen.filter((v) => v > 0)).toEqual([]);
    handle.resume();
    advance(32);
    expect(seen.some((v) => v > 0)).toBe(true);
  });
});

describe('animator.loop: changed from its own start event', () => {
  it('starts no pass once a start watcher cancels it', () => {
    const { animator, advance } = mountAnimator();
    animator.watch((e) => {
      if (e.type === 'start' && e.animation.key === 'intro') animator.cancelKey('intro');
    });
    const passes: number[] = [];
    animator.loop((i, next) => {
      passes.push(i);
      return animator.tween({ from: 0, to: 1, ms: 32, onTick: () => {}, onDone: next });
    }, { cancelKey: 'intro', count: 2 });
    advance(96);
    expect(passes).toEqual([]);
    expect(animator.isActive()).toBe(false);
  });
});
