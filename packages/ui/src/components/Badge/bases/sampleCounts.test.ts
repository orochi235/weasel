import { describe, expect, it } from 'vitest';
import { BASES } from '.';
import { MAX_SAMPLES } from './polygonSampler';

const vertexCount = (path: string) => (path.match(/[ML] /g) ?? []).length;

describe('a base sample count', () => {
  for (const key of ['octant-spline', 'octant-bspline'] as const) {
    it(`stops at ${MAX_SAMPLES} on ${key}`, () => {
      expect(vertexCount(BASES[key].build({ samples: 1e8 }, 80, 80).bodyPath)).toBe(MAX_SAMPLES);
    });
  }
});
