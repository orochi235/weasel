import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useAnimator } from './useAnimator';

function mountAnimator() {
  let now = 0;
  const frameCbs: ((t: number) => void)[] = [];
  const { result } = renderHook(() =>
    useAnimator({
      now: () => now,
      requestFrame: (cb) => {
        frameCbs.push(cb);
        return frameCbs.length;
      },
      cancelFrame: () => {},
    }),
  );
  const advance = (ms: number): void => {
    const target = now + ms;
    // 16ms steps, so animation ticks resemble what a real rAF loop would produce.
    while (now < target) {
      const step = Math.min(16, target - now);
      now += step;
      const due = frameCbs.splice(0);
      for (const cb of due) cb(now);
    }
  };
  /** Time passes with no frame, as in a hidden tab. */
  const skip = (ms: number): void => { now += ms; };
  return { animator: result.current, advance, skip };
}

describe('animator.stagger', () => {
  it('factory form fires each child at the right delay', () => {
    const { animator, advance } = mountAnimator();
    const starts: Array<{ item: string; t: number }> = [];
    let elapsed = 0;
    animator.stagger(['a', 'b', 'c'], 50, (item) => {
      starts.push({ item, t: elapsed });
      return animator.tween({
        from: 0,
        to: 1,
        ms: 10,
        easing: (t) => t,
        onTick: () => {},
      });
    });
    // index 0 fires immediately (delay 0).
    expect(starts.map((s) => s.item)).toEqual(['a']);
    elapsed = 50;
    advance(50);
    expect(starts.map((s) => s.item)).toEqual(['a', 'b']);
    elapsed = 100;
    advance(50);
    expect(starts.map((s) => s.item)).toEqual(['a', 'b', 'c']);
  });

  it('builder .tween closes over per-item options', () => {
    const { animator, advance } = mountAnimator();
    const results: Array<{ item: string; v: number; i: number }> = [];
    animator
      .stagger(['a', 'b', 'c'], 0)
      .tween({
        from: 0,
        to: (_item, i) => (i + 1) * 10,
        ms: 100,
        easing: (t) => t,
        onTick: (v, item, i) => results.push({ item, v, i }),
      });
    // All three start immediately (delay = 0); each tween runs 100ms to its
    // per-item `to`. Advance well past completion.
    for (let i = 0; i < 20; i++) advance(16);
    const finals: Record<string, number> = {};
    for (const r of results) finals[r.item] = r.v;
    expect(finals.a).toBeCloseTo(10, 0);
    expect(finals.b).toBeCloseTo(20, 0);
    expect(finals.c).toBeCloseTo(30, 0);
  });

  it('starts an item that came due between frames as far in as it is late', () => {
    const { animator, advance } = mountAnimator();
    const last: Record<string, number> = {};
    animator.stagger(['a', 'b', 'c'], 10).tween({
      from: 0, to: 100, ms: 100, easing: (t) => t,
      onTick: (v, item) => { last[item] = v; },
    });
    // Frames at 16, 32 and 48: b comes due at 10 and c at 20, each started at the frame after.
    advance(48);
    expect(last.a).toBeCloseTo(48, 3);
    expect(last.b).toBeCloseTo(38, 3);
    expect(last.c).toBeCloseTo(28, 3);
  });

  it('registers the stagger handle so animator.cancel works', () => {
    const { animator, advance } = mountAnimator();
    const starts: string[] = [];
    const handle = animator.stagger(['a', 'b', 'c'], 100, (item) => {
      starts.push(item);
      return animator.tween({
        from: 0,
        to: 1,
        ms: 10_000,
        easing: (t) => t,
        onTick: () => {},
      });
    });
    advance(50);
    expect(animator.isActive()).toBe(true);
    animator.cancel(handle);
    advance(500);
    expect(starts).toEqual(['a']);
    expect(animator.isActive()).toBe(false);
  });

  it('cancelKey on a stagger cancels via animator.cancelKey + isActive(key)', () => {
    const { animator, advance } = mountAnimator();
    const starts: string[] = [];
    animator.stagger(['a', 'b', 'c'], 100, (item) => {
      starts.push(item);
      return animator.tween({
        from: 0,
        to: 1,
        ms: 10_000,
        easing: (t) => t,
        onTick: () => {},
      });
    }, { cancelKey: 'foo' });
    advance(50);
    expect(animator.isActive('foo')).toBe(true);
    animator.cancelKey('foo');
    advance(500);
    expect(starts).toEqual(['a']);
    expect(animator.isActive('foo')).toBe(false);
  });

  it('stagger completes naturally and deregisters from the animator', () => {
    const { animator, advance } = mountAnimator();
    animator.stagger(['a', 'b', 'c'], 50, () =>
      animator.tween({
        from: 0,
        to: 1,
        ms: 10,
        easing: (t) => t,
        onTick: () => {},
      }),
    );
    for (let i = 0; i < 50; i++) advance(16);
    expect(animator.isActive()).toBe(false);
  });

  it('pause freezes pending stagger timers; resume continues from frozen point', () => {
    const { animator, advance } = mountAnimator();
    const fires: string[] = [];
    const handle = animator.stagger(['a', 'b', 'c'], 100, (item) => {
      fires.push(item);
      return animator.tween({ from: 0, to: 1, ms: 10, easing: (t) => t, onTick: () => {} });
    });
    advance(50);
    handle.pause();
    advance(1000);
    // 'a' fired at t=0 before pause; 'b' and 'c' should be frozen.
    expect(fires).toEqual(['a']);
    handle.resume();
    advance(50);
    expect(fires).toEqual(['a', 'b']);
    advance(100);
    expect(fires).toEqual(['a', 'b', 'c']);
  });

  it('cancel cancels pending timers and in-flight children', () => {
    const { animator, advance } = mountAnimator();
    const starts: string[] = [];
    const handle = animator.stagger(['a', 'b', 'c'], 100, (item) => {
      starts.push(item);
      return animator.tween({
        from: 0,
        to: 1,
        ms: 10_000,
        easing: (t) => t,
        onTick: () => {},
      });
    });
    // 'a' starts immediately. Advance 50ms; 'b' is still pending.
    advance(50);
    expect(starts).toEqual(['a']);
    handle.cancel();
    advance(500);
    expect(starts).toEqual(['a']);
    expect(animator.isActive()).toBe(false);
  });

  it('completes when a factory returns a composite that already finished', () => {
    const { animator, advance } = mountAnimator();
    const groups: number[][] = [[], [1]];
    const handle = animator.stagger(groups, 0, (group) =>
      animator.stagger(group, 0, () =>
        animator.tween({ from: 0, to: 1, ms: 50, onTick: () => {} }),
      ),
    );
    advance(200);
    expect(animator.isActive()).toBe(false);
    handle.cancel();
  });

  it('pauseKey holds back the items still waiting and freezes the ones running', () => {
    const { animator, advance } = mountAnimator();
    const started: number[] = [];
    const samples: number[] = [];
    animator.stagger([0, 1, 2], 100, (item) => {
      started.push(item);
      return animator.tween({
        from: 0, to: 100, ms: 1000, easing: (t) => t,
        onTick: (v) => { if (item === 0) samples.push(v); },
      });
    }, { cancelKey: 'cascade' });
    advance(48);
    animator.pauseKey('cascade');
    const frozen = samples[samples.length - 1]!;
    advance(400);
    expect(started).toEqual([0]);
    expect(samples[samples.length - 1]).toBeCloseTo(frozen, 1);
    animator.resumeKey('cascade');
    advance(400);
    expect(started).toEqual([0, 1, 2]);
    animator.cancelKey('cascade');
  });

  const cascade = (animator: ReturnType<typeof mountAnimator>['animator'], started: number[]) =>
    animator.stagger([0, 1, 2], 100, (item) => {
      started.push(item);
      return animator.tween({ from: 0, to: 1, ms: 10, easing: (t) => t, onTick: () => {} });
    });

  it('a global pause holds back the items still waiting', () => {
    const { animator, advance } = mountAnimator();
    const started: number[] = [];
    cascade(animator, started);
    advance(48);
    animator.pause();
    advance(400);
    expect(started).toEqual([0]);
    animator.resume();
    advance(64);
    expect(started).toEqual([0, 1]);
    advance(100);
    expect(started).toEqual([0, 1, 2]);
  });

  it('the global time scale stretches the delays along with the children', () => {
    const { animator, advance } = mountAnimator();
    const started: number[] = [];
    animator.setTimeScale(0.5);
    cascade(animator, started);
    advance(112);
    expect(started).toEqual([0]);
    advance(96);
    expect(started).toEqual([0, 1]);
  });

  it('its own time scale stretches the delays too', () => {
    const { animator, advance } = mountAnimator();
    const started: number[] = [];
    cascade(animator, started).setTimeScale(0.5);
    advance(112);
    expect(started).toEqual([0]);
    advance(96);
    expect(started).toEqual([0, 1]);
  });

  it('starts nothing while no frame comes', () => {
    const { animator, advance, skip } = mountAnimator();
    const started: number[] = [];
    cascade(animator, started);
    advance(16);
    skip(1000);
    expect(started).toEqual([0]);
  });

  it('starts a waiting item outside the tick, so its factory is not taken for a running animation', () => {
    const { animator, advance } = mountAnimator();
    const ticking: boolean[] = [];
    animator.stagger([0, 1], 50, () => {
      ticking.push(animator.isTicking());
      return animator.tween({ from: 0, to: 1, ms: 10, easing: (t) => t, onTick: () => {} });
    });
    advance(64);
    expect(ticking).toEqual([false, false]);
  });
});

