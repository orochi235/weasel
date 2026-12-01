import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useAnimator } from './useAnimator';
import { linear } from '@weasel-js/geom';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { createTarget } from './target';
import type { Animator } from './types';
import type { UseAnimatorOptions } from './useAnimatorOptions';

/** Minimal manual rAF codec for deterministic tests. */
function makeClock() {
  let now = 0;
  const callbacks = new Map<number, (t: number) => void>();
  let nextHandle = 1;
  const requestFrame = (cb: (t: number) => void): number => {
    const h = nextHandle++;
    callbacks.set(h, cb);
    return h;
  };
  const cancelFrame = (h: number): void => {
    callbacks.delete(h);
  };
  const advance = (deltaMs: number) => {
    now += deltaMs;
    const due = Array.from(callbacks.entries());
    callbacks.clear();
    for (const [, cb] of due) cb(now);
  };
  return { now: () => now, requestFrame, cancelFrame, advance };
}

describe('useAnimator.tween', () => {
  it('ticks linear values across the duration', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const ticks: number[] = [];
    act(() => {
      result.current.tween<number>({
        from: 0,
        to: 100,
        ms: 1000,
        easing: linear,
        onTick: (v) => ticks.push(v),
      });
    });
    act(() => clock.advance(0));     // first frame at t=0 → value 0
    act(() => clock.advance(500));   // halfway → 50
    act(() => clock.advance(500));   // done → 100
    expect(ticks[0]).toBeCloseTo(0, 6);
    expect(ticks[ticks.length - 1]).toBeCloseTo(100, 6);
    expect(ticks.some((v) => Math.abs(v - 50) < 0.5)).toBe(true);
  });

  it('completes on schedule when the register clock leads the frame clock', () => {
    // `lastRealNow` is seeded from `now()` at register, then compared against
    // the timestamp the frame loop supplies. A browser shares one time origin
    // between the two; jsdom does not, and started them ~600ms apart — so the
    // first delta went hugely negative and `virtualNow` spent dozens of frames
    // climbing back to zero before the tween advanced at all.
    const base = makeClock();
    const clock = { ...base, now: () => base.now() + 5000 };
    const { result } = renderHook(() => useAnimator(clock));
    const ticks: number[] = [];
    act(() => {
      result.current.tween<number>({
        from: 0, to: 100, ms: 100, easing: linear, onTick: (v) => ticks.push(v),
      });
    });
    act(() => base.advance(0));
    act(() => base.advance(50));
    act(() => base.advance(50));
    expect(ticks[ticks.length - 1]).toBeCloseTo(100, 6);
    expect(result.current.isActive()).toBe(false);
  });

  it('calls onDone exactly once and isActive returns false after', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const onDone = vi.fn();
    act(() => {
      result.current.tween({ from: 0, to: 1, ms: 100, onTick: () => {}, onDone });
    });
    act(() => clock.advance(0));
    expect(result.current.isActive()).toBe(true);
    act(() => clock.advance(100));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(result.current.isActive()).toBe(false);
  });

  it('cancel() stops further ticks and skips onDone', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const onTick = vi.fn();
    const onDone = vi.fn();
    let handle!: ReturnType<typeof result.current.tween>;
    act(() => {
      handle = result.current.tween({ from: 0, to: 1, ms: 1000, onTick, onDone });
    });
    act(() => clock.advance(0));
    act(() => clock.advance(100));
    const before = onTick.mock.calls.length;
    act(() => handle.cancel());
    act(() => clock.advance(500));
    expect(onTick.mock.calls.length).toBe(before);
    expect(onDone).not.toHaveBeenCalled();
    expect(result.current.isActive()).toBe(false);
  });

  it('skips onDone when the final onTick cancels the tween', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const onDone = vi.fn();
    let handle!: ReturnType<typeof result.current.tween>;
    act(() => {
      handle = result.current.tween<number>({
        from: 0,
        to: 1,
        ms: 100,
        easing: linear,
        onTick: (v) => { if (v >= 1) handle.cancel(); },
        onDone,
      });
    });
    act(() => clock.advance(0));
    act(() => clock.advance(100));
    expect(onDone).not.toHaveBeenCalled();
    expect(result.current.isActive()).toBe(false);
  });

  it('skips onDone when the final onTick cancels by key', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const onDone = vi.fn();
    act(() => {
      result.current.tween<number>({
        from: 0,
        to: 1,
        ms: 100,
        easing: linear,
        cancelKey: 'k',
        onTick: (v) => { if (v >= 1) result.current.cancelKey('k'); },
        onDone,
      });
    });
    act(() => clock.advance(0));
    act(() => clock.advance(100));
    expect(onDone).not.toHaveBeenCalled();
    expect(result.current.isActive()).toBe(false);
  });

  it('cancelKey collisions cancel the prior animation', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const firstDone = vi.fn();
    const secondDone = vi.fn();
    act(() => {
      result.current.tween({ from: 0, to: 1, ms: 1000, cancelKey: 'k', onTick: () => {}, onDone: firstDone });
    });
    act(() => clock.advance(0));
    act(() => {
      result.current.tween({ from: 0, to: 1, ms: 100, cancelKey: 'k', onTick: () => {}, onDone: secondDone });
    });
    act(() => clock.advance(100));
    expect(firstDone).not.toHaveBeenCalled();
    expect(secondDone).toHaveBeenCalledTimes(1);
  });

  it('rAF stops when no animations remain (no requestFrame after settle)', () => {
    const clock = makeClock();
    const requestSpy = vi.fn(clock.requestFrame);
    const { result } = renderHook(() =>
      useAnimator({ now: clock.now, requestFrame: requestSpy, cancelFrame: clock.cancelFrame }),
    );
    act(() => {
      result.current.tween({ from: 0, to: 1, ms: 100, onTick: () => {} });
    });
    act(() => clock.advance(0));
    act(() => clock.advance(100));
    const callsAfterSettle = requestSpy.mock.calls.length;
    act(() => clock.advance(1000));
    expect(requestSpy.mock.calls.length).toBe(callsAfterSettle);
  });

  it('interpolator factory is built once and invoked with easing(t) per tick', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const factory = vi.fn((from: number, to: number) => (t: number) => from + (to - from) * t);
    const ticks: number[] = [];
    act(() => {
      result.current.tween<number>({
        from: 0,
        to: 100,
        ms: 1000,
        easing: linear,
        interpolator: factory,
        onTick: (v) => ticks.push(v),
      });
    });
    act(() => clock.advance(0));
    act(() => clock.advance(500));
    act(() => clock.advance(500));
    // Factory called exactly once at tween start, regardless of how many ticks fired.
    expect(factory).toHaveBeenCalledTimes(1);
    expect(factory).toHaveBeenCalledWith(0, 100);
    // The factory's returned closure produced expected values.
    expect(ticks[0]).toBeCloseTo(0, 6);
    expect(ticks[ticks.length - 1]).toBeCloseTo(100, 6);
    expect(ticks.some((v) => Math.abs(v - 50) < 0.5)).toBe(true);
  });

  it('interpolator precedence: factory wins over per-tick interpolate', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const perTick = vi.fn((_a: number, _b: number, _t: number) => -999);
    const factory = vi.fn((from: number, to: number) => (t: number) => from + (to - from) * t);
    const ticks: number[] = [];
    act(() => {
      result.current.tween<number>({
        from: 0,
        to: 100,
        ms: 1000,
        easing: linear,
        interpolate: perTick,
        interpolator: factory,
        onTick: (v) => ticks.push(v),
      });
    });
    act(() => clock.advance(500));
    expect(perTick).not.toHaveBeenCalled();
    expect(factory).toHaveBeenCalledTimes(1);
    expect(ticks.every((v) => v >= 0 && v <= 100)).toBe(true);
  });
});

