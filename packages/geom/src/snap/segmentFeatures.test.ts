import { describe, expect, test } from 'vitest';
import { perpendicularTsFrom, segmentExtremaT, tangentTsFrom } from './segmentFeatures';

test('finds tangent contacts within the same sampling interval', () => {
  const roots = tangentTsFrom([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 100 }], { x: 51, y: 26.0099 });
  expect(roots).toHaveLength(2);
  expect(roots[0]).toBeCloseTo(0.509, 8);
  expect(roots[1]).toBeCloseTo(0.511, 8);
});

test('includes perpendicular feet at either endpoint', () => {
  const line = [{ x: 0, y: 0 }, { x: 10, y: 0 }];
  expect(perpendicularTsFrom(line, { x: 0, y: 1 })).toEqual([0]);
  expect(perpendicularTsFrom(line, { x: 10, y: 1 })).toEqual([1]);
});

test('identifies two nearby perpendicular feet on a cubic', () => {
  const t = 0.51;
  const y = (1 + 15 * t ** 4) / (6 * t);
  const x = t + 3 * t ** 2 * (t ** 3 - y) + 1e-6;
  const roots = perpendicularTsFrom([{ x: 0, y: 0 }, { x: 1 / 3, y: 0 }, { x: 2 / 3, y: 0 }, { x: 1, y: 1 }], { x, y });
  expect(roots).toHaveLength(3);
  expect(roots[1]).toBeCloseTo(0.509293, 6);
  expect(roots[2]).toBeCloseTo(0.510705, 6);
});

test('finds a perpendicular foot at a double root', () => {
  const over = (x: number, y: number) => ({ x: x / 256, y: y / 256 });
  const roots = perpendicularTsFrom([over(0, 0), over(12167, 0), over(24334, 24334)], over(-17576, 35489));
  expect(roots).toHaveLength(1);
  expect(roots[0]).toBeCloseTo(13 / 23, 7);
});

describe('a point where the curve stands still', () => {
  const pts = (...c: number[]) => Array.from({ length: c.length / 2 }, (_, i) => ({ x: c[2 * i]!, y: c[2 * i + 1]! }));
  // Each stands still at `t`, at the origin, and leaves it along the x-axis.
  const cases = [
    { name: 'an interior cusp', seg: pts(6, -3, -2, 3, -2, -3, 6, 3), t: 0.5 },
    { name: 'a start handle on its anchor', seg: pts(0, 0, 0, 0, 5, 0, 9, 6), t: 0 },
    { name: 'an end handle on its anchor', seg: pts(9, 6, 5, 0, 0, 0, 0, 0), t: 1 },
  ];
  for (const { name, seg, t } of cases) {
    const at = (ts: number[]) => ts.filter((v) => Math.abs(v - t) < 1e-3);
    test(`${name} is a contact only from where its limiting tangent makes one`, () => {
      expect(at(tangentTsFrom(seg, { x: -10, y: 10 }))).toEqual([]);
      expect(at(perpendicularTsFrom(seg, { x: -10, y: 10 }))).toEqual([]);
      expect(at(tangentTsFrom(seg, { x: -10, y: 0 }))).toEqual([t]);
      expect(at(perpendicularTsFrom(seg, { x: -10, y: 0 }))).toEqual([]);
      expect(at(tangentTsFrom(seg, { x: 0, y: 10 }))).toEqual([]);
      expect(at(perpendicularTsFrom(seg, { x: 0, y: 10 }))).toEqual([t]);
    });
  }
});

test('finds contacts along short nonzero endpoint handles', () => {
  const seg = [{ x: 0, y: 0 }, { x: 0.00001, y: 0 }, { x: 0.00002, y: 50 }, { x: 0.00003, y: 100 }];
  expect(tangentTsFrom(seg, { x: -20, y: 0 })).toContain(0);
  expect(tangentTsFrom([...seg].reverse(), { x: -20, y: 0 })).toContain(1);
  expect(perpendicularTsFrom(seg, { x: 0, y: 20 })).toContain(0);
});

test('requires an axis-aligned limiting tangent at a collapsed endpoint', () => {
  const seg = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 10 }, { x: 20, y: 30 }];
  expect(segmentExtremaT(seg)).toEqual([]);
  expect(segmentExtremaT([...seg].reverse())).toEqual([]);
  const end = { x: 99.1, y: 100.3 };
  expect(segmentExtremaT([{ x: 0, y: 0 }, { x: 1 / 691, y: 1 / 877 }, end, end])).toEqual([]);
});

test('keeps stationary extrema where an axis turns or the limiting tangent is axis-aligned', () => {
  expect(segmentExtremaT([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 30 }])).toEqual([0]);
  expect(segmentExtremaT([{ x: 6, y: -3 }, { x: -2, y: 3 }, { x: -2, y: -3 }, { x: 6, y: 3 }])).toEqual([0.5]);
  expect(segmentExtremaT([{ x: -1, y: -1 }, { x: 1, y: 1 }, { x: -1, y: -1 }, { x: 1, y: 1 }])).toEqual([]);
});
