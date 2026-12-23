import { describe, it, expect } from 'vitest';
import { MAX_VECTOR_RASTER_PIXELS, firstVectorScale, vectorRasterSize } from './vectorRaster';
import { maxImageTextureSide } from '../cache/GLImageCache';

const first = (width: number, height: number) =>
  vectorRasterSize({ width, height }, firstVectorScale({ width, height }));

describe('vectorRasterSize', () => {
  it('keeps a declared size inside the caps', () => {
    expect(first(300, 150)).toEqual({ width: 300, height: 150 });
  });

  it('scales a huge declared size down to the texture side and the pixel ceiling, keeping its shape', () => {
    const { width, height } = first(40_000, 20_000);
    expect(Math.max(width, height)).toBeLessThanOrEqual(maxImageTextureSide());
    expect(width * height).toBeLessThanOrEqual(MAX_VECTOR_RASTER_PIXELS);
    expect(width / height).toBeCloseTo(2, 2);
  });

  it('fills the texture side exactly when the side is the cap', () => {
    for (let width = 4097; width < 9000; width += 7) expect(first(width, 10).width).toBe(4096);
  });
});