describe('useAnimator.spring', () => {
  it('settles at to within rest threshold', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const ticks: number[] = [];
    const onDone = vi.fn();
    act(() => {
      result.current.spring<number>({
        from: 0,
        to: 100,
        preset: 'stiff',
        onTick: (v) => ticks.push(v),
        onDone,
      });
    });
    // 5s of 16ms frames is more than enough for "stiff" to settle.
    for (let i = 0; i < 320; i++) act(() => clock.advance(16));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(ticks[ticks.length - 1]).toBeCloseTo(100, 1);
  });

  it('honors explicit stiffness/damping/mass over preset', () => {
    const midFlight = (preset?: 'wobbly'): number => {
      const clock = makeClock();
      const { result } = renderHook(() => useAnimator(clock));
      let last = NaN;
      act(() => {
        result.current.spring<number>({
          from: 0, to: 100, preset, stiffness: 500, damping: 30, mass: 2,
          onTick: (v) => { last = v; },
        });
      });
      for (let i = 0; i < 10; i++) act(() => clock.advance(16));
      return last;
    };
    expect(midFlight('wobbly')).toBeCloseTo(midFlight(), 6);
  });

  it('throws for a T that is not numbers, or a `to` shaped unlike `from`', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    expect(() =>
      result.current.spring({ from: { x: 'a' }, to: { x: 'b' }, onTick: () => {} } as never),
    ).toThrow(/plain object of numeric fields/);
    expect(() =>
      result.current.spring<unknown>({ from: { x: 0, y: 0 }, to: [10, 10], onTick: () => {} }),
    ).toThrow(/same shape/);
    expect(result.current.isActive()).toBe(false);
  });
});

