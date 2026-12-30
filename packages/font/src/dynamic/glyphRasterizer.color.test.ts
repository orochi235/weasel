import { afterEach, expect, it, vi } from 'vitest';
import { createCanvasRasterizer } from './glyphRasterizer';

afterEach(() => vi.unstubAllGlobals());

it.each([
  [[255, 250, 240, 255], [255, 250, 240, 255]],
  [[255, 0, 0, 64], [64, 0, 0, 64]],
  [[255, 255, 255, 255], [255, 255, 255, 255]],
])('preserves the intrinsic ink %j', (ink, premultiplied) => {
  class Canvas {
    width = 144;
    height = 144;
    getContext() {
      return {
        measureText: () => ({ width: 10, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 0 }),
        clearRect: () => {},
        fillText: () => {},
        getImageData: () => ({ data: Uint8ClampedArray.from(ink) }),
      };
    }
  }
  vi.stubGlobal('OffscreenCanvas', Canvas);
  const glyph = createCanvasRasterizer().rasterizeColor!('Color font', 400, 'normal', '🌈');
  expect(glyph?.rgba).toEqual(Uint8ClampedArray.from(premultiplied));
});
