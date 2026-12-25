import { describe, expect, it } from 'vitest';
import { pathBounds } from './glyphRasterizer';

describe('pathBounds', () => {
  it.each([
    ['absolute lines', 'M0.25 0L0.75 0L0.75 -0.5L0.25 -0.5Z', [0.25, -0.5, 0.75, 0]],
    ['horizontal and vertical lines', 'M0 0H1V-1H0Z', [0, -1, 1, 0]],
    ['relative commands', 'm0.5 0 l0.25 0 v-0.5 h-0.25 z', [0.5, -0.5, 0.75, 0]],
    ['exponents written with a sign', 'M1e+0 0L2e+0 0L2e+0 1L1e+0 1Z', [1, 0, 2, 1]],
    ['a smooth cubic', 'M0 0C0 -1 1 -1 1 0S2 1 2 0Z', [0, -0.75, 2, 0.75]],
  ])('measures %s', (_name, d, want) => {
    const got = pathBounds(d);
    want.forEach((v, i) => expect(got[i]).toBeCloseTo(v, 9));
  });

  it('measures an arc by the curve it draws', () => {
    const [minX, minY, maxX, maxY] = pathBounds('M0 0A0.5 0.5 0 0 1 1 0Z');
    expect(minX).toBeCloseTo(0, 9);
    expect(maxX).toBeCloseTo(1, 9);
    expect(minY).toBeCloseTo(-0.5, 3);
    expect(maxY).toBeCloseTo(0, 9);
  });

  it('answers an empty box for data that draws nothing', () => {
    const [minX, minY, maxX, maxY] = pathBounds('');
    expect(maxX > minX && maxY > minY).toBe(false);
  });
});