describe('physics constants no motion can follow', () => {
  it('throw rather than tick NaN or run away for good', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const onTick = () => {};
    const coast = { from: 0, velocity: 100, onTick };
    expect(() => result.current.spring({ from: 0, to: 10, mass: 0, onTick })).toThrow(/mass is positive/);
    expect(() => result.current.spring({ from: 0, to: 10, mass: -1, onTick })).toThrow(/mass is positive/);
    expect(() => result.current.physics({ from: 0, to: 10, damping: -5, onTick })).toThrow(/mass is positive/);
    expect(() => result.current.spring({ from: 0, to: 10, stiffness: Number.NaN, onTick })).toThrow(/mass is positive/);
    expect(() => result.current.decay({ ...coast, friction: 0 })).toThrow(/friction/);
    expect(() => result.current.decay({ ...coast, friction: 1.5 })).toThrow(/friction/);
    // A coast on a target is solved in closed form, which needs some friction.
    let v = 0;
    const target = createTarget({ get: () => v, set: (n: number) => { v = n; } });
    expect(() => result.current.decay({ target, velocity: 100, friction: 1 })).toThrow(/friction below 1/);
    expect(result.current.isActive()).toBe(false);
  });
});

describe('useAnimator.decay', () => {
  it('integrates velocity with friction until magnitude < threshold', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const ticks: number[] = [];
    const onDone = vi.fn();
    act(() => {
      result.current.decay<number>({
        from: 0,
        velocity: 600, // px/sec
        friction: 0.001,
        threshold: 1,
        onTick: (v) => ticks.push(v),
        onDone,
      });
    });
    for (let i = 0; i < 400; i++) act(() => clock.advance(16));
    expect(onDone).toHaveBeenCalledTimes(1);
    // v0 over the friction's rate, less the little it had left at the threshold.
    expect(ticks[ticks.length - 1]).toBeCloseTo(600 / -Math.log(0.001), 0);
  });

  it('skips immediately when initial |velocity| is below threshold', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const onDone = vi.fn();
    act(() => {
      result.current.decay<number>({
        from: 0,
        velocity: 0.1,
        threshold: 1,
        onTick: () => {},
        onDone,
      });
    });
    act(() => clock.advance(16));
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});

