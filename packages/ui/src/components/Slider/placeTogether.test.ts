import { describe, expect, it } from 'vitest';
import { regionLimits, shiftedPair } from './regionPlace';
import { shiftedValues, type TogetherSnap } from './thumbDragValues';
import type { BoundsCtx, Thumb } from './types';
import { AT_END } from './useSpan';

/** A track `min..max` whose finite range is `range`, linear or logarithmic. */
function track(min: number, max: number, range: [number, number] = [min, max], log = false) {
  const toFraction = log
    ? (v: number) => Math.min(1, Math.max(0, Math.log(v / min) / Math.log(max / min)))
    : (v: number) => Math.min(1, Math.max(0, (v - min) / (max - min)));
  const toValue = log ? (f: number) => min * (max / min) ** Math.min(1, Math.max(0, f)) : (f: number) => min + Math.min(1, Math.max(0, f)) * (max - min);
  const [low, high] = range.map(toFraction) as [number, number];
  const endAt = (f: number): number | null => {
    if (range[1] < max && f >= high - AT_END) return f - high >= (1 - high) / 2 ? max : range[1];
    if (range[0] > min && f <= low + AT_END) return low - f >= low / 2 ? min : range[0];
    return null;
  };
  return { min, max, range, toFraction, toValue, endAt };
}

type Track = ReturnType<typeof track>;

/** Region `index` of `thumbs` dragged by `by` value units of a linear track's width, or by `by` as a fraction. */
function region(t: Track, thumbs: Thumb[], index: number, shift: number, opts: { step?: number; ordered?: boolean; stops?: number[]; pull?: number } = {}) {
  const f = thumbs.map((th) => t.toFraction(th.value));
  const pair = [index - 1, index] as const;
  const ordered = opts.ordered ?? false;
  const limits = regionLimits(thumbs, [index - 1, index], f, t.toFraction, { min: t.min, max: t.max, step: opts.step, ordered });
  return shiftedPair(
    {
      thumbs, pair, values: [thumbs[index - 1]!.value, thumbs[index]!.value], f: [f[index - 1]!, f[index]!], limits,
      bounded: thumbs.some((th) => th.bounds), ordered, span: { min: t.min, max: t.max, toFraction: t.toFraction, toValue: t.toValue },
    },
    shift,
    { step: opts.step, range: t.range, stops: opts.stops ?? [], endAt: t.endAt, pull: opts.pull ?? (opts.stops ? 0.02 : 0) },
  ).map((v) => Math.round(v * 1e6) / 1e6);
}

const values = (...vs: number[]): Thumb[] => vs.map((value) => ({ value }));

