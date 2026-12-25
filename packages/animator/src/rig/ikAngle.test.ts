import { describe, expect, it } from 'vitest';
import { mat3 } from '@weasel-js/geom';
import { closestIkAngle } from './ikAngle';

describe('closestIkAngle with every angle as near', () => {
  it('keeps the rotation, rather than taking a limit bound nearer only by rounding', () => {
    const limit = { min: -1, max: 1 };
    for (let k = 0; k <= 200; k++) {
      const rotation = -1 + k / 100;
      for (const point of [[1.7, 0.3], [10, 0], [0.1, -3.3]] as const) {
        const { angle, cut } = closestIkAngle(mat3.fromAffine([Math.cos(0.37), Math.sin(0.37), -Math.sin(0.37), Math.cos(0.37), 0, 0]), point, [0, 0], rotation, limit);
        expect(angle).toBe(rotation);
        expect(cut).toBe(false);
      }
    }
  });
});