describe('useAnimator unmount cleanup (StrictMode safety)', () => {
  it('cancels in-flight animations and stops the rAF loop on unmount', () => {
    const clock = makeClock();
    const { result, unmount } = renderHook(() => useAnimator(clock));
    const onTick = vi.fn();
    const onDone = vi.fn();
    act(() => {
      result.current.tween<number>({
        from: 0, to: 100, ms: 100, easing: linear, onTick, onDone,
      });
    });
    act(() => clock.advance(16));
    expect(onTick).toHaveBeenCalled();
    const ticksBeforeUnmount = onTick.mock.calls.length;
    unmount();
    act(() => clock.advance(100));
    expect(onTick.mock.calls.length).toBe(ticksBeforeUnmount);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('isActive returns false after unmount even with in-flight animations', () => {
    const clock = makeClock();
    const { result, unmount } = renderHook(() => useAnimator(clock));
    act(() => {
      result.current.tween<number>({
        from: 0, to: 100, ms: 1000, easing: linear, onTick: () => {},
      });
    });
    expect(result.current.isActive()).toBe(true);
    unmount();
    expect(result.current.isActive()).toBe(false);
  });
});

describe('virtual clock — per-handle pause/resume/timeScale', () => {
  it('handle.pause() freezes the tween value at the pause moment', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const values: number[] = [];
    let handle!: ReturnType<typeof result.current.tween>;
    act(() => {
      handle = result.current.tween({
        from: 0, to: 100, ms: 1000,
        easing: (t) => t,
        onTick: (v) => values.push(v),
      });
    });
    act(() => clock.advance(0));      // virtualNow 0 → value ~0
    act(() => clock.advance(250));    // virtualNow 250 → value ~25
    act(() => handle.pause());
    act(() => clock.advance(500));    // 500ms wall time, paused → no advance
    expect(values[values.length - 1]).toBeCloseTo(25, 0);
    act(() => handle.resume());
    act(() => clock.advance(250));    // virtualNow 500 → value ~50
    expect(values[values.length - 1]).toBeCloseTo(50, 0);
  });

  it('animator.pause() freezes every animation', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const a: number[] = [];
    const b: number[] = [];
    act(() => {
      result.current.tween({ from: 0, to: 10, ms: 1000, easing: (t) => t, onTick: (v) => a.push(v) });
      result.current.tween({ from: 0, to: 20, ms: 1000, easing: (t) => t, onTick: (v) => b.push(v) });
    });
    act(() => clock.advance(100));
    act(() => result.current.pause());
    expect(result.current.isPaused()).toBe(true);
    const aBefore = a[a.length - 1];
    const bBefore = b[b.length - 1];
    act(() => clock.advance(500));
    expect(a[a.length - 1]).toBeCloseTo(aBefore, 1);
    expect(b[b.length - 1]).toBeCloseTo(bBefore, 1);
  });

  it('animator.setTimeScale(0.5) halves the animation rate', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const samples: number[] = [];
    act(() => {
      result.current.tween({ from: 0, to: 100, ms: 1000, easing: (t) => t, onTick: (v) => samples.push(v) });
      result.current.setTimeScale(0.5);
    });
    act(() => clock.advance(200));
    expect(samples[samples.length - 1]).toBeCloseTo(10, 0);
  });

  it('pauseKey freezes matching animations only', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const a: number[] = [];
    const b: number[] = [];
    act(() => {
      result.current.tween({ from: 0, to: 10, ms: 1000, easing: (t) => t, cancelKey: 'foo', onTick: (v) => a.push(v) });
      result.current.tween({ from: 0, to: 10, ms: 1000, easing: (t) => t, cancelKey: 'bar', onTick: (v) => b.push(v) });
    });
    act(() => clock.advance(100));
    act(() => result.current.pauseKey('foo'));
    const aFrozen = a[a.length - 1];
    act(() => clock.advance(500));
    expect(a[a.length - 1]).toBeCloseTo(aFrozen, 1);
    expect(b[b.length - 1]).toBeGreaterThan(aFrozen);
  });

  it('resumeKey unfreezes only the matching cancelKey', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const a: number[] = [];
    const b: number[] = [];
    act(() => {
      result.current.tween({ from: 0, to: 10, ms: 1000, easing: (t) => t, cancelKey: 'foo', onTick: (v) => a.push(v) });
      result.current.tween({ from: 0, to: 10, ms: 1000, easing: (t) => t, cancelKey: 'bar', onTick: (v) => b.push(v) });
    });
    act(() => clock.advance(100));
    act(() => {
      result.current.pauseKey('foo');
      result.current.pauseKey('bar');
    });
    const aFrozen = a[a.length - 1];
    const bFrozen = b[b.length - 1];
    act(() => clock.advance(200));
    // Both still frozen.
    expect(a[a.length - 1]).toBeCloseTo(aFrozen, 1);
    expect(b[b.length - 1]).toBeCloseTo(bFrozen, 1);
    act(() => result.current.resumeKey('foo'));
    act(() => clock.advance(200));
    // foo progressed; bar still frozen.
    expect(a[a.length - 1]).toBeGreaterThan(aFrozen);
    expect(b[b.length - 1]).toBeCloseTo(bFrozen, 1);
  });

  it('setTimeScaleByKey scales only the matching cancelKey', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const a: number[] = [];
    const b: number[] = [];
    act(() => {
      result.current.tween({ from: 0, to: 100, ms: 1000, easing: (t) => t, cancelKey: 'foo', onTick: (v) => a.push(v) });
      result.current.tween({ from: 0, to: 100, ms: 1000, easing: (t) => t, cancelKey: 'bar', onTick: (v) => b.push(v) });
    });
    act(() => clock.advance(0));
    act(() => result.current.setTimeScaleByKey('foo', 0.5));
    act(() => clock.advance(200));
    // foo advanced ~100ms of virtual time (0.5x), bar advanced ~200ms (1x).
    expect(a[a.length - 1]).toBeCloseTo(10, 0);
    expect(b[b.length - 1]).toBeCloseTo(20, 0);
  });

  it('handle.timeScale() reads back the scale, defaulting to 1', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    let handle!: ReturnType<typeof result.current.tween>;
    act(() => {
      handle = result.current.tween({
        from: 0, to: 100, ms: 1000, easing: (t) => t, onTick: () => {},
      });
    });
    expect(handle.timeScale()).toBe(1);
    act(() => handle.setTimeScale(0.5));
    expect(handle.timeScale()).toBe(0.5);
  });

  it('handle.timeScale() reports 1 once the animation has finished', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    let handle!: ReturnType<typeof result.current.tween>;
    act(() => {
      handle = result.current.tween({
        from: 0, to: 100, ms: 100, easing: (t) => t, onTick: () => {},
      });
    });
    act(() => handle.setTimeScale(2));
    act(() => clock.advance(0));
    act(() => clock.advance(100));
    expect(handle.timeScale()).toBe(1);
  });

  it('animator.timeScale() reads back the global scale', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    expect(result.current.timeScale()).toBe(1);
    act(() => result.current.setTimeScale(3));
    expect(result.current.timeScale()).toBe(3);
  });
});

