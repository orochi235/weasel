import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  __setImageLoaderForTests, _resetImageCacheForTests, adoptBitmapSrc, getImageBitmap, imageLoadsSettled, imagePending,
  releaseImage,
} from './imageCache';

const SVG = 'data:image/svg+xml,%3Csvg%3E';
const FOREIGN = 'weasel-bitmap:elsewhere.1';
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const square = (side = 2) => ({ width: side, height: side, close: vi.fn() }) as unknown as ImageBitmap;
const never = () => new Promise<ImageBitmap>(() => {});

/** Load the SVG, whose every re-raster then goes to `reraster`, and start one. */
async function rerastering(reraster: () => Promise<ImageBitmap>): Promise<void> {
  __setImageLoaderForTests((_src, size) => (size ? reraster() : Promise.resolve(square(100))));
  getImageBitmap(SVG);
  await flush();
  getImageBitmap(SVG, { width: 400, height: 400 });
}

describe('imageLoadsSettled on a load nothing wants any more', () => {
  beforeEach(() => _resetImageCacheForTests());

  it('settles when the source is released', async () => {
    __setImageLoaderForTests(never);
    getImageBitmap('a.png');
    const settled = imageLoadsSettled(['a.png']);
    releaseImage('a.png');
    expect(await settled).toBe(1);
  });

  it('settles when a bitmap is adopted in its place', async () => {
    __setImageLoaderForTests(never);
    getImageBitmap(FOREIGN);
    const settled = imageLoadsSettled([FOREIGN]);
    adoptBitmapSrc(FOREIGN, square());
    expect(await settled).toBe(1);
    expect(imagePending(FOREIGN)).toBe(false);
  });

  it('settles when the source is released during a re-raster', async () => {
    await rerastering(never);
    const settled = imageLoadsSettled([SVG]);
    releaseImage(SVG);
    expect(await settled).toBe(1);
  });

  it('closes what was dropped meanwhile once the last load that could answer with it is released', () => {
    __setImageLoaderForTests(never);
    getImageBitmap('stalled.png');
    const frame = square();
    adoptBitmapSrc(FOREIGN, frame);
    adoptBitmapSrc(FOREIGN, square());
    getImageBitmap('later.png');
    expect(frame.close).not.toHaveBeenCalled();
    releaseImage('stalled.png');
    expect(frame.close).toHaveBeenCalledTimes(1);
  });
});

describe('a loader that waits on its own source as it starts', () => {
  beforeEach(() => _resetImageCacheForTests());

  it('waits for the load it is starting', async () => {
    let settled!: Promise<number>;
    __setImageLoaderForTests(async (src) => { settled = imageLoadsSettled([src]); return square(); });
    getImageBitmap('a.png');
    expect(await settled).toBe(1);
    expect(getImageBitmap('a.png')).toBeDefined();
  });

  it('waits for the re-raster it is starting', async () => {
    let settled!: Promise<number>;
    await rerastering(async () => { settled = imageLoadsSettled([SVG]); return square(400); });
    expect(await settled).toBe(1);
    expect(getImageBitmap(SVG)?.width).toBe(400);
  });
});
