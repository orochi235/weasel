import { expect, it } from 'vitest';
import { expectSamePose } from './frameFixture';

it('compares affine transforms with an implicit identity', () => {
  const upright = { x: 0, y: 0, width: 10, height: 10 };
  expect(() => expectSamePose({ ...upright, transform: [1, 0, 1, 1] }, upright)).toThrow('pose mismatch');
  expectSamePose({ ...upright, transform: [1, 0, 0, 1] }, upright);
});