describe('useAnimator.colorOverrides', () => {
  it('exposes a ColorOverrideRegistry instance', () => {
    const { result } = renderHook(() => useAnimator());
    expect(result.current.colorOverrides).toBeDefined();
    result.current.colorOverrides.set('x', 'fill', [1, 2, 3, 4]);
    expect(result.current.colorOverrides.get('x', 'fill')).toEqual([1, 2, 3, 4]);
  });

  it('clears overrides on unmount', () => {
    const { result, unmount } = renderHook(() => useAnimator());
    const registry = result.current.colorOverrides;
    registry.set('x', 'fill', [1, 2, 3, 4]);
    unmount();
    expect(registry.get('x', 'fill')).toBeUndefined();
  });
});

describe('useAnimator.physics', () => {
  it('with `to` set matches spring numerically (parity)', () => {
    const clockA = makeClock();
    const { result: ra } = renderHook(() => useAnimator(clockA));
    const clockB = makeClock();
    const { result: rb } = renderHook(() => useAnimator(clockB));
    const springValues: number[] = [];
    const physicsValues: number[] = [];
    act(() => {
      ra.current.spring({
        from: 0, to: 100, stiffness: 170, damping: 26, mass: 1,
        onTick: (v) => springValues.push(v),
      });
      rb.current.physics({
        from: 0, to: 100, stiffness: 170, damping: 26, mass: 1,
        onTick: (v) => physicsValues.push(v),
      });
    });
    for (let i = 0; i < 30; i++) {
      act(() => clockA.advance(16));
      act(() => clockB.advance(16));
    }
    expect(physicsValues.length).toBe(springValues.length);
    for (let i = 0; i < springValues.length; i++) {
      expect(physicsValues[i]).toBeCloseTo(springValues[i], 5);
    }
  });

  /** A default numeric spring from 0 to 100, ticked first after `wait` ms, then every `step` ms
   *  until `until` ms after registration. Returns the last value it emitted. */
  const runSpring = (step: number, until: number, wait = 0): number => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    let last = NaN;
    act(() => { result.current.spring<number>({ from: 0, to: 100, stiffness: 170, damping: 26, mass: 1, onTick: (v) => { last = v; } }); });
    act(() => clock.advance(wait));
    for (let t = wait; t < until; t += step) act(() => clock.advance(step));
    return last;
  };

  it('a numeric spring lands where the closed form puts it, at any frame rate', () => {
    // 231 ms is a whole number of frames at either rate.
    expect(runSpring(7, 231)).toBeCloseTo(runSpring(33, 231), 6);
  });

  it('a numeric spring is at the analytic underdamped position', () => {
    const k = 170, c = 26, m = 1, from = 0, to = 100, t = 0.231;
    const w = Math.sqrt(k / m);
    const zeta = c / (2 * Math.sqrt(k * m));
    const wd = w * Math.sqrt(1 - zeta * zeta);
    const x = to - (to - from) * Math.exp(-zeta * w * t) * (Math.cos(wd * t) + ((zeta * w) / wd) * Math.sin(wd * t));
    expect(runSpring(7, 231)).toBeCloseTo(x, 6);
  });

  it('a spring first ticked after a wait reads the motion it made during the wait', () => {
    expect(runSpring(100, 100, 100)).toBeCloseTo(runSpring(100, 100, 0), 6);
  });

  it('with `to: null` behaves as exponential decay', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const samples: number[] = [];
    act(() => {
      result.current.physics({
        from: 0, to: null, velocity: 100,
        stiffness: 0, damping: 1, mass: 1,
        onTick: (v) => samples.push(v),
      });
    });
    for (let i = 0; i < 60; i++) act(() => clock.advance(16));
    // With c/m = 1, position asymptotes toward v0 * m/c = 100.
    expect(samples[samples.length - 1]).toBeGreaterThan(50);
    expect(samples[samples.length - 1]).toBeLessThan(105);
  });

  it('refuses a `to` with no stiffness to reach it, at start and on setTarget', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    expect(() => result.current.physics({ from: 0, to: 100, stiffness: 0, onTick: () => {} })).toThrow(/stiffness above 0/);
    let handle!: ReturnType<typeof result.current.physics<number>>;
    act(() => {
      handle = result.current.physics<number>({ from: 0, to: null, velocity: 10, stiffness: 0, damping: 1, mass: 1, onTick: () => {} });
    });
    expect(() => handle.setTarget(5)).toThrow(/stiffness above 0/);
    expect(() => handle.setTarget(null)).not.toThrow();
  });

  it('setTarget retargets mid-flight, eventually converging on new target', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const samples: number[] = [];
    let handle!: ReturnType<typeof result.current.physics<number>>;
    act(() => {
      handle = result.current.physics<number>({
        from: 0, to: 100, stiffness: 170, damping: 26, mass: 1,
        onTick: (v) => samples.push(v),
      });
    });
    for (let i = 0; i < 10; i++) act(() => clock.advance(16));
    act(() => handle.setTarget(0));
    for (let i = 0; i < 120; i++) act(() => clock.advance(16));
    expect(samples[samples.length - 1]).toBeCloseTo(0, 0);
  });

  it('setVelocity kicks the animation mid-flight', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const samples: number[] = [];
    let handle!: ReturnType<typeof result.current.physics<number>>;
    act(() => {
      handle = result.current.physics<number>({
        from: 0, to: null, velocity: 0,
        stiffness: 0, damping: 1, mass: 1,
        restThreshold: 0,
        onTick: (v) => samples.push(v),
      });
    });
    act(() => clock.advance(16)); // first tick, position 0, velocity 0
    const beforeKick = samples[samples.length - 1];
    act(() => handle.setVelocity(100));
    for (let i = 0; i < 30; i++) act(() => clock.advance(16));
    expect(samples[samples.length - 1]).toBeGreaterThan(beforeKick + 10);
  });

  it('setTarget throws on a target shaped differently from `from`', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    let handle!: ReturnType<typeof result.current.physics<number[]>>;
    act(() => {
      handle = result.current.physics<number[]>({ from: [0, 0], to: [10, 10], onTick: () => {} });
    });
    act(() => clock.advance(16));
    expect(() => handle.setTarget([1, 2, 3])).toThrow(/shape/);
  });

  it('setVelocity throws on a velocity shaped differently from `from`', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    let handle!: ReturnType<typeof result.current.physics<number[]>>;
    act(() => {
      handle = result.current.physics<number[]>({ from: [0, 0], to: [10, 10], onTick: () => {} });
    });
    act(() => clock.advance(16));
    expect(() => handle.setVelocity([1, 2, 3])).toThrow(/shape/);
  });

  it('setTarget(null) switches to decay; velocity carries position forward', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const samples: number[] = [];
    let handle!: ReturnType<typeof result.current.physics<number>>;
    act(() => {
      handle = result.current.physics<number>({
        from: 0, to: 100, stiffness: 170, damping: 26, mass: 1,
        onTick: (v) => samples.push(v),
      });
    });
    // Build some velocity toward the target.
    for (let i = 0; i < 5; i++) act(() => clock.advance(16));
    const atSwitch = samples[samples.length - 1];
    act(() => handle.setTarget(null));
    for (let i = 0; i < 200; i++) act(() => clock.advance(16));
    // With spring force gone but residual positive velocity, position
    // should drift further forward before damping settles it.
    expect(samples[samples.length - 1]).toBeGreaterThan(atSwitch);
  });
});

