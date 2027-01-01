import { expect, it } from 'vitest';
import { drawnSize } from './imagePainter';

it.each([
  [0, undefined, { x: 1, y: 4 }, 200, 80],
  [Math.PI / 2, undefined, { x: 1, y: 4 }, 800, 20],
  [Math.PI / 4, undefined, { x: -1, y: 4 }, 100 * Math.sqrt(34), 10 * Math.sqrt(34)],
  [Math.PI / 2, [2, 0, 0, 3] as const, { x: 1, y: 4 }, 1600, 60],
  [Math.PI / 2, undefined, { x: 4, y: 4 }, 800, 80],
] as const)('sizes a turned image using the whole frame and view (%s, %j, %j)', (rotation, transform, scale, width, height) => {
  const size = drawnSize({ x: 0, y: 0, width: 200, height: 20, rotation, transform }, undefined, 4, scale);
  expect(size?.width).toBeCloseTo(width);
  expect(size?.height).toBeCloseTo(height);
});
