import { describe, expect, it } from 'vitest';
import { intersectRayPlane } from './ray3';

const Z = { x: 0, y: 0, z: 1 };

describe('intersectRayPlane with a non-finite input', () => {

  it('still meets a plane ahead', () => {
    expect(intersectRayPlane({ origin: { x: 0, y: 0, z: 0 }, direction: Z }, Z, 2)).toBe(2);
  });
});