describe('useAnimator visibility', () => {
  const setHidden = (next: boolean) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => next });
    document.dispatchEvent(new Event('visibilitychange'));
  };

  afterEach(() => { setHidden(false); });

  it('does not tick while the document is hidden', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const ticks: number[] = [];
    act(() => {
      result.current.tween<number>({
        from: 0, to: 100, ms: 1000, easing: linear, onTick: (v) => ticks.push(v),
      });
    });
    act(() => clock.advance(0));
    expect(ticks).toHaveLength(1);

    act(() => { setHidden(true); });
    act(() => clock.advance(500));
    act(() => clock.advance(500));
    expect(ticks).toHaveLength(1);
  });

  it('does not charge an animation for the time it spent hidden', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    const ticks: number[] = [];
    act(() => {
      result.current.tween<number>({
        from: 0, to: 100, ms: 1000, easing: linear, onTick: (v) => ticks.push(v),
      });
    });
    act(() => clock.advance(0));
    act(() => clock.advance(200));
    expect(ticks.at(-1)).toBeCloseTo(20, 6);

    // An hour in a background tab. Resuming must not jump the tween to done.
    act(() => { setHidden(true); });
    act(() => clock.advance(3_600_000));
    act(() => { setHidden(false); });
    act(() => clock.advance(0));
    expect(ticks.at(-1)).toBeCloseTo(20, 6);

    act(() => clock.advance(300));
    expect(ticks.at(-1)).toBeCloseTo(50, 6);
    expect(result.current.isActive()).toBe(true);
  });
});

