import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { easeOutBack, lerp } from '@weasel-js/geom';
import { useAnimator } from './useAnimator';
import { staggerVertexColors, tweenVertexColors } from './colorHelpers';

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
