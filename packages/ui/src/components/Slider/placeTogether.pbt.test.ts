/**
 * Property test of thumbs moved together: whatever the step, scale, bounds, stops and endless ends, a region drag and a
 * shift-all drag leave every thumb where it may rest, or leave them all where they started.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { runs, timeoutFor } from '../../pbt.fixture';
import { restsAt } from './placeTogether';
import { pairBounds, regionLimits, shiftedPair, type PairSpan, type RegionSnap } from './regionPlace';
import { keepsApart, shiftedValues, type DragSpan, type TogetherSnap } from './thumbDragValues';
import type { BoundsCtx, Thumb } from './types';
import { AT_END } from './useSpan';

const RUNS = 300;
const EPS = 1e-6;

/** A track over 0..100 with its finite range 10..90 where `endless` opens an end, mapped by power `p`. */
function trackOf(endless: 'none' | 'min' | 'max' | 'both', p: number) {
  const [min, max] = [0, 100];
  const range: [number, number] = [endless === 'min' || endless === 'both' ? 10 : 0, endless === 'max' || endless === 'both' ? 90 : 100];
  const toFraction = (v: number) => Math.min(1, Math.max(0, (v - min) / (max - min))) ** p;
  const toValue = (f: number) => min + Math.min(1, Math.max(0, f)) ** (1 / p) * (max - min);
  const [low, high] = range.map(toFraction) as [number, number];
  const endAt = (f: number): number | null => {
    if (range[1] < max && f >= high - AT_END) return f - high >= (1 - high) / 2 ? max : range[1];
    if (range[0] > min && f <= low + AT_END) return low - f >= low / 2 ? min : range[0];
    return null;
  };
  return { min, max, range, toFraction, toValue, endAt };
}

const arbTrack = fc.record({
  endless: fc.constantFrom('none', 'min', 'max', 'both') as fc.Arbitrary<'none' | 'min' | 'max' | 'both'>,
  p: fc.constantFrom(1, 0.5, 2),
  step: fc.constantFrom(undefined, 1, 5, 10, 7),
  stops: fc.uniqueArray(fc.integer({ min: 10, max: 90 }), { maxLength: 4 }),
  ordered: fc.boolean(),
});

/** Sorted thumb values inside 10..90, a step apart at least. */
const arbValues = (n: { min: number; max: number }) =>
  fc.uniqueArray(fc.integer({ min: 2, max: 18 }), { minLength: n.min, maxLength: n.max }).map((v) => v.sort((a, b) => a - b).map((x) => x * 5));

/** A fixed or a dynamic bound: one that narrows while the other thumb of the list sits in a band. */
const arbBounds = fc.option(fc.oneof(
  fc.tuple(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 })).map(([a, b]) => [Math.min(a, b), Math.max(a, b)] as [number, number]),
  fc.tuple(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 })).map(([cap, a, b]) =>
    ({ thumbs, index }: BoundsCtx): [number, number] => {
      const other = thumbs[index === 0 ? 1 : index - 1]?.value ?? 0;
      return other >= Math.min(a, b) && other <= Math.max(a, b) ? [0, cap] : [0, 100];
    }),
), { nil: undefined });

describe('thumbs moved together', () => {
  it('land a region only where both of its thumbs may rest, or leave it where it was', async () => {
    await fc.assert(fc.property(
      arbTrack, arbValues({ min: 2, max: 4 }), fc.nat(), arbBounds, arbBounds, fc.double({ min: -1.2, max: 1.2, noNaN: true }), fc.boolean(),
      ({ endless, p, step, stops, ordered }, values, pick, b0, b1, shift, pulls) => {
        const t = trackOf(endless, p);
        const index = 1 + (pick % (values.length - 1));
        const pair = [index - 1, index] as const;
        const thumbs: Thumb[] = values.map((value, i) => ({ value, ...(i === pair[0] && b0 ? { bounds: b0 } : i === pair[1] && b1 ? { bounds: b1 } : {}) }));
        const f = values.map(t.toFraction);
        const dragSpan: DragSpan = { min: t.min, max: t.max, step, ordered };
        const limits = regionLimits(thumbs, index, f, t.toFraction, dragSpan);
        const span: PairSpan = { min: t.min, max: t.max, toFraction: t.toFraction, toValue: t.toValue };
        const snap: RegionSnap = { step, range: t.range, stops, endAt: t.endAt, pull: pulls ? 0.05 : 0 };
        const start = [values[pair[0]]!, values[pair[1]]!] as const;
        const fPair = [f[pair[0]]!, f[pair[1]]!] as const;
        const out = shiftedPair({ thumbs, pair, values: start, f: fPair, limits, bounded: !!(b0 || b1), ordered, span }, shift, snap);
        if (out[0] === start[0] && out[1] === start[1]) return;
        const at = out.map(t.toFraction);
        for (const v of out) expect(restsAt(v, t, t.range)).toBe(true);
        expect(Math.abs(at[1]! - at[0]! - (fPair[1] - fPair[0]))).toBeLessThan(EPS);
        at.forEach((x, k) => {
          expect(x).toBeGreaterThanOrEqual(limits[k]![0] - EPS);
          expect(x).toBeLessThanOrEqual(limits[k]![1] + EPS);
        });
        pairBounds(thumbs, pair, out, span).forEach(([lo, hi], k) => {
          expect(at[k]!).toBeGreaterThanOrEqual(lo - EPS);
          expect(at[k]!).toBeLessThanOrEqual(hi + EPS);
        });
        if (ordered) expect(keepsApart(start, out, step, t.min, t.max)).toBe(true);
      },
    ), runs(RUNS));
  }, timeoutFor(RUNS, 2));

  it('land a shift-all drag only where every thumb may rest, or leave them where they were', async () => {
    await fc.assert(fc.property(
      arbTrack, arbValues({ min: 1, max: 5 }), fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: -1.2, max: 1.2, noNaN: true }),
      ({ endless, p, step, stops, ordered }, values, anchor, by) => {
        const t = trackOf(endless, p);
        const snap: TogetherSnap = { strict: false, stops, step, range: t.range, endAt: t.endAt };
        const out = shiftedValues(values, anchor, anchor + by, { valueToFraction: t.toFraction, fractionToValue: t.toValue, min: t.min, max: t.max, ordered, snap });
        if (out.every((v, i) => v === values[i])) return;
        for (const v of out) expect(restsAt(v, t, t.range)).toBe(true);
        if (ordered) expect(keepsApart(values, out, step, t.min, t.max)).toBe(true);
      },
    ), runs(RUNS));
  }, timeoutFor(RUNS, 2));
});
