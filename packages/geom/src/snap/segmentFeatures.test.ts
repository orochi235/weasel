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
