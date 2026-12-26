import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useAnimator } from './useAnimator';
import { springVertexColors, tweenVertexColors } from './colorHelpers';

function setup() {
  let now = 0;
  const frames: ((t: number) => void)[] = [];
  const { result } = renderHook(() => useAnimator({ now: () => now, requestFrame: (cb) => frames.push(cb), cancelFrame: () => {} }));
  const step = (dt: number): void => act(() => { now += dt; for (const cb of frames.splice(0)) cb(now); });
  return { animator: result.current, step };
}

const boom = (): number[] => { throw new Error('bad interpolator'); };

describe('a color start that throws', () => {
  it('lets go of the target it asked for on a fresh node', () => {
    const { animator } = setup();
    expect(() => tweenVertexColors(animator, { id: 'n', channel: 'fill', from: [0, 0, 0, 1], to: [1, 1, 1, 1], ms: 100, interpolate: boom })).toThrow('bad interpolator');
    expect(animator.colorOverrides.lengthOf('n', 'fill')).toBeUndefined();
    expect(animator.colorOverrides.has('n')).toBe(false);
  });

  it('leaves the colors a canceled tween held where they were', () => {
    const { animator, step } = setup();
    let tween!: ReturnType<typeof tweenVertexColors>;
    act(() => { tween = tweenVertexColors(animator, { id: 'n', channel: 'fill', from: [0, 0, 0, 1], to: [1, 1, 1, 1], ms: 100, easing: (t) => t }); });
    step(0);
    step(50);
    act(() => { tween.cancel(); });
    const held = animator.colorOverrides.get('n', 'fill');
    expect(held).toEqual([0.5, 0.5, 0.5, 1]);
    expect(() => tweenVertexColors(animator, { id: 'n', channel: 'fill', from: [0, 0, 0, 1], to: [1, 1, 1, 1], ms: 100, interpolate: boom })).toThrow('bad interpolator');
    expect(animator.colorOverrides.get('n', 'fill')).toEqual(held);
  });

  it('refuses bad spring constants before interrupting anything', () => {
    const { animator, step } = setup();
    act(() => { tweenVertexColors(animator, { id: 'n', channel: 'fill', from: [0, 0, 0, 1, 0, 0, 0, 1], to: [1, 1, 1, 1, 1, 1, 1, 1], ms: 100 }); });
    step(0);
    expect(() => springVertexColors(animator, { id: 'n', channel: 'fill', from: [0, 0, 0, 1], to: [1, 1, 1, 1], stiffness: -1 })).toThrow();
    expect(animator.isActive('colors:n:fill')).toBe(true);
  });
});

describe('springVertexColors after the anchor count changed', () => {
  it('interrupts a tween over the old count and springs over the new one from rest', () => {
    const { animator, step } = setup();
    act(() => { tweenVertexColors(animator, { id: 'n', channel: 'fill', from: [0, 0, 0, 1, 0, 0, 0, 1], to: [1, 1, 1, 1, 1, 1, 1, 1], ms: 100 }); });
    step(0);
    step(30);
    const from = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1];
    const to = [1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1];
    act(() => { springVertexColors(animator, { id: 'n', channel: 'fill', from, to }); });
    expect(animator.colorOverrides.lengthOf('n', 'fill')).toBe(12);
    step(16);
    const shown = animator.colorOverrides.get('n', 'fill') as number[];
    expect(shown).toHaveLength(12);
    for (let t = 0; t < 400 && animator.isActive(); t++) step(16);
    expect(animator.isActive()).toBe(false);
  });

  it('still refuses a tween of another length while the slot moves', () => {
    const { animator, step } = setup();
    act(() => { tweenVertexColors(animator, { id: 'n', channel: 'fill', from: [0, 0, 0, 1, 0, 0, 0, 1], to: [1, 1, 1, 1, 1, 1, 1, 1], ms: 100 }); });
    step(0);
    expect(() => tweenVertexColors(animator, { id: 'n', channel: 'fill', from: [0, 0, 0, 1], to: [1, 1, 1, 1], ms: 100 })).toThrow(/moving as 8/);
  });
});
