/** The loupe's crop against the readback's: both center on the one device pixel the aim lands on. */
import { describe, expect, it } from 'vitest';
import { framebufferCrop } from './pixelReadback';

describe('framebufferCrop', () => {
  it('centers the lens on the device pixel a fractional density puts the aim on', () => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [150, 150];
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 }) as DOMRect;
    // CSS x = 1 + 1 = 2 lands on device x = 3 at density 1.5; a 1-CSS-px lens reads 2 device px around it.
    const crop = framebufferCrop(canvas, { x: 1, y: 0, width: 50, height: 50 }, { x: 1, y: 10 }, 1, 1, 1);
    expect(crop?.region).toEqual({ x: 2, y: 14, width: 2, height: 2 });
    expect(crop?.place).toEqual({ source: { x: 0, y: 0, width: 2, height: 2 }, at: { x: 0, y: 0, width: 1, height: 1 } });
  });

  it.each([
    ['the last half pixel of the canvas', undefined, { x: 399.75, y: 299.75 }, { x: 399, y: 299 }],
    ['the last half pixel of a pane', { x: 100, y: 50, width: 200, height: 100 }, { x: 199.75, y: 99.75 }, { x: 299, y: 149 }],
  ])('reads the color at %s', (_, pane, aim, pixel) => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [400, 300];
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 300 }) as DOMRect;
    const crop = framebufferCrop(canvas, pane, aim, 1, 1, 1);
    expect(crop?.region).toEqual({ ...pixel, width: 1, height: 1 });
    expect(crop?.place.source).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });

  it('reads nothing at a point past its pane', () => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [400, 300];
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 300 }) as DOMRect;
    const crop = framebufferCrop(canvas, { x: 100, y: 50, width: 200, height: 100 }, { x: 200, y: 50 }, 1, 1, 1);
    expect(crop?.place.source.width).toBe(0);
  });
});
