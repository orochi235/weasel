import { expect, it } from 'vitest';
import { clampedPieces } from './clampedPieces';

it.each([false, true])('combines signed crops with explicit flips: %s', (flip) => {
  const quad = { x: 0, y: 0, width: 24, height: 24, flipX: flip, flipY: flip };
  const source = { x: 16, y: 16, width: -24, height: -24 };
  const pieces = clampedPieces({ ...quad, source }, 32, 32);
  expect(pieces).toHaveLength(4);
  expect(pieces.every((piece) => piece.flipX === !flip && piece.flipY === !flip)).toBe(true);
  expect(pieces.find((piece) => piece.source.width === 16 && piece.source.height === 16))
    .toMatchObject({ x: flip ? 8 : 0, y: flip ? 8 : 0, width: 16, height: 16 });
});
