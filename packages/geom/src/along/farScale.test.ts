import { describe, expect, it } from 'vitest';
import { segmentLength } from '../paths/segmentLength';
import { arcLookup, lookupLength, lookupT } from './arcLookup';
import { lengthTable } from './lengthTable';
import { bezierDirection } from './bezier';

const K = 0.5522847498;
const quarter = [100, 0, 100, 100 * K, 100 * K, 100, 0, 100];

describe('a curve whose derivative overflows', () => {
  const c = [0, 0, 1e308, 0, 1e308, 0, 1e308, 0];

  it('measures and inverts its arc as segmentLength does', () => {
    const lk = arcLookup(c, 2);
    expect(lookupLength(c, 2, lk, 1) / 1e308).toBeCloseTo(1, 9);
    expect(lookupLength(c, 2, lk, 1) / segmentLength(c, 2)).toBeCloseTo(1, 9);
    const t = lookupT(c, 2, lk, 0.5e308);
    expect(lookupLength(c, 2, lk, t) / 0.5e308).toBeCloseTo(1, 9);
  });
});

describe('a curve at either end of the double range', () => {
  for (const scale of [1e-160, 1e160]) {
    const c = quarter.map((v) => v * scale);

    it(`measures its arc at ${scale} the same as at 1`, () => {
      const lk = arcLookup(c, 2);
      expect(lk.s[16] / scale).toBeCloseTo(segmentLength(quarter, 2), 6);
    });

    it(`has a direction at ${scale}`, () => {
      for (const t of [0, 0.5, 1]) {
        const d = bezierDirection(c, 2, t);
        expect(d).not.toBeNull();
        expect(Math.hypot(...d!)).toBeCloseTo(1, 12);
      }
    });
  }
});

describe('a straight segment at either end of the double range', () => {
  for (const scale of [1e-170, 1e160]) {
    it(`measures a line of ${scale} at its length`, () => {
      const run = { points: [0, 0, 3 * scale, 4 * scale], closed: false };
      expect(lengthTable([run], 2).total / scale).toBeCloseTo(5, 12);
      const run3 = { points: [0, 0, 0, 2 * scale, 3 * scale, 6 * scale], closed: false };
      expect(lengthTable([run3], 3).total / scale).toBeCloseTo(7, 12);
    });
  }
});