describe('useAnimator — abandoned renders', () => {
  it('schedules with the committed options, not an abandoned render\'s', () => {
    const clock = makeClock();
    const nowA = vi.fn(clock.now);
    const nowB = vi.fn(clock.now);
    const a: UseAnimatorOptions = { ...clock, now: nowA };
    const b: UseAnimatorOptions = { ...clock, now: nowB };
    let animator: Animator | null = null;
    function Probe({ opts }: { opts: UseAnimatorOptions }) {
      animator = useAnimator(opts);
      return null;
    }
    renderThenAbandon(a, b, (opts) => <Probe opts={opts} />);
    act(() => {
      animator!.stagger([0, 1, 2], 100, () =>
        animator!.tween<number>({ from: 0, to: 1, ms: 10, onTick: () => {} }));
    });
    expect(nowA).toHaveBeenCalled();
    expect(nowB).not.toHaveBeenCalled();
    act(() => { animator!.cancelAll(); });
  });
});

describe('useAnimator on the codec', () => {
  it('pausing one tween leaves another with the same easing running', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    let a = 0;
    let b = 0;
    let ha: ReturnType<Animator['tween']>;
    act(() => {
      ha = result.current.tween<number>({ from: 0, to: 100, ms: 1000, easing: linear, onTick: (v) => { a = v; } });
      result.current.tween<number>({ from: 0, to: 100, ms: 1000, easing: linear, onTick: (v) => { b = v; } });
    });
    act(() => clock.advance(0));
    act(() => clock.advance(200));
    act(() => ha.pause());
    act(() => clock.advance(300));
    expect(a).toBeCloseTo(20, 6);
    expect(b).toBeCloseTo(50, 6);
  });

  it('tweens an object of numbers with no interpolate', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    let last = { x: 0, y: 0 };
    act(() => {
      result.current.tween<{ x: number; y: number }>({
        from: { x: 0, y: 100 }, to: { x: 10, y: 0 }, ms: 1000, easing: linear,
        onTick: (v) => { last = v; },
      });
    });
    act(() => clock.advance(0));
    act(() => clock.advance(500));
    expect(last.x).toBeCloseTo(5, 6);
    expect(last.y).toBeCloseTo(50, 6);
  });

  it.each([
    ['a typed array', new Float32Array([0, 0]), new Float32Array([1, 1])],
    ['objects with different keys', { x: 0, y: 0 }, { x: 1 }],
    ['arrays of different lengths', [0, 0], [1]],
  ])('asks for interpolate when from and to are %s', (_name, from, to) => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    expect(() => result.current.tween<unknown>({ from, to, ms: 100, onTick: () => {} }))
      .toThrow('tween: interpolate or interpolator is required for non-numeric T');
    expect(result.current.isActive()).toBe(false);
  });

  it('keeps every other tween running after refusing one', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    let v = -1;
    act(() => {
      result.current.tween<number>({ from: 0, to: 100, ms: 1000, easing: linear, onTick: (x) => { v = x; } });
    });
    act(() => clock.advance(0));
    act(() => {
      try {
        result.current.tween<unknown>({ from: [0, 0], to: [1], ms: 100, onTick: () => {} });
      } catch { /* refused */ }
    });
    act(() => clock.advance(500));
    expect(v).toBeCloseTo(50, 6);
  });

  it('tweens a typed array through its own interpolate', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    let last: Float32Array | null = null;
    act(() => {
      result.current.tween<Float32Array>({
        from: new Float32Array([0, 100]), to: new Float32Array([10, 0]), ms: 1000, easing: linear,
        interpolate: (a, b, t) => a.map((v, i) => v + (b[i]! - v) * t),
        onTick: (v) => { last = v; },
      });
    });
    act(() => clock.advance(0));
    act(() => clock.advance(500));
    expect(last).toBeInstanceOf(Float32Array);
    expect(last![0]).toBeCloseTo(5, 5);
    expect(last![1]).toBeCloseTo(50, 5);
  });

  it('does not charge a tween for the time nothing was running before it', () => {
    const clock = makeClock();
    const { result } = renderHook(() => useAnimator(clock));
    act(() => {
      result.current.tween<number>({ from: 0, to: 1, ms: 100, easing: linear, onTick: () => {} });
    });
    act(() => clock.advance(0));
    act(() => clock.advance(100));
    act(() => clock.advance(5000));
    let v = -1;
    act(() => {
      result.current.tween<number>({ from: 0, to: 100, ms: 1000, easing: linear, onTick: (x) => { v = x; } });
    });
    act(() => clock.advance(0));
    act(() => clock.advance(500));
    expect(v).toBeCloseTo(50, 6);
  });
});
