/**
 * Property test of thumbs moved together: whatever the step, scale, bounds, stops and endless ends, a region drag and a
 * shift-all drag leave every thumb where it may rest, or leave them all where they started; and where legality is
 * known exactly (fixed bounds, no stops pulling, no endless end, and for shift-all a linear track), they land no farther
 * from the request than the nearest legal landing a brute-force walk of the grid finds.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { snapToStep } from '@weasel-js/quantity';
import { runs, timeoutFor } from '../../pbt.fixture';
import { restsAt } from './placeTogether';
import { pairBounds, regionLimits, shiftedPair, type PairSpan, type RegionSnap } from './regionPlace';
import { gridValue, keepsApart, shiftedValues, type DragSpan, type ShiftScale, type TogetherSnap } from './thumbDragValues';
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
        const limits = regionLimits(thumbs, [index - 1, index], f, t.toFraction, dragSpan);
        const span: PairSpan = { min: t.min, max: t.max, toFraction: t.toFraction, toValue: t.toValue };
        const snap: RegionSnap = { step, range: t.range, stops, endAt: t.endAt, pull: pulls ? 0.05 : 0 };
        const start = [values[pair[0]]!, values[pair[1]]!] as const;
        const fPair = [f[pair[0]]!, f[pair[1]]!] as const;
        const region = { thumbs, pair, values: start, f: fPair, limits, bounded: !!(b0 || b1), ordered, span };
        const legal = (vs: readonly number[]): boolean => {
          const at = vs.map(t.toFraction);
          if (!vs.every((v) => restsAt(v, t, t.range))) return false;
          if (Math.abs(at[1]! - at[0]! - (fPair[1] - fPair[0])) >= EPS) return false;
          if (!at.every((x, k) => x >= limits[k]![0] - EPS && x <= limits[k]![1] + EPS)) return false;
          if (!pairBounds(thumbs, pair, vs, span).every(([lo, hi], k) => at[k]! >= lo - EPS && at[k]! <= hi + EPS)) return false;
          return !ordered || keepsApart(start, vs, step, t.min, t.max);
        };
        const out = shiftedPair(region, shift, snap);
        const moved = out[0] !== start[0] || out[1] !== start[1];
        if (moved) expect(legal(out)).toBe(true);
        if (endless !== 'none' || step === undefined || pulls || typeof b0 === 'function' || typeof b1 === 'function' || !legal(start)) return;
        // Every landing the grid gives the snapped thumb, the other carried the same track distance.
        const onGrid = (v: number) => Math.abs(snapToStep(v, step, t.range[0]) - v) < 1e-9;
        const j = !onGrid(start[0]) && onGrid(start[1]) ? 1 : 0;
        const dOf = (vs: readonly number[]) => t.toFraction(vs[j]!) - fPair[j]!;
        let best = Math.abs(shift);
        for (let g = t.range[0]; g <= t.range[1] + 1e-9; g += step) {
          const d = t.toFraction(g) - fPair[j]!;
          if (d * shift < 0 || Math.abs(d) > Math.abs(shift)) continue;
          const vs = [0, 1].map((k) => (k === j ? g : t.toValue(fPair[k]! + d)));
          if (legal(vs)) best = Math.min(best, Math.abs(d - shift));
        }
        expect(Math.abs((moved ? dOf(out) : 0) - shift)).toBeLessThanOrEqual(best + 1e-6);
      },
    ), runs(RUNS));
  }, timeoutFor(RUNS, 2));

  it('land a shift-all drag only where every thumb may rest, or leave them where they were', async () => {
    await fc.assert(fc.property(
      arbTrack, arbValues({ min: 1, max: 5 }), fc.double({ min: 0, max: 1, noNaN: true }), fc.double({ min: -1.2, max: 1.2, noNaN: true }),
      ({ endless, p, step, stops, ordered }, values, anchor, by) => {
        const t = trackOf(endless, p);
        const snap: TogetherSnap = { strict: false, stops, step, range: t.range, endAt: t.endAt };
        const scale: ShiftScale = { valueToFraction: t.toFraction, fractionToValue: t.toValue, min: t.min, max: t.max, ordered, snap };
        const out = shiftedValues(values, anchor, anchor + by, scale);
        const legal = (vs: readonly number[]) => !ordered || keepsApart(values, vs, step, t.min, t.max);
        if (!out.every((v, i) => v === values[i])) {
          for (const v of out) expect(restsAt(v, t, t.range)).toBe(true);
          expect(legal(out)).toBe(true);
        }
        if (p !== 1 || endless !== 'none' || step === undefined) return;
        // Walk every stretch of the grid back from the request, as far as the track lets the thumbs go: the first legal
        // one is the nearest.
        const starts = values.map(t.toFraction);
        const r = Math.min(Math.max(anchor + by - anchor, -Math.min(...starts)), 1 - Math.max(...starts));
        const landing = (d: number) => starts.map((f) => gridValue(t.toValue(f + d), snap));
        const points = new Set<number>([r]);
        for (const f of starts) {
          for (let k = -1; k * step <= t.max; k++) {
            const c = t.toFraction(t.range[0] + (k + 0.5) * step) - f;
            if (Math.sign(c) === Math.sign(r) && Math.abs(c) <= Math.abs(r) + 1e-12) points.add(c - Math.sign(r) * 1e-10);
          }
        }
        const nearest = [...points].sort((a, b) => Math.abs(b) - Math.abs(a)).filter((d) => d !== 0 && Math.sign(d) === Math.sign(r)).map(landing).find(legal) ?? values;
        out.forEach((v, i) => expect(v).toBeCloseTo(nearest[i]!, 6));
      },
    ), runs(RUNS));
  }, timeoutFor(RUNS, 2));
});
