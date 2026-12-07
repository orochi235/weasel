import { describe, it, expect } from 'vitest';
import { pathSignedArea } from '../paths/winding';
import { trianglesToPath } from './trianglesToPath';

const shifted = (xs: number[], dx: number): number[] => xs.map((v, i) => (i % 2 === 0 ? v + dx : v));

describe('trianglesToPath at large coordinates', () => {
  it('counts a double-precision triangle given twice, once each way, once', () => {
    for (const b of [2 ** 27, 2 ** 30]) {
      const mesh = [b, b, b, b + 1, b + 1, b];
      const out = trianglesToPath(mesh, [0, 1, 2, 0, 2, 1]);
      expect(Math.abs(pathSignedArea(out))).toBeCloseTo(0.5, 6);
    }
  });
});
