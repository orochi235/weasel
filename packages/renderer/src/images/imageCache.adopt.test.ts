import { afterEach, describe, expect, it, vi } from 'vitest';
import { releaseImageSource } from '../cache/GLImageCache';
import { imageReadsDuring } from './imageReads';
import {
  __setImageLoaderForTests, _resetImageCacheForTests, adoptBitmapSrc, bitmapSrc, getImageBitmap, imageStatus, isBitmapSrc,
  setImageCacheBudget,
} from './imageCache';
import { resolveImagePattern } from '../patterns/resolveImage';
import { getTexture, textureRegistry } from '../textures/registerTexture';

vi.mock('../cache/GLImageCache', async (original) => ({
  ...(await original<typeof import('../cache/GLImageCache')>()),
  releaseImageSource: vi.fn(),
}));

const bitmap = (w = 2) => ({ width: w, height: w, close() {} }) as unknown as ImageBitmap;
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('a bitmap name another realm minted', () => {
  afterEach(() => _resetImageCacheForTests());

  it('is held once adopted, and a name minted here cannot be', () => {
    const mine = bitmapSrc(bitmap());
    expect(isBitmapSrc(mine)).toBe(true);
    expect(() => adoptBitmapSrc(mine, bitmap())).toThrow();
    const foreign = 'weasel-bitmap:elsewhere.1';
    const b = bitmap();
    adoptBitmapSrc(foreign, b);
    expect(getImageBitmap(foreign)).toBe(b);
    expect(imageStatus(foreign)).toBe('ready');
  });

  it('is the only src that can be adopted: a URL keeps its own loading', () => {
    expect(() => adoptBitmapSrc('/logo.svg', bitmap())).toThrow();
    expect(imageStatus('/logo.svg')).toBe('idle');
  });

  it('is not counted as a read by imageStatus, as no other src is', () => {
    const mine = bitmapSrc(bitmap());
    const { value, srcs } = imageReadsDuring(() => [imageStatus(mine), imageStatus('a.png')]);
    expect(value).toEqual(['ready', 'idle']);
    expect(srcs).toEqual([]);
  });

  it('goes to the loader when it is not held, where a name minted here never does', async () => {
    const asked: string[] = [];
    const b = bitmap();
    __setImageLoaderForTests(async (src) => { asked.push(src); return b; });
    const mine = bitmapSrc(bitmap());
    getImageBitmap(mine);
    const foreign = 'weasel-bitmap:elsewhere.2';
    expect(getImageBitmap(foreign)).toBeUndefined();
    await flush();
    expect(asked).toEqual([foreign]);
    expect(getImageBitmap(foreign)).toBe(b);
  });

  it('is kept when it is adopted while others are being dropped to fit the budget', () => {
    const [a, b, idle] = ['a', 'b', 'idle'].map((n) => `weasel-bitmap:elsewhere.${n}`);
    for (const src of [a, b, idle]) {
      adoptBitmapSrc(src, bitmap());
      getTexture(resolveImagePattern({ src }).id);
    }
    adoptBitmapSrc('weasel-bitmap:elsewhere.before', bitmap());
    setImageCacheBudget(1);
    const next = bitmap();
    const stop = textureRegistry.subscribe(() => {
      stop();
      adoptBitmapSrc(b, next);
    });
    adoptBitmapSrc('weasel-bitmap:elsewhere.after', bitmap());
    expect([a, b, idle].map(imageStatus)).toEqual(['idle', 'ready', 'idle']);
    expect(getImageBitmap(b)).toBe(next);
  });

  it('frees the bitmap a name held when it is adopted again', () => {
    const foreign = 'weasel-bitmap:elsewhere.3';
    const first = bitmap();
    adoptBitmapSrc(foreign, first);
    adoptBitmapSrc(foreign, first);
    expect(releaseImageSource).not.toHaveBeenCalled();
    adoptBitmapSrc(foreign, bitmap());
    expect(releaseImageSource).toHaveBeenCalledWith(first);
  });
});
