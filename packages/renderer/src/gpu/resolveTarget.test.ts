import { expect, it } from 'vitest';
import { clipResolve } from './resolveTarget';

it('truncates destination offsets and dimensions before clipping a resolve', () => {
  const size = { width: 4, height: 4 };
  expect(clipResolve(size, size, 3.9, 2.9, -0.5, 1.9)).toEqual({ sx: 0, sy: 0, dx: 0, dy: 1, width: 3, height: 2 });
  expect(clipResolve(size, size, 3.9, 2.9, -1.5, 3.9)).toEqual({ sx: 1, sy: 0, dx: 0, dy: 3, width: 2, height: 1 });
  expect(clipResolve(size, size, 0.9, 1.9, 0, 0)).toBeNull();
});
