import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { easeOutBack, lerp } from '@weasel-js/geom';
import { useAnimator } from './useAnimator';
import { staggerVertexColors, tweenVertexColors } from './colorHelpers';
import { cycleVertexColors } from './colorCycle';

function setup() {
  let now = 0;
  const cbs: ((t: number) => void)[] = [];
  const { result } = renderHook(() => useAnimator({
    now: () => now,
    requestFrame: (cb) => { cbs.push(cb); return cbs.length; },
    cancelFrame: () => {},
  }));
  const advance = (ms: number): void => act(() => { now += ms; for (const cb of cbs.splice(0)) cb(now); });
  return { animator: result.current, advance };
}

/** An interpolator reading a 256-entry table sampled over 0..1, which throws outside it. */
function lookup(seen: number[]) {
  const table = Array.from({ length: 256 }, (_, i) => i / 255);
  return (from: readonly number[], to: readonly number[], t: number): number[] => {
    seen.push(t);
    const k = table[Math.round(t * 255)];
    if (k === undefined) throw new RangeError(`t ${t} is outside the table`);
    return from.map((f, i) => lerp(f, to[i]!, k));
  };
}

const from = [0, 0, 0, 1, 0, 0, 0, 1];
const to = [1, 1, 1, 1, 1, 1, 1, 1];

describe('a custom color interpolator under an overshooting easing', () => {
  it('is given progress within 0..1 by a tween', () => {
    const { animator, advance } = setup();
    const seen: number[] = [];
    act(() => { tweenVertexColors(animator, { id: 'n', channel: 'fill', from, to, ms: 100, easing: easeOutBack, interpolate: lookup(seen) }); });
    for (let i = 0; i < 10; i++) advance(10);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((t) => t >= 0 && t <= 1)).toBe(true);
  });

  it('is given progress within 0..1 by a stagger', () => {
    const { animator, advance } = setup();
    const seen: number[] = [];
    act(() => { staggerVertexColors(animator, { id: 'n', channel: 'fill', from, to, anchorMs: 100, perAnchorDelay: 20, easing: easeOutBack, interpolate: lookup(seen) }); });
    for (let i = 0; i < 12; i++) advance(10);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((t) => t >= 0 && t <= 1)).toBe(true);
  });

  it('leaves the built-in lerp to follow the overshoot', () => {
    const { animator, advance } = setup();
    act(() => { tweenVertexColors(animator, { id: 'n', channel: 'fill', from, to, ms: 100, easing: easeOutBack }); });
    let peak = 0;
    for (let i = 0; i < 9; i++) {
      advance(10);
      const shown = animator.colorOverrides.get('n', 'fill') as readonly number[];
      peak = Math.max(peak, shown[0]!);
    }
    expect(peak).toBeGreaterThan(1);
  });
});

describe('a custom color interpolator', () => {
  /** Paints anchor 0 red and every other anchor blue, reading each anchor's place in the arrays. */
  const byIndex = (from: readonly number[], _to: readonly number[], _t: number): number[] =>
    from.map((_, i) => (i % 4 === 3 ? 1 : i < 4 ? (i === 0 ? 1 : 0) : (i % 4 === 2 ? 1 : 0)));
  const red = [1, 0, 0, 1];
  const blue = [0, 0, 1, 1];

  it('is given the complete arrays by a tween', () => {
    const { animator, advance } = setup();
    act(() => { tweenVertexColors(animator, { id: 'n', channel: 'fill', from, to, ms: 100, interpolate: byIndex }); });
    advance(50);
    expect(animator.colorOverrides.get('n', 'fill')).toEqual([...red, ...blue]);
  });

  it('is given the complete arrays by a stagger, once per distinct progress', () => {
    const { animator, advance } = setup();
    let calls = 0;
    const counted = (a: readonly number[], b: readonly number[], t: number): number[] => {
      calls++;
      expect(a).toHaveLength(12);
      return byIndex(a, b, t);
    };
    const three = [...from, 0, 0, 0, 1];
    const end = [...to, 1, 1, 1, 1];
    act(() => { staggerVertexColors(animator, { id: 'n', channel: 'fill', from: three, to: end, anchorMs: 100, perAnchorDelay: 0, interpolate: counted }); });
    calls = 0;
    advance(50);
    expect(animator.colorOverrides.get('n', 'fill')).toEqual([...red, ...blue, ...blue]);
    expect(calls).toBe(1);
  });

  it('is given the complete arrays by a cycle', () => {
    const { animator } = setup();
    cycleVertexColors(animator, { id: 'n', channel: 'fill', msPerCycle: 1000, interpolate: byIndex });
    const override = animator.colorOverrides.get('n', 'fill') as (base: readonly number[], t: number) => number[];
    expect(override([0, 1, 0, 1, 0, 1, 0, 1], 250)).toEqual([...red, ...blue]);
  });
});
