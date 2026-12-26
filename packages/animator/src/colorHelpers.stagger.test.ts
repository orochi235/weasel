import { describe, expect, it } from 'vitest';
import { lerp } from '@weasel-js/geom';
import { act, renderHook } from '@testing-library/react';
import { useAnimator } from './useAnimator';
import { staggerVertexColors } from './colorHelpers';

function setup() {
  let now = 0;
  const cbs: ((t: number) => void)[] = [];
  const { result } = renderHook(() => useAnimator({
    now: () => now,
    requestFrame: (cb) => { cbs.push(cb); return cbs.length; },
    cancelFrame: () => {},
  }));
  const advance = (ms: number): void => act(() => { now += ms; for (const cb of cbs.splice(0)) cb(now); });
  return { animator: result.current, advance, now: () => now };
}

const from = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1];
const to = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];

describe('staggerVertexColors', () => {
  it('steps each anchor in turn when anchorMs is 0, painting no NaN', () => {
    const { animator, advance, now } = setup();
    act(() => { staggerVertexColors(animator, { id: 'n', channel: 'fill', from, to, anchorMs: 0, perAnchorDelay: 30, easing: (t) => t }); });
    const shown = (): readonly number[] => {
      const o = animator.colorOverrides.get('n', 'fill');
      return (typeof o === 'function' ? o(from, now()) : o)!;
    };
    advance(0);
    expect(shown().some(Number.isNaN)).toBe(false);
    expect(shown().slice(0, 4)).toEqual([1, 1, 1, 1]);
    expect(shown().slice(4, 8)).toEqual([0, 0, 0, 1]);
    advance(30);
    expect(shown().slice(4, 8)).toEqual([1, 1, 1, 1]);
    expect(shown().slice(8, 12)).toEqual([0, 0, 0, 1]);
  });

  it.each([
    ['anchorMs', { anchorMs: -1, perAnchorDelay: 10 }],
    ['perAnchorDelay', { anchorMs: 10, perAnchorDelay: -5 }],
  ])('refuses a bad %s', (name, times) => {
    const { animator } = setup();
    const start = () => staggerVertexColors(animator, { id: 'n', channel: 'fill', from, to, ...times });
    expect(start).toThrow(RangeError);
    expect(start).toThrow(name);
    expect(animator.isActive()).toBe(false);
  });
});

describe('staggerVertexColors before an anchor starts', () => {
  it('shows its from color under a step-start easing', () => {
    const { animator, advance } = setup();
    const two = from.slice(0, 8);
    const end = to.slice(0, 8);
    act(() => { staggerVertexColors(animator, { id: 'n', channel: 'fill', from: two, to: end, anchorMs: 100, perAnchorDelay: 100, easing: { steps: 4, jump: 'start' } }); });
    advance(50);
    const shown = animator.colorOverrides.get('n', 'fill') as readonly number[];
    expect(shown[0]).toBeGreaterThan(0);
    expect(shown.slice(4, 8)).toEqual([0, 0, 0, 1]);
  });
});

describe('staggerVertexColors with a custom interpolator', () => {
  it('calls it once for each progress it is given in a frame, overshoots held to 1', () => {
    const { animator, advance } = setup();
    const seen: number[] = [];
    // Past halfway it overshoots, and differently for each anchor.
    const easing = (t: number): number => (t >= 0.5 ? 1 + t / 10 : t);
    act(() => {
      staggerVertexColors(animator, {
        id: 'n', channel: 'fill', from: from.slice(0, 8), to: to.slice(0, 8), anchorMs: 100, perAnchorDelay: 20, easing,
        interpolate: (a, b, t) => { seen.push(t); return a.map((x, i) => lerp(x, b[i]!, t)); },
      });
    });
    advance(0);
    seen.length = 0;
    // Both anchors are past halfway at 70 ms, eased to 1.07 and 1.05.
    advance(70);
    expect(seen).toEqual([1]);
  });

  it('gives each anchor its own progress when the interpolator reuses one output array', () => {
    const { animator, advance } = setup();
    const out: number[] = [];
    act(() => {
      staggerVertexColors(animator, {
        id: 'n', channel: 'fill', from, to, origin: 1, anchorMs: 100, perAnchorDelay: 20, easing: (t) => t,
        interpolate: (a, b, t) => {
          for (let i = 0; i < a.length; i++) out[i] = lerp(a[i]!, b[i]!, t);
          return out;
        },
      });
    });
    advance(0);
    advance(50);
    const shown = animator.colorOverrides.get('n', 'fill') as number[];
    expect(shown[0]).toBeCloseTo(0.3);
    expect(shown[4]).toBeCloseTo(0.5);
    expect(shown[8]).toBeCloseTo(0.3);
  });
});
