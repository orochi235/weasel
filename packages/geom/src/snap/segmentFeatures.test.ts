import { expect, test } from 'vitest';
import { perpendicularTsFrom, tangentTsFrom } from './segmentFeatures';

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