describe('a region dragged', () => {
  it('lands on the step grid short of a neighbor rather than clamped off it', () => {
    expect(region(track(0, 100), values(20, 40, 75), 1, 0.4, { step: 10, ordered: true })).toEqual([40, 60]);
  });

  it('rests a thumb at the finite end, not in the gap before an endless stop, when its bound falls there', () => {
    const t = track(0, 100, [0, 90]);
    const thumbs: Thumb[] = [{ value: 60 }, { value: 80, bounds: [0, 96] }];
    expect(region(t, thumbs, 1, 0.5)).toEqual([70, 90]);
  });

  it('keeps an ordered pair a step apart on a log track', () => {
    const [a, b] = region(track(1, 100, undefined, true), values(10, 12), 1, -0.9, { step: 1, ordered: true });
    expect(b! - a!).toBeGreaterThanOrEqual(1 - 1e-9);
  });

  it('moves onto an endless stop only where the other thumb lands on a value', () => {
    const t = track(0, 110, [0, 100]);
    expect(region(t, values(90, 100), 1, 6 / 110, { step: 10 })).toEqual([100, 110]);
    expect(region(t, values(95, 100), 1, 6 / 110, { step: 10 })).toEqual([95, 100]);
  });

  it('never stops a thumb inside a stretch a dynamic bound forbids, and lands beyond it when asked to', () => {
    const narrow = ({ thumbs }: BoundsCtx): [number, number] => (thumbs[1]!.value >= 40 && thumbs[1]!.value <= 60 ? [0, 20] : [0, 100]);
    const thumbs: Thumb[] = [{ value: 10, bounds: narrow }, { value: 30 }];
    const [a, b] = region(track(0, 100), thumbs, 1, 0.2);
    expect(b! >= 40 && b! <= 60 ? a! <= 20 + 1e-9 : true).toBe(true);
    expect(region(track(0, 100), thumbs, 1, 0.4)).toEqual([50, 70]);
  });

  it('stops at the near edge of a stretch a dynamic bound forbids when the request lies inside it', () => {
    const narrow = ({ thumbs }: BoundsCtx): [number, number] => (thumbs[1]!.value >= 40 && thumbs[1]!.value <= 60 ? [0, 20] : [0, 100]);
    expect(region(track(0, 100), [{ value: 10, bounds: narrow }, { value: 30 }], 1, 0.2)).toEqual([20, 40]);
  });

  it('holds a thumb on its magnetic stop while the pointer is within its pull', () => {
    // 200 px, so the 8 px pull is 0.04 of the track; three units is 0.03.
    expect(region(track(0, 100), values(20, 40), 1, 0.03, { step: 2, stops: [40], pull: 0.04 })).toEqual([20, 40]);
  });

  it('lands unsnapped at the request where the stop pulling it is out of bounds', () => {
    const thumbs: Thumb[] = [{ value: 20, bounds: [0, 30] }, { value: 40 }];
    expect(region(track(0, 100), thumbs, 1, 0.09, { stops: [35], pull: 0.08 })).toEqual([29, 49]);
  });

  it('stops an ordered pair on a log track where it meets the gap, not back at its start', () => {
    const t = track(1, 1000, undefined, true);
    const [a, b] = region(t, values(10, 12), 1, t.toFraction(3) - t.toFraction(10), { ordered: true });
    expect(a).toBeCloseTo(4.995, 3);
    expect(b).toBeCloseTo(5.994, 3);
  });

  it('meets a fixed cap on a fine step without walking every step toward it', () => {
    const t = track(0, 86_400_000);
    const thumbs: Thumb[] = [{ value: 1000 }, { value: 2000, bounds: [0, 3000] }];
    const began = performance.now();
    expect(region(t, thumbs, 1, 0.5, { step: 1 })).toEqual([2000, 3000]);
    expect(performance.now() - began).toBeLessThan(200);
  });
});

describe('a shift-all drag', () => {
  const scale = (t: Track, ordered: boolean, step: number | undefined, stops: number[] = []) => {
    const snap: TogetherSnap = { strict: false, stops, step, range: t.range, endAt: t.endAt };
    return { valueToFraction: t.toFraction, fractionToValue: t.toValue, min: t.min, max: t.max, ordered, snap };
  };

  it('leaves every thumb where it is when the group cannot move', () => {
    expect(shiftedValues([0, 35], 0.5, 0.4, scale(track(0, 100), false, 10, [35]))).toEqual([0, 35]);
  });

  it('stops at the nearest placement that keeps ordered thumbs apart, not a grid interval behind it', () => {
    expect(shiftedValues([2, 7], 0.1, 0.44, scale(track(0, 100), true, 10))).toEqual([30, 40]);
  });

  it('takes the stretch just short of a rounding point the request is exactly on', () => {
    const t = track(0, 64);
    const capped = { ...scale(t, false, 8), boundsAt: (vs: readonly number[]) => vs.map((_, i): [number, number] => (i === 0 ? [0, 16] : [0, 64])) };
    expect(shiftedValues([8, 24], 0, 12 / 64, capped)).toEqual([16, 32]);
  });

  it('meets a fixed cap on a fine step without walking every step toward it', () => {
    const t = track(0, 86_400_000);
    const capped = { ...scale(t, false, 1), fixedBounds: [undefined, [0, 3000]] as const, boundsAt: (vs: readonly number[]) => vs.map((_, i): [number, number] => (i === 1 ? [0, 3000] : [0, 86_400_000])) };
    const began = performance.now();
    expect(shiftedValues([1000, 2000], 0, 0.5, capped)).toEqual([2000, 3000]);
    expect(performance.now() - began).toBeLessThan(200);
  });

  it('meets a dynamic cap on a fine step in time that does not grow with the request', () => {
    const t = track(0, 86_400_000);
    // A function, so nothing cuts the request up front: the search halves toward the cap.
    const capped = { ...scale(t, false, 1), boundsAt: (vs: readonly number[]) => vs.map((_, i): [number, number] => (i === 1 ? [0, 3000] : [0, 86_400_000])) };
    const began = performance.now();
    expect(shiftedValues([1000, 2000], 0, 0.5, capped)).toEqual([2000, 3000]);
    expect(performance.now() - began).toBeLessThan(200);
  });
});
