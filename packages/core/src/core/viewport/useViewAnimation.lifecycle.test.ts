import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useViewAnimation, useViewAnimationOn, type ViewChannel } from './useViewAnimation';
import { useAnimator } from '@weasel-js/animator/react';
import { linear } from '@weasel-js/geom';
import { interpolateView } from './interpolateView';
import type { View } from './view';

function makeClock() {
  let t = 0;
  let queue: Array<(ts: number) => void> = [];
  return {
    now: () => t,
    requestFrame: (cb: (ts: number) => void) => { queue.push(cb); return queue.length; },
    cancelFrame: () => {},
    advance(ms: number) {
      t += ms;
      const due = queue;
      queue = [];
      for (const cb of due) cb(t);
    },
  };
}

function makeChannel(initial: View) {
  let v = initial;
  const channel: ViewChannel = { get: () => v, set: (next) => { v = next; } };
  return { channel, current: () => v };
}

const HOME: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const RIGHT: View = { x: 100, y: 0, scale: { x: 1, y: 1 } };

describe('useViewAnimation lifecycle', () => {
  it('animateToBounds into a viewport with no area stops the move in flight before calling onDone', () => {
    const clock = makeClock();
    const { channel, current } = makeChannel(HOME);
    const { result } = renderHook(() => useViewAnimation(channel, useAnimator(clock)));
    act(() => { result.current.animate(RIGHT, { ms: 200, easing: linear }); });
    act(() => { clock.advance(100); });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onDone = vi.fn(() => { expect(result.current.isAnimating()).toBe(false); });
    act(() => { result.current.animateToBounds({ x: 0, y: 0, width: 10, height: 10 }, { width: 0, height: 300 }, { onDone }); });
    warn.mockRestore();
    expect(onDone).toHaveBeenCalledTimes(1);
    const at = current().x;
    act(() => { clock.advance(100); });
    expect(current().x).toBe(at);
  });

  it('stops its camera animation on a shared animator when it unmounts', () => {
    const clock = makeClock();
    const { channel, current } = makeChannel(HOME);
    const shared = renderHook(() => useAnimator(clock));
    const runner = renderHook(() => useViewAnimationOn(channel, shared.result.current));
    act(() => { runner.result.current.animate(RIGHT, { ms: 200, easing: linear }); });
    act(() => { clock.advance(100); });
    runner.unmount();
    const at = current().x;
    act(() => { clock.advance(100); });
    expect(current().x).toBe(at);
    expect(shared.result.current.isActive()).toBe(false);
  });

  it('stops an additive move on its target when a Strict Mode runner unmounts', () => {
    const clock = makeClock();
    const { channel, current } = makeChannel(HOME);
    const shared = renderHook(() => useAnimator(clock));
    const runner = renderHook(() => useViewAnimationOn(channel, shared.result.current), { reactStrictMode: true });
    act(() => {
      shared.result.current.tween({
        target: runner.result.current.viewTarget, from: RIGHT, to: HOME,
        ms: 200, easing: linear, cancelKey: 'shake',
      });
      clock.advance(50);
    });
    expect(shared.result.current.isActive('shake')).toBe(true);
    runner.unmount();
    const at = current();
    act(() => { clock.advance(100); });
    expect(current()).toEqual(at);
    expect(shared.result.current.isActive('shake')).toBe(false);
  });

  it.each(['stop', 'stopIfExternal', 'unmount'] as const)('tracks a replacement from a cancellation callback during %s', (operation) => {
    const clock = makeClock();
    const { channel } = makeChannel(HOME);
    const shared = renderHook(() => useAnimator(clock));
    const runner = renderHook(() => useViewAnimationOn(channel, shared.result.current), { reactStrictMode: true });
    const api = runner.result.current;
    const replacement = { ...RIGHT, x: 200 };
    const off = shared.result.current.watch((event) => {
      if (event.type === 'cancel') api.animate(replacement, { ms: 200 });
    });
    act(() => { api.animate(RIGHT, { ms: 200 }); });
    if (operation === 'unmount') {
      runner.unmount();
      expect(shared.result.current.isActive()).toBe(false);
    } else {
      act(() => { api[operation](); });
      expect(api.isAnimating()).toBe(true);
      expect(api.target()).toEqual(replacement);
    }
    off();
    act(() => { api.stop(); });
    expect(shared.result.current.isActive()).toBe(false);
  });

  it('stops and reports a move started on an animator it has since been handed a replacement for', () => {
    const clock = makeClock();
    const { channel, current } = makeChannel(HOME);
    const { result, rerender } = renderHook(({ second }: { second: boolean }) => {
      const a = useAnimator(clock);
      const b = useAnimator(clock);
      return useViewAnimationOn(channel, second ? b : a);
    }, { initialProps: { second: false } });
    act(() => { result.current.animate(RIGHT, { ms: 200, easing: linear }); });
    act(() => { clock.advance(50); });
    rerender({ second: true });
    expect(result.current.isAnimating()).toBe(true);
    expect(result.current.target()).toEqual(RIGHT);
    act(() => { result.current.stop(); });
    expect(result.current.isAnimating()).toBe(false);
    const at = current().x;
    act(() => { clock.advance(100); });
    expect(current().x).toBe(at);
  });

  it('cancels a move on the replaced animator when the next one starts on the new', () => {
    const clock = makeClock();
    const { channel, current } = makeChannel(HOME);
    const { result, rerender } = renderHook(({ second }: { second: boolean }) => {
      const a = useAnimator(clock);
      const b = useAnimator(clock);
      return useViewAnimationOn(channel, second ? b : a);
    }, { initialProps: { second: false } });
    act(() => { result.current.animate(RIGHT, { ms: 200, easing: linear }); });
    act(() => { clock.advance(50); });
    rerender({ second: true });
    act(() => { result.current.animate(HOME, { ms: 200, easing: linear }); });
    act(() => { clock.advance(400); });
    expect(current()).toEqual(HOME);
  });

  /** A runner on animator A, handed B by `swap`; each animator on a clock of its own. */
  function swappable() {
    const clocks = { a: makeClock(), b: makeClock() };
    const { channel, current } = makeChannel(HOME);
    let a!: ReturnType<typeof useAnimator>;
    const { result, rerender } = renderHook(({ second }: { second: boolean }) => {
      a = useAnimator(clocks.a);
      const b = useAnimator(clocks.b);
      return useViewAnimationOn(channel, second ? b : a);
    }, { initialProps: { second: false } });
    return { clocks, current, runner: result.current, a, swap: () => rerender({ second: true }) };
  }

  it('starts a move on the new animator while the old one is still adding to the view, from where that stands', () => {
    const { clocks, current, runner, a, swap } = swappable();
    const shake: View = { x: 40, y: 0, scale: { x: 1, y: 1 } };
    act(() => { a.tween({ target: runner.viewTarget, to: HOME, from: shake, ms: 200, easing: linear }); });
    act(() => { clocks.a.advance(0); });
    act(() => { clocks.a.advance(100); });
    expect(current().x).toBeCloseTo(20);
    swap();
    act(() => { runner.animate({ ...HOME, x: 120 }, { ms: 200, easing: linear }); });
    expect(current().x).toBeCloseTo(20);
    // The old animator's next frame has nothing of the view's left to show.
    act(() => { clocks.a.advance(50); });
    expect(current().x).toBeCloseTo(20);
    act(() => { clocks.b.advance(0); });
    act(() => { clocks.b.advance(100); });
    expect(current().x).toBeCloseTo(70);
    act(() => { clocks.b.advance(100); });
    expect(current().x).toBeCloseTo(120);
  });

  it('builds a move\'s path once, from the view on screen, whichever animator had the last move', () => {
    const { clocks, current, runner, swap } = swappable();
    const interpolator = vi.fn(interpolateView);
    const move = (x: number) => act(() => { runner.animate({ ...HOME, x }, { ms: 200, easing: linear, interpolator }); });
    move(100);
    act(() => { clocks.a.advance(0); });
    act(() => { clocks.a.advance(100); });
    move(150);
    expect(interpolator.mock.calls.map(([from]) => from.x)).toEqual([0, 50]);
    swap();
    move(250);
    expect(interpolator.mock.calls.map(([from]) => from.x)).toEqual([0, 50, 50]);
    act(() => { clocks.b.advance(0); });
    act(() => { clocks.b.advance(100); });
    expect(current().x).toBeCloseTo(150);
  });

  it('leaves the move in flight and its target alone when the next one is refused', () => {
    const { clocks, current, runner, swap } = swappable();
    const refuse = () => { throw new Error('no path'); };
    act(() => { runner.animate(RIGHT, { ms: 200, easing: linear }); });
    act(() => { clocks.a.advance(0); });
    act(() => { clocks.a.advance(100); });
    const refused = () => act(() => { runner.animate({ ...HOME, x: 200 }, { ms: 200, interpolator: refuse }); });
    expect(refused).toThrow('no path');
    expect(runner.target()).toEqual(RIGHT);
    swap();
    expect(refused).toThrow('no path');
    expect(runner.isAnimating()).toBe(true);
    expect(runner.target()).toEqual(RIGHT);
    act(() => { clocks.a.advance(100); });
    expect(current().x).toBeCloseTo(100);
  });
});
