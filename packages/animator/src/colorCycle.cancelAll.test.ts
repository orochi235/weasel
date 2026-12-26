import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useAnimator } from './useAnimator';
import { cycleVertexColors } from './colorCycle';
import { tweenVertexColors } from './colorHelpers';
import { createHostedAnimator } from './createHostedAnimator';

function setup() {
  const { result } = renderHook(() => useAnimator({ now: () => 0, requestFrame: () => 1, cancelFrame: () => {} }));
  return result.current;
}

describe('cycleVertexColors and cancelAll', () => {
  it('drops the cycle when the animator cancels everything', () => {
    const animator = setup();
    const handle = cycleVertexColors(animator, { id: 'n', channel: 'fill', msPerCycle: 1000 });
    expect(animator.colorOverrides.get('n', 'fill')).toBeTypeOf('function');
    act(() => { animator.cancelAll(); });
    expect(animator.colorOverrides.get('n', 'fill')).toBeUndefined();
    expect(animator.isActive()).toBe(false);
    animator.colorOverrides.set('n', 'fill', [1, 0, 0, 1]);
    handle.cancel();
    expect(animator.colorOverrides.get('n', 'fill')).toEqual([1, 0, 0, 1]);
  });

  it('hands keepAlive an onCancel that hears both ways of ending', () => {
    const animator = setup();
    const a = vi.fn();
    const release = animator.keepAlive(a);
    release();
    release();
    expect(a).toHaveBeenCalledTimes(1);
    const b = vi.fn();
    animator.keepAlive(b);
    act(() => { animator.cancelAll(); });
    expect(b).toHaveBeenCalledTimes(1);
  });
});

describe('cycleVertexColors replaced through the registry', () => {
  it.each([
    ['set over', (a: ReturnType<typeof setup>) => a.colorOverrides.set('n', 'fill', [1, 0, 0, 1])],
    ['cleared', (a: ReturnType<typeof setup>) => a.colorOverrides.clear('n', 'fill')],
    ['cleared with the rest', (a: ReturnType<typeof setup>) => a.colorOverrides.clearAll()],
  ])('lets the frame loop stop once the cycle is %s', (_, replace) => {
    const animator = setup();
    const handle = cycleVertexColors(animator, { id: 'n', channel: 'fill', msPerCycle: 1000 });
    expect(animator.isActive()).toBe(true);
    act(() => { replace(animator); });
    expect(animator.isActive()).toBe(false);
    const after = animator.colorOverrides.get('n', 'fill');
    handle.cancel();
    expect(animator.colorOverrides.get('n', 'fill')).toEqual(after);
  });
});

describe('cycleVertexColors canceled as it starts', () => {
  it('clears its override when a start listener cancels everything', () => {
    const animator = setup();
    const stop = animator.watch((e) => {
      if (e.type === 'start' && e.animation.kind === 'keepAlive') animator.cancelAll();
    });
    act(() => { cycleVertexColors(animator, { id: 'n', channel: 'fill', msPerCycle: 1000 }); });
    stop();
    expect(animator.colorOverrides.get('n', 'fill')).toBeUndefined();
    expect(animator.isActive()).toBe(false);
  });
});

describe('cycleVertexColors and what it captures', () => {
  it('ends when a subscriber clears the override from the notification that installs it', () => {
    const animator = setup();
    const stop = animator.colorOverrides.subscribe(() => {
      if (animator.colorOverrides.get('n', 'fill') !== undefined) animator.colorOverrides.clear('n', 'fill');
    });
    act(() => { cycleVertexColors(animator, { id: 'n', channel: 'fill', msPerCycle: 1000 }); });
    stop();
    expect(animator.colorOverrides.get('n', 'fill')).toBeUndefined();
    expect(animator.isActive()).toBe(false);
  });

  it('keeps the period it was started with when the options object is reused', () => {
    const animator = setup();
    const opts = { id: 'a', channel: 'fill' as const, msPerCycle: 1200 };
    cycleVertexColors(animator, opts);
    const base = [1, 0, 0, 1, 0, 1, 0, 1];
    const before = (animator.colorOverrides.get('a', 'fill') as (b: readonly number[], t: number) => number[])(base, 300);
    opts.msPerCycle = 2400;
    cycleVertexColors(animator, { ...opts, id: 'b' });
    const after = (animator.colorOverrides.get('a', 'fill') as (b: readonly number[], t: number) => number[])(base, 300);
    expect(after).toEqual(before);
  });
});

describe('cycleVertexColors over colors a canceled tween left', () => {
  it('shows the tween\'s held colors again once the cycle is canceled', () => {
    let now = 0;
    const frames: ((t: number) => void)[] = [];
    const { result } = renderHook(() => useAnimator({
      now: () => now, requestFrame: (cb) => frames.push(cb), cancelFrame: () => {},
    }));
    const animator = result.current;
    const step = (dt: number) => { now += dt; for (const cb of frames.splice(0)) cb(now); };
    let tween!: ReturnType<typeof tweenVertexColors>;
    act(() => { tween = tweenVertexColors(animator, { id: 'n', channel: 'fill', from: [0, 0, 0, 1], to: [1, 1, 1, 1], ms: 100, easing: (t) => t }); });
    act(() => { step(0); step(50); });
    act(() => { tween.cancel(); });
    const held = animator.colorOverrides.get('n', 'fill');
    expect(held).toEqual([0.5, 0.5, 0.5, 1]);
    const cycle = cycleVertexColors(animator, { id: 'n', channel: 'fill', msPerCycle: 1000 });
    expect(animator.colorOverrides.get('n', 'fill')).toBeTypeOf('function');
    cycle.cancel();
    expect(animator.colorOverrides.get('n', 'fill')).toEqual(held);
  });
});

describe('cycleVertexColors and a start that fails or is canceled from its notice', () => {
  it('ends when a registry subscriber cancels everything as the override appears', () => {
    const animator = setup();
    const stop = animator.colorOverrides.subscribe(() => {
      if (animator.colorOverrides.get('n', 'fill') !== undefined) animator.cancelAll();
    });
    act(() => { cycleVertexColors(animator, { id: 'n', channel: 'fill', msPerCycle: 1000 }); });
    stop();
    expect(animator.colorOverrides.get('n', 'fill')).toBeUndefined();
    expect(animator.isActive()).toBe(false);
  });

  it('leaves nothing installed when the host\'s frame request throws', () => {
    let fail = true;
    const { animator } = createHostedAnimator({ now: () => 0, requestFrame: () => { if (fail) throw new Error('no frames'); } });
    expect(() => cycleVertexColors(animator, { id: 'n', channel: 'fill', msPerCycle: 1000 })).toThrow('no frames');
    expect(animator.isActive()).toBe(false);
    expect(animator.colorOverrides.get('n', 'fill')).toBeUndefined();
    fail = false;
    const notices = vi.fn();
    animator.colorOverrides.subscribe(notices);
    animator.colorOverrides.set('n', 'fill', [1, 0, 0, 1]);
    expect(animator.colorOverrides.get('n', 'fill')).toEqual([1, 0, 0, 1]);
    expect(notices).toHaveBeenCalledTimes(1);
  });
});
