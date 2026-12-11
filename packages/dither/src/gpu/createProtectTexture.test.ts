import { afterEach, describe, expect, it, vi } from 'vitest';
import { createProtectTexture } from './createProtectTexture';

describe('createProtectTexture', () => {
  it('refuses a mask of the wrong size before making a bitmap', async () => {
    await expect(createProtectTexture(new Uint8Array(5), 2, 3)).rejects.toThrow(RangeError);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('makes a 1×1 texture for a grid of no dots, however long its other side, as ImageData refuses a zero size', async () => {
    const sizes: string[] = [];
    vi.stubGlobal('ImageData', class {
      constructor(data: Uint8ClampedArray, w: number, h: number) {
        if (w === 0 || h === 0 || data.length !== w * h * 4) throw new RangeError(`IndexSizeError ${w}x${h}`);
        sizes.push(`${w}x${h}`);
      }
    });
    vi.stubGlobal('createImageBitmap', async () => ({ close() {} }));
    const t = await createProtectTexture(new Uint8Array(0), 0, 100_000);
    expect(sizes).toEqual(['1x1']);
    expect([t.width, t.height]).toEqual([0, 100_000]);
    t.dispose();
  });
});