describe('a stagger handle once it has ended', () => {
  it('reads a time scale of 1 and unpaused, as a loop handle does', () => {
    const { animator, advance } = mountAnimator();
    const h = animator.stagger([0, 1], 50, () => animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {} }));
    h.setTimeScale(2);
    expect(h.timeScale()).toBe(2);
    advance(1000);
    expect(animator.isActive()).toBe(false);
    expect(h.timeScale()).toBe(1);
    const paused = animator.stagger([0], 0, () => animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {} }));
    paused.pause();
    expect(paused.isPaused()).toBe(true);
    paused.cancel();
    expect(paused.isPaused()).toBe(false);
  });

  it('starts no more items once an item it started cancels it', () => {
    const { animator } = mountAnimator();
    const started: number[] = [];
    animator.stagger([0, 1, 2], 0, (i) => {
      started.push(i);
      return animator.tween({ from: 0, to: 1, ms: 100, onTick: () => {}, cancelKey: 'k' });
    }, { cancelKey: 'k' });
    expect(started).toEqual([0]);
    expect(animator.isActive()).toBe(false);
  });
});

describe('animator.stagger: function-valued endpoints', () => {
  it('reads a function given for `from` or `to` as the per-item form', () => {
    const { animator, advance } = mountAnimator();
    type Curve = (x: number) => number;
    const flat: Curve = () => 0;
    const steep: Curve = (x) => 2 * x;
    const seen: Curve[] = [];
    // @ts-expect-error a function-valued endpoint is given as `(item, i) => fn`
    animator.stagger(['a'], 0).tween<Curve>({ from: flat, to: steep, ms: 32, interpolate: (a, b, t) => (t < 1 ? a : b), onTick: (v) => { seen.push(v); } });
    animator.stagger(['a'], 0).tween<Curve>({
      from: () => flat, to: () => steep, ms: 32,
      interpolate: (a, b, t) => (t < 1 ? a : b), onTick: (v) => { seen.push(v); },
    });
    advance(64);
    expect(seen).toContain(steep);
  });
});
