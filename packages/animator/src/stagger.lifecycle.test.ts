import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useAnimator } from './useAnimator';
import type { AnimationHandle } from './types';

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
  return { animator: result.current, advance, now: () => now };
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

describe('animator.stagger: nested in a stagger that starts it late', () => {
  it('counts its delays from when the outer item came due', () => {
    const { animator, advance, now } = mountAnimator();
    const starts: Record<string, number> = {};
    const first: number[] = [];
    animator.stagger([0, 1], (i) => i * 100, (_, i) => (i === 0
      ? animator.tween({ from: 0, to: 1, ms: 10, onTick: () => {} })
      : animator.stagger(['a', 'b'], (j) => j * 100, (item) => {
        starts[item] = now();
        return animator.tween({
          from: 0, to: 1, ms: 100, easing: (t) => t,
          onTick: (v) => { if (item === 'a') first.push(v); },
        });
      })));
    advance(320);
    // The outer item came due at 100 and its frame came at 112: 'a' starts 12 ms in, and 'b' is due at 200.
    expect(starts.a).toBe(112);
    expect(first[0]).toBeCloseTo(0.28, 5);
    expect(starts.b).toBe(208);
  });
});

describe('animator.loop: nested in a stagger that starts it late', () => {
  it('starts its first pass as far in as the outer item came due before', () => {
    const { animator, advance } = mountAnimator();
    const first: number[] = [];
    animator.stagger([0, 1], (i) => i * 100, (_, i) => (i === 0
      ? animator.tween({ from: 0, to: 1, ms: 10, onTick: () => {} })
      : animator.loop((pass, next) => animator.tween({
        from: 0, to: 1, ms: 100, easing: (t) => t,
        onTick: (v) => { if (pass === 0) first.push(v); }, onDone: next,
      }), { count: 1 })));
    advance(160);
    // Due at 100, its frame at 112: the pass's first tick, a frame later, is 28 ms in.
    expect(first[0]).toBeCloseTo(0.28, 5);
  });
});

describe('composites: another animator\'s animation', () => {
  /** A tween on `other` whose id `animator` has never issued. */
  const foreign = (other: ReturnType<typeof mountAnimator>['animator']) => {
    for (let k = 0; k < 4; k++) other.tween({ from: 0, to: 1, ms: 10, onTick: () => {} });
    return other.tween({ from: 0, to: 1, ms: 100, onTick: () => {} });
  };

  it('refuses one a stagger item returns, naming the item, and ends the stagger', () => {
    const { animator } = mountAnimator();
    const { animator: other } = mountAnimator();
    expect(() => animator.stagger([0, 1], 0, (_, i) => (i === 0
      ? animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {} })
      : foreign(other)), { cancelKey: 's' })).toThrow(/item 1's factory returned another animator's animation/);
    expect(animator.isActive()).toBe(false);
  });

  it('refuses one a loop pass returns', () => {
    const { animator } = mountAnimator();
    const { animator: other } = mountAnimator();
    expect(() => animator.loop(() => foreign(other), { cancelKey: 'l' }))
      .toThrow(/pass 0's factory returned another animator's animation/);
    expect(animator.isActive()).toBe(false);
  });

  it('refuses one from an animator that has issued no more ids than this one', () => {
    const { animator } = mountAnimator();
    const { animator: other } = mountAnimator();
    expect(() => animator.loop(() => other.tween({ from: 0, to: 1, ms: 100, onTick: () => {} }), { cancelKey: 'l' }))
      .toThrow(/pass 0's factory returned another animator's animation/);
  });
});

it('holds immediately due items when the first pauses the stagger', () => {
  const { animator, advance } = mountAnimator();
  const started: number[] = [];
  animator.stagger([0, 1], 0, (item) => {
    started.push(item);
    if (item === 0) animator.pauseKey('items');
    return animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {} });
  }, { cancelKey: 'items' });
  expect(started).toEqual([0]);
  animator.resumeKey('items');
  advance(16);
  expect(started).toEqual([0, 1]);
});

it('cleans up a throwing factory and preserves its error', () => {
  const { animator } = mountAnimator();
  expect(() => animator.stagger([0, 1], 0, (item) => {
    const handle = animator.tween({
      from: 0, to: 1, ms: 100, onTick: () => {},
      onCancel: () => { throw new Error('cleanup'); },
    });
    if (item === 1) throw new Error('factory');
    return handle;
  })).toThrow('factory');
  expect(animator.isActive()).toBe(false);
});

it('rejects a delayed factory returning its own stagger', () => {
  const { animator, advance } = mountAnimator();
  const handle: AnimationHandle = animator.stagger([0], () => 16, () => handle);
  advance(16);
  expect(animator.isActive()).toBe(false);
});

it.each(['pause', 'reverse'] as const)('defers a queued start after a same-frame %s', (change) => {
  const { animator, advance } = mountAnimator();
  const started: number[] = [];
  animator.stagger([0, 1], 16, (item) => {
    started.push(item);
    return animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {} });
  });
  animator.tween({
    from: 0, to: 1, ms: 16, onTick: () => {},
    onDone: () => {
      if (change === 'pause') animator.pause();
      else animator.setTimeScale(-1);
    },
  });
  advance(16);
  expect(started).toEqual([0]);
  animator.resume();
  animator.setTimeScale(1);
  advance(16);
  expect(started).toEqual([0, 1]);
});

it('starts overdue nested items in due-time order', () => {
  const { animator, advance } = mountAnimator();
  const started: number[] = [];
  animator.stagger([0], () => 4, () => animator.stagger([10, 0], (delay) => delay === 0 ? 10 : 0, (item) => {
    started.push(item);
    return animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {} });
  }));
  advance(16);
  expect(started).toEqual([0, 10]);
});

it('starts an item as far in as its delay is below 0', () => {
  const { animator, advance } = mountAnimator();
  const seen: number[] = [];
  animator.stagger([0], () => -50, () => animator.tween({
    from: 0, to: 1, ms: 100, easing: (t) => t, onTick: (v) => { seen.push(v); },
  }));
  advance(16);
  expect(seen[0]).toBeCloseTo(0.66, 5);
});
