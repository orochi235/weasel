import { describe, expect, test } from 'vitest';
import { segmentExtremaT } from './segmentFeatures';

describe('segmentExtremaT', () => {
  test('a cusp, where both axes turn at a double root, is listed once', () => {
    const cusp = [{ x: 0, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }, { x: 100, y: 0 }];
    expect(segmentExtremaT(cusp)).toEqual([0.5]);
  });
});
