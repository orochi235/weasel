import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GLImageCache } from '../cache/GLImageCache';
import { webglDevice } from '../gpu/webgl/WebGLDevice';
import { createGLRecorder } from '../testing/glRecorder';
import type { ImageRasterSize } from './imageTypes';
import { __setImageLoaderForTests, _resetImageCacheForTests, adoptBitmapSrc, getImageBitmap, imagePending, standInImageBitmap } from './imageCache';

const SVG = 'data:image/svg+xml,%3Csvg%3E';
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const sized = ({ width, height }: ImageRasterSize) => ({ width, height, close: vi.fn() }) as unknown as ImageBitmap;

/** Answer every sized request with what `answer` makes of it, and record the widths asked for. */
function loader(natural: ImageRasterSize, answer: (size: ImageRasterSize) => ImageBitmap): number[] {
  const asked: number[] = [];
  __setImageLoaderForTests(async (_src, size) => {
    if (!size) return sized(natural);
    asked.push(size.width);
    return answer(size);
  });
  return asked;
}

async function drawnAt(width: number, height: number): Promise<ImageBitmap> {
  getImageBitmap(SVG, { width, height });
  await flush();
  return getImageBitmap(SVG)!;
}

describe('an SVG re-raster answered at another size', () => {
  beforeEach(() => _resetImageCacheForTests());

  it.each([[1024, 5000], [4096, 1024], [8192, 8192], [5000, 768]])(
    'keeps an uploadable raster and does not repeatedly ask for a %i×%i answer',
    async (width, height) => {
      const device = webglDevice(createGLRecorder().gl);
      const cache = new GLImageCache({ limits: { ...device.limits, maxTextureSize: 2048 } } as typeof device);
      try {
        const asked = loader({ width: 512, height: 512 }, () => sized({ width, height }));
        const held = await drawnAt(512, 512);
        for (let i = 0; i < 4; i++) expect(await drawnAt(1024, 1024)).toBe(held);
        expect(asked).toEqual([1024]);
      } finally {
        cache.dispose();
      }
    },
  );

  it('withholds a preloaded vector raster that exceeds a new renderer’s texture limit', async () => {
    const asked = loader({ width: 4096, height: 1024 }, sized);
    await drawnAt(4096, 1024);
    const device = webglDevice(createGLRecorder().gl);
    const cache = new GLImageCache({ limits: { ...device.limits, maxTextureSize: 2048 } } as typeof device);
    try {
      expect(standInImageBitmap(SVG)).toBeUndefined();
      expect(getImageBitmap(SVG)).toBeUndefined();
      expect(getImageBitmap(SVG, { width: 4096, height: 1024 })).toBeUndefined();
      expect(await drawnAt(4096, 1024)).toMatchObject({ width: 2048, height: 512 });
      expect(asked).toEqual([2048]);
    } finally {
      cache.dispose();
    }
  });

  it('keeps showing a texture that fits while replacing an over-budget raster', async () => {
    const device = webglDevice(createGLRecorder().gl);
    const cache = new GLImageCache({ limits: { ...device.limits, maxTextureSize: 8192 } } as typeof device);
    try {
      const asked = loader({ width: 5000, height: 4000 }, sized);
      const original = await drawnAt(5000, 4000);
      expect(getImageBitmap(SVG, { width: 800, height: 640 })).toBe(original);
      expect(asked).toEqual([1250]);
    } finally {
      cache.dispose();
    }
  });

  it('accepts a rounded raster that covers the requested pixels on both axes', async () => {
    const asked = loader({ width: 101, height: 51 }, () => sized({ width: 26, height: 12 }));
    await drawnAt(101, 51);
    expect(await drawnAt(25, 12)).toMatchObject({ width: 26, height: 12 });
    expect(asked).toEqual([25]);
  });

  it('retries the original size when a previously observed substitute fails', async () => {
    const asked = loader({ width: 400, height: 200 }, (size) => {
      if (size.width === 400) throw new Error('direct size unavailable');
      return sized(size.width === 800 ? { width: 400, height: 200 } : size);
    });
    await drawnAt(400, 200);
    await drawnAt(800, 400);
    await drawnAt(100, 50);
    await drawnAt(800, 400);
    expect(await drawnAt(800, 400)).toMatchObject({ width: 400, height: 200 });
    expect(asked).toEqual([800, 100, 400, 800]);
  });

  it('keeps the raster it has over a smaller one, and closes that', async () => {
    const small = sized({ width: 256, height: 256 });
    const asked = loader({ width: 512, height: 512 }, () => small);
    const held = await drawnAt(512, 512);
    expect(await drawnAt(1024, 1024)).toBe(held);
    expect(held.close).not.toHaveBeenCalled();
    expect(small.close).toHaveBeenCalledTimes(1);
    expect(imagePending(SVG)).toBe(false);
    await drawnAt(1024, 1024);
    expect(asked).toEqual([1024]);
  });

  it('keeps a raster that covers the size asked for over one short of it, and takes one that covers it closer', async () => {
    const answers = [100, 400];
    const asked = loader({ width: 800, height: 800 }, () => {
      const side = answers.shift()!;
      return sized({ width: side, height: side });
    });
    const held = await drawnAt(800, 800);
    expect(await drawnAt(200, 200)).toBe(held);
    expect(await drawnAt(50, 50)).toMatchObject({ width: 400 });
    expect(asked).toEqual([200, 50]);
  });

  it('asks for a failed size again only once another raster lands, not for an answer it refused', async () => {
    const asked: number[] = [];
    let refuse = true;
    __setImageLoaderForTests(async (_src, size) => {
      if (!size) return sized({ width: 100, height: 100 });
      asked.push(size.width);
      if (size.width === 200 && refuse) throw new Error('no such size');
      return sized(size.width === 400 ? { width: 100, height: 100 } : size);
    });
    await drawnAt(100, 100);
    for (let i = 0; i < 2; i++) for (const side of [200, 400]) await drawnAt(side, side);
    expect(asked).toEqual([200, 400]);
    refuse = false;
    await drawnAt(800, 800);
    // 800 landed as asked, so 200 is at most a shrink now.
    expect(await drawnAt(200, 200)).toMatchObject({ width: 200 });
    expect(asked).toEqual([200, 400, 800, 200]);
  });

  it('leaves the raster it has open when that is the answer', async () => {
    const held = sized({ width: 512, height: 512 });
    __setImageLoaderForTests(async () => held);
    await drawnAt(512, 512);
    expect(await drawnAt(1024, 1024)).toBe(held);
    expect(held.close).not.toHaveBeenCalled();
  });

  it('asks once for a size the loader cannot make, and after a shrink for the one it can', async () => {
    const asked = loader({ width: 400, height: 200 }, (size) => sized(size.width > 400 ? { width: 400, height: 200 } : size));
    await drawnAt(400, 200);
    const land = async () => {
      // With no renderer live, the floor a regrown raster sets lasts eight landings.
      for (let i = 0; i < 9; i++) adoptBitmapSrc('weasel-bitmap:elsewhere.1', sized({ width: 1, height: 1 }));
    };
    for (let cycle = 0; cycle < 3; cycle++) {
      expect(await drawnAt(100, 50)).toMatchObject({ width: 100 });
      expect(await drawnAt(800, 400)).toMatchObject({ width: 400 });
      await land();
    }
    expect(asked.filter((width) => width === 800)).toHaveLength(1);
    expect(asked).toEqual([100, 800, 100, 400, 100, 400]);
  });
});
