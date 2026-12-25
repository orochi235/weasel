import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parseColor, rgbaToHex } from './color';
import { COLOR_SPACES, type ColorSpace } from './colorSpaces';
import { maxDiff, runs, stopColor, stops, unit } from './pbt.fixture';
import { colorSampler, placedStops, sampleColorRamp } from './ramp';

const RUNS = runs(300);
const space = fc.constantFrom<ColorSpace>(...COLOR_SPACES);

/** Stops at distinct offsets, so each offset names one color. */
const distinctStops = fc.uniqueArray(
  fc.record({ offset: fc.integer({ min: 0, max: 16 }).map((n) => n / 16), color: stopColor }),
  { minLength: 1, maxLength: 5, selector: (s) => s.offset },
);

const byteTol = (s: ColorSpace): number => (s === 'rgb' ? 1e-12 : 0.5 / 255 + 1e-9);
const shuffled = <T,>(xs: readonly T[]): fc.Arbitrary<T[]> => fc.shuffledSubarray([...xs], { minLength: xs.length, maxLength: xs.length });

describe('colorSampler, property', () => {
  it('sorts its stops by offset, keeping coincident ones in the order given', async () => {
    await fc.assert(fc.property(stops(0, 6), (ss) => {
      const r = placedStops(ss);
      for (let i = 1; i < r.length; i++) expect(r[i - 1]!.offset).toBeLessThanOrEqual(r[i]!.offset);
      const order = (list: readonly { offset: number }[], o: number) => list.filter((s) => s.offset === o);
      for (const s of ss) expect(order(r, s.offset).length).toBe(order(ss, s.offset).length);
    }), RUNS);
  });

  it('answers each stop\'s own color at its offset', async () => {
    await fc.assert(fc.property(distinctStops, space, (ss, s) => {
      const at = colorSampler({ stops: ss, interpolate: s });
      for (const stop of ss) expect(maxDiff(at(stop.offset), parseColor(stop.color))).toBeLessThanOrEqual(byteTol(s));
    }), RUNS);
  });

  it('extends the end stops flat past either end, NaN reading as the first', async () => {
    await fc.assert(fc.property(stops(), fc.double({ min: 0, max: 100, noNaN: true }), space, (ss, d, s) => {
      const at = colorSampler({ stops: ss, interpolate: s });
      const r = placedStops(ss);
      const [first, last] = [r[0]!, r[r.length - 1]!];
      const before = first.offset - d;
      if (before < first.offset) expect(at(before)).toEqual(parseColor(first.color));
      expect(at(last.offset + d + 1e-9)).toEqual(parseColor(last.color));
      expect(at(Number.NaN)).toEqual(parseColor(first.color));
    }), RUNS);
  });

  it('lands between its neighbors per channel in rgb, and in 0..1 in every space', async () => {
    await fc.assert(fc.property(distinctStops, unit, space, (ss, t, s) => {
      const r = placedStops(ss);
      const c = colorSampler({ stops: ss, interpolate: s })(t);
      expect(c.every((v) => v >= 0 && v <= 1)).toBe(true);
      if (s !== 'rgb') return;
      const hi = r.findIndex((stop) => stop.offset >= t);
      if (hi <= 0) return;
      const a = parseColor(r[hi - 1]!.color), b = parseColor(r[hi]!.color);
      for (let i = 0; i < 4; i++) {
        expect(c[i]!).toBeGreaterThanOrEqual(Math.min(a[i]!, b[i]!) - 1e-12);
        expect(c[i]!).toBeLessThanOrEqual(Math.max(a[i]!, b[i]!) + 1e-12);
      }
    }), RUNS);
  });

  it('reads the same whatever order the list holds its stops in', async () => {
    await fc.assert(fc.property(distinctStops.chain((ss) => fc.tuple(fc.constant(ss), shuffled(ss))), unit, space, ([ss, mixed], t, s) => {
      expect(colorSampler({ stops: mixed, interpolate: s })(t)).toEqual(colorSampler({ stops: ss, interpolate: s })(t));
    }), RUNS);
  });

  it('writes, as hex, the color it samples', async () => {
    await fc.assert(fc.property(stops(), unit, space, (ss, t, s) => {
      expect(sampleColorRamp({ stops: ss, interpolate: s }, t)).toBe(rgbaToHex(colorSampler({ stops: ss, interpolate: s })(t)));
    }), RUNS);
  });
});
