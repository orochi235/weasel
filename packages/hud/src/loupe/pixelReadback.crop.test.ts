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
});
