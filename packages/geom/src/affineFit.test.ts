import { describe, expect, it } from 'vitest';
import { multiply, rotate, scale, transformCoords, translate, type Affine } from './affine';
import { fitAffine } from './affineFit';

const expectAffine = (got: Affine | null, want: Affine) => {
  expect(got).not.toBeNull();
  got!.forEach((v, i) => expect(v).toBeCloseTo(want[i], 9));
};

describe('fitAffine', () => {
  it('recovers the map between a point set and its image', () => {
    const m = multiply(translate(40, -7), multiply(rotate(0.9), scale(1.5, 0.6)));
    const from = Float64Array.of(0, 0, 100, 0, 100, 100, 0, 100, 30, 70);
    expectAffine(fitAffine(from, transformCoords(m, from)), m);
  });

  it('recovers a turn and an even scale of points on one line', () => {
    const m = multiply(translate(5, 5), multiply(rotate(-1.1), scale(2, 2)));
    const from = Float64Array.of(0, 0, 10, 10, 30, 30);
    expectAffine(fitAffine(from, transformCoords(m, from)), m);
  });

  it('has no fit for fewer than two distinct points', () => {
    expect(fitAffine(Float64Array.of(3, 3, 3, 3), Float64Array.of(1, 1, 1, 1))).toBeNull();
    // One point repeated away from the origin: its mean rounds, leaving a spread of noise.
    const v = 98765.4321;
    expect(fitAffine(Float64Array.of(v, v, v, v, v, v), Float64Array.of(1, 2, 3, 4, 5, 6))).toBeNull();
  });

  it('fits distinct points however small their coordinates', () => {
    const m = multiply(rotate(0.4), scale(2, 3));
    const from = Float64Array.of(0, 0, 1e-13, 0, 0, 1e-13, 1e-13, 1e-13);
    const got = fitAffine(from, transformCoords(m, from));
    expect(got).not.toBeNull();
    got!.slice(0, 4).forEach((x, i) => expect(x).toBeCloseTo(m[i], 9));
  });

  it('fits distinct points far from the origin', () => {
    const from = Float64Array.of(1e13, 0, 1e13 + 1, 0);
    const got = fitAffine(from, from);
    expect(got).not.toBeNull();
    got!.slice(0, 4).forEach((x, i) => expect(x).toBeCloseTo([1, 0, 0, 1][i], 9));
  });
});

it('fits many samples spread closely about a point far from the origin', () => {
  const square = [1, 1, -1, 1, -1, -1, 1, -1];
  const from = Float64Array.from({ length: 200000 }, (_v, i) => 1e9 + square[i % 8] / 32);
  const got = fitAffine(from, from);
  expect(got).not.toBeNull();
  got!.slice(0, 4).forEach((x, i) => expect(x).toBeCloseTo([1, 0, 0, 1][i], 9));
  const [a, b, c, d, e, f] = got!;
  expect(a * 1e9 + c * 1e9 + e).toBeCloseTo(1e9, 5);
  expect(b * 1e9 + d * 1e9 + f).toBeCloseTo(1e9, 5);
});

it('fits independent scaling along the thin axis of a noncollinear shape', () => {
  const from = [0, 0, 2000, 0, 2000, 0.001, 0, 0.001];
  const to = [0, 0, 2000, 0, 2000, 0.004, 0, 0.004];
  expect(fitAffine(from, to)).toEqual([1, 0, 0, 4, 0, 0]);
});
