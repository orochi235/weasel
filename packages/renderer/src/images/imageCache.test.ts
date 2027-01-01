import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  getImageBitmap,
  imageLoader,
  imageLoadsSettled,
  imageNaturalSize,
  imagePending,
  imageStatus,
  subscribeImageReady,
  isVectorImageSrc,
  releaseImage,
  retryImage,
  setImageLoader,
  __setImageLoaderForTests,
  setImageCacheBudget,
  _resetImageCacheForTests,
  bitmapSrc,
  adoptBitmapSrc,
} from './imageCache';
import { GLImageCache } from '../cache/GLImageCache';
import { createGLRecorder } from '../testing/glRecorder';
import { webglDevice } from '../gpu/webgl/WebGLDevice';
import { imagePatternTextureId } from '../patterns/imagePatternId';
import { registerTextureAs, textureRegistry } from '../textures/registerTexture';

const fakeBitmap = (): ImageBitmap =>
  ({ width: 2, height: 2, close() {} } as unknown as ImageBitmap);

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Stub a window whose every SVG declares `width` by `height`, and record what it draws. */
function stubWindow(width: number, height: number) {
  let decodes = 0;
  const drawn: number[][] = [];
  class FakeImage {
    src = '';
    crossOrigin: string | null = null;
    naturalWidth = width;
    naturalHeight = height;
    decode() { decodes++; return Promise.resolve(); }
  }
  class FakeOffscreenCanvas {
    constructor(public width: number, public height: number) {}
    getContext() {
      return {
        drawImage: (_img: unknown, x: number, y: number, w: number, h: number) => { drawn.push([x, y, w, h]); },
      };
    }
  }
  vi.stubGlobal('Image', FakeImage);
  vi.stubGlobal('OffscreenCanvas', FakeOffscreenCanvas);
  vi.stubGlobal('createImageBitmap', (c: FakeOffscreenCanvas) =>
    Promise.resolve({ width: c.width, height: c.height, close() {} }));
  return { drawn, decodes: () => decodes };
}

describe('imageCache', () => {
  beforeEach(() => _resetImageCacheForTests());

  it('returns undefined while loading, then the bitmap after resolve + notifies', async () => {
    const d = deferred<ImageBitmap>();
    let calls = 0;
    __setImageLoaderForTests(() => { calls++; return d.promise; });
    let notified = 0;
    subscribeImageReady(() => { notified++; });

    expect(getImageBitmap('a')).toBeUndefined();
    expect(imageStatus('a')).toBe('loading');
    expect(calls).toBe(1);

    const bmp = fakeBitmap();
    d.resolve(bmp);
    await flush();

    expect(notified).toBe(1);
    expect(imageStatus('a')).toBe('ready');
    expect(getImageBitmap('a')).toBe(bmp);
    expect(calls).toBe(1); // no reload after ready
  });

  it('de-dupes concurrent gets for the same src', () => {
    let calls = 0;
    __setImageLoaderForTests(() => { calls++; return new Promise<ImageBitmap>(() => {}); });
    getImageBitmap('x');
    getImageBitmap('x');
    getImageBitmap('x');
    expect(calls).toBe(1);
  });

  it('runs the subscribers after one that throws', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const d = deferred<ImageBitmap>();
    __setImageLoaderForTests(() => d.promise);
    const later = vi.fn();
    subscribeImageReady(() => {
      throw new Error('boom');
    });
    subscribeImageReady(later);

    getImageBitmap('a');
    d.resolve(fakeBitmap());
    await flush();

    expect(later).toHaveBeenCalledTimes(1);
    expect(imageStatus('a')).toBe('ready');
    error.mockRestore();
  });

  it('caches errors and does not retry', async () => {
    const d = deferred<ImageBitmap>();
    let calls = 0;
    __setImageLoaderForTests(() => { calls++; return d.promise; });
    let notified = 0;
    subscribeImageReady(() => { notified++; });

    getImageBitmap('bad');
    d.reject(new Error('boom'));
    await flush();

    expect(notified).toBe(1);
    expect(imageStatus('bad')).toBe('error');
    expect(getImageBitmap('bad')).toBeUndefined();
    expect(calls).toBe(1); // no retry on a cached error
  });

  it('caches the error of a loader that throws rather than rejects', async () => {
    __setImageLoaderForTests(() => { throw new Error('unsupported'); });
    expect(getImageBitmap('thrown')).toBeUndefined();
    await expect(imageLoadsSettled()).resolves.toBeDefined();
    expect(imageStatus('thrown')).toBe('error');
  });

  it('reset clears cache + subscribers', () => {
    __setImageLoaderForTests(() => new Promise<ImageBitmap>(() => {}));
    getImageBitmap('y');
    expect(imageStatus('y')).toBe('loading');
    _resetImageCacheForTests();
    expect(imageStatus('y')).toBe('idle');
  });
});

describe('isVectorImageSrc', () => {
  it('recognizes SVG data URIs and .svg URLs', () => {
    expect(isVectorImageSrc('data:image/svg+xml;base64,PHN2Zz4=')).toBe(true);
    expect(isVectorImageSrc('data:image/svg+xml,%3Csvg%3E')).toBe(true);
    expect(isVectorImageSrc('DATA:IMAGE/SVG+XML;utf8,<svg>')).toBe(true);
    expect(isVectorImageSrc('https://x.test/a/logo.svg')).toBe(true);
    expect(isVectorImageSrc('logo.SVG?v=2')).toBe(true);
    expect(isVectorImageSrc('logo.svg#frag')).toBe(true);
    expect(isVectorImageSrc('/assets/logo%2E%73vg?size=2')).toBe(true);
    expect(isVectorImageSrc('/assets/100%.svg')).toBe(true);
    expect(isVectorImageSrc('icons/a.svgz')).toBe(true);
  });

  it('reads a source as the browser that loads it does: around its spaces, and by its path alone', () => {
    expect(isVectorImageSrc('https://x.test/icon.svg ')).toBe(true);
    expect(isVectorImageSrc('\n icons/a.svg#x')).toBe(true);
    expect(isVectorImageSrc(' data:image/svg+xml,%3Csvg%3E')).toBe(true);
    expect(isVectorImageSrc(' data:image/png;base64,AAAA')).toBe(false);
    expect(isVectorImageSrc('https://images.svg?asset=photo.png')).toBe(false);
    expect(isVectorImageSrc('//images.svg')).toBe(false);
  });

  it('reads a data URI header with whitespace in it as a browser does', () => {
    for (const src of [
      'data: image/svg+xml,<svg/>', 'data:image/svg+xml ;base64,AA', 'da\nta:image/\tsvg+xml,<svg/>', ' data:\r\n image/SVG+xml ,x',
    ]) expect(isVectorImageSrc(src)).toBe(true);
    for (const src of ['data: image/png;base64,AA', 'data:\nimage/png,x.svg', 'data: ,logo.svg']) {
      expect(isVectorImageSrc(src)).toBe(false);
    }
  });

  it('rejects raster sources', () => {
    expect(isVectorImageSrc('data:image/png;base64,AAAA')).toBe(false);
    expect(isVectorImageSrc('https://x.test/photo.png')).toBe(false);
    expect(isVectorImageSrc('https://x.test/svg/photo.png')).toBe(false);
    expect(isVectorImageSrc('https://x.test/photo.png?as=.svg')).toBe(false);
    expect(isVectorImageSrc('blob:https://x.test/1234')).toBe(false);
  });
});

describe('imageCache — vector sources re-raster at their drawn size', () => {
  beforeEach(() => _resetImageCacheForTests());

  const SVG = 'data:image/svg+xml,%3Csvg%3E';
  const sized = (width: number, height: number): ImageBitmap =>
    ({ width, height, close() {} } as unknown as ImageBitmap);

  type Request = { size?: { width: number; height: number }; d: ReturnType<typeof deferred<ImageBitmap>> };

  /** Loader whose every call is recorded and resolved by hand. */
  function manualLoader(): Request[] {
    const requests: Request[] = [];
    __setImageLoaderForTests((_src, size) => {
      const d = deferred<ImageBitmap>();
      requests.push({ size, d });
      return d.promise;
    });
    return requests;
  }

  /** A renderer's image cache on a context whose `MAX_TEXTURE_SIZE` is `side`. */
  function liveRenderer(side = 4096): GLImageCache {
    const device = webglDevice(createGLRecorder().gl);
    return new GLImageCache({ ...device, limits: { ...device.limits, maxTextureSize: side } } as typeof device);
  }

  async function primeNatural(requests: Request[], w: number, h: number): Promise<ImageBitmap> {
    getImageBitmap(SVG, { width: w, height: h });
    const bmp = sized(w, h);
    requests[0].d.resolve(bmp);
    await flush();
    return bmp;
  }

  it('leaves raster sources alone whatever size they are drawn at', async () => {
    const requests = manualLoader();
    getImageBitmap('photo.png', { width: 5000, height: 5000 });
    requests[0].d.resolve(sized(10, 10));
    await flush();
    getImageBitmap('photo.png', { width: 5000, height: 5000 });
    expect(requests).toHaveLength(1);
    expect(requests[0].size).toBeUndefined();
  });

  it('first load is at natural size, then re-rasters to the next power-of-two bucket', async () => {
    const requests = manualLoader();
    const natural = await primeNatural(requests, 100, 50);
    expect(requests[0].size).toBeUndefined();

    expect(getImageBitmap(SVG, { width: 150, height: 75 })).toBe(natural);
    expect(requests).toHaveLength(2);
    expect(requests[1].size).toEqual({ width: 200, height: 100 });
  });

  it('keeps painting the previous raster until the new one resolves', async () => {
    const requests = manualLoader();
    const natural = await primeNatural(requests, 100, 50);
    let notified = 0;
    subscribeImageReady(() => { notified++; });

    expect(getImageBitmap(SVG, { width: 300, height: 150 })).toBe(natural);
    expect(imageStatus(SVG)).toBe('ready');
    expect(getImageBitmap(SVG, { width: 300, height: 150 })).toBe(natural);

    const big = sized(400, 200);
    requests[1].d.resolve(big);
    await flush();
    expect(notified).toBe(1);
    expect(getImageBitmap(SVG, { width: 300, height: 150 })).toBe(big);
  });

  it('does not re-raster inside a bucket', async () => {
    const requests = manualLoader();
    await primeNatural(requests, 100, 50);
    getImageBitmap(SVG, { width: 120, height: 60 });
    requests[1].d.resolve(sized(200, 100));
    await flush();

    for (const w of [101, 150, 199, 200]) getImageBitmap(SVG, { width: w, height: w / 2 });
    getImageBitmap(SVG);
    expect(requests).toHaveLength(2);

    getImageBitmap(SVG, { width: 201, height: 100 });
    expect(requests).toHaveLength(3);
    expect(requests[2].size).toEqual({ width: 400, height: 200 });
  });

  it('keeps one raster in flight per src and asks for the latest bucket once it lands', async () => {
    const requests = manualLoader();
    await primeNatural(requests, 100, 50);
    getImageBitmap(SVG, { width: 150, height: 75 });
    getImageBitmap(SVG, { width: 700, height: 350 });
    expect(requests).toHaveLength(2);

    requests[1].d.resolve(sized(200, 100));
    await flush();
    getImageBitmap(SVG, { width: 700, height: 350 });
    expect(requests).toHaveLength(3);
    expect(requests[2].size).toEqual({ width: 800, height: 400 });
  });

  it('caps the raster at the texture-size limit and does not retry once capped', async () => {
    const requests = manualLoader();
    await primeNatural(requests, 1000, 10);
    getImageBitmap(SVG, { width: 100_000, height: 1000 });
    expect(requests[1].size).toEqual({ width: 4096, height: 40 });
    requests[1].d.resolve(sized(4096, 40));
    await flush();
    getImageBitmap(SVG, { width: 200_000, height: 2000 });
    expect(requests).toHaveLength(2);
  });

  it('caps the raster at the pixel-count ceiling', async () => {
    const requests = manualLoader();
    await primeNatural(requests, 1000, 1000);
    getImageBitmap(SVG, { width: 100_000, height: 100_000 });
    const { width, height } = requests[1].size!;
    expect(width).toBeLessThanOrEqual(4096);
    expect(width * height).toBeLessThanOrEqual(4096 * 4096);
  });

  it('re-rasters down once the drawn size falls two buckets below the raster', async () => {
    const requests = manualLoader();
    await primeNatural(requests, 100, 50);
    getImageBitmap(SVG, { width: 800, height: 400 });
    requests[1].d.resolve(sized(800, 400));
    await flush();

    getImageBitmap(SVG, { width: 300, height: 150 }); // bucket 4 under an 8x raster: kept
    expect(requests).toHaveLength(2);
    getImageBitmap(SVG, { width: 200, height: 100 }); // bucket 2 under an 8x raster: shrink
    expect(requests).toHaveLength(3);
    expect(requests[2].size).toEqual({ width: 200, height: 100 });
  });

  it('settles on the larger raster when the source is drawn at two sizes', async () => {
    const requests = manualLoader();
    await primeNatural(requests, 100, 50);
    // A main view and a minimap, each asking for its own size every frame.
    for (let frame = 0; frame < 12; frame++) {
      getImageBitmap(SVG, { width: 20, height: 10 });
      getImageBitmap(SVG, { width: 800, height: 400 });
      const open = requests[requests.length - 1];
      open.d.resolve(sized(open.size?.width ?? 100, open.size?.height ?? 50));
      await flush();
    }
    expect(requests.length).toBeLessThanOrEqual(5);
    expect(getImageBitmap(SVG)).toMatchObject({ width: 800, height: 400 });
  });

  it('still shrinks a regrown raster down to the size that regrew it', async () => {
    const requests = manualLoader();
    await primeNatural(requests, 100, 50);
    const draw = async (width: number, height: number): Promise<void> => {
      const before = requests.length;
      getImageBitmap(SVG, { width, height });
      if (requests.length === before) return;
      requests[before].d.resolve(sized(requests[before].size!.width, requests[before].size!.height));
      await flush();
    };
    await draw(800, 400);
    await draw(100, 50);
    await draw(800, 400);
    await draw(6400, 3200);
    await draw(100, 50);
    expect(getImageBitmap(SVG)).toMatchObject({ width: 800, height: 400 });
  });

  it('shrinks again after sustained smaller draws with no other image loads', async () => {
    const requests = manualLoader();
    await primeNatural(requests, 512, 512);
    getImageBitmap(SVG, { width: 64, height: 64 });
    requests[1].d.resolve(sized(64, 64));
    await imageLoadsSettled();
    getImageBitmap(SVG, { width: 512, height: 512 });
    requests[2].d.resolve(sized(512, 512));
    await imageLoadsSettled();

    const renderer = liveRenderer();
    for (let frame = 0; frame < 240; frame++) {
      renderer.beginFrame();
      getImageBitmap(SVG, { width: 64, height: 64 });
    }
    renderer.dispose();
    expect(requests[3]?.size).toEqual({ width: 64, height: 64 });
    requests[3].d.resolve(sized(64, 64));
    await imageLoadsSettled();
    expect(getImageBitmap(SVG)).toMatchObject({ width: 64, height: 64 });
  });

  /** Shrink a 512-pixel SVG to a thumbnail, grow it back, and answer the requests made. */
  async function regrown(requests: Request[]): Promise<void> {
    await primeNatural(requests, 512, 512);
    for (const side of [64, 512]) {
      getImageBitmap(SVG, { width: side, height: side });
      requests[requests.length - 1].d.resolve(sized(side, side));
      await imageLoadsSettled();
    }
  }

  it('keeps a raster drawn large once a frame, however many thumbnails the frame draws', async () => {
    const requests = manualLoader();
    const renderer = liveRenderer();
    await regrown(requests);
    for (let frame = 0; frame < 300; frame++) {
      renderer.beginFrame();
      for (let i = 0; i < 200; i++) getImageBitmap(SVG, { width: 64, height: 64 });
      const drawn = getImageBitmap(SVG, { width: 512, height: 512 })!;
      renderer.noteDrawn(drawn);
    }
    renderer.dispose();
    expect(requests).toHaveLength(3);
  });

  it('keeps a raster drawn large when many images land between two frames', async () => {
    const requests = manualLoader();
    const renderer = liveRenderer();
    await regrown(requests);
    renderer.beginFrame();
    getImageBitmap(SVG, { width: 512, height: 512 });
    for (let i = 0; i < 10; i++) {
      getImageBitmap(`photo-${i}.png`);
      requests[requests.length - 1].d.resolve(sized(10, 10));
      await imageLoadsSettled();
    }
    renderer.beginFrame();
    getImageBitmap(SVG, { width: 64, height: 64 });
    renderer.dispose();
    expect(requests).toHaveLength(13);
  });

  it('keeps the raster a still view shows large while another view animates it small', async () => {
    const requests = manualLoader();
    const still = liveRenderer();
    const moving = liveRenderer();
    await regrown(requests);
    still.beginFrame();
    still.noteDrawn(getImageBitmap(SVG, { width: 512, height: 512 })!);
    const animate = () => {
      for (let frame = 0; frame < 200; frame++) {
        moving.beginFrame();
        moving.noteDrawn(getImageBitmap(SVG, { width: 64, height: 64 })!);
      }
    };
    animate();
    expect(requests).toHaveLength(3);
    still.dispose();
    animate();
    moving.dispose();
    expect(requests[3]?.size).toEqual({ width: 64, height: 64 });
  });

  it('never asks for more than the pixel ceiling, nor again for the size it holds', async () => {
    const requests = manualLoader();
    const renderer = liveRenderer(8192);
    await primeNatural(requests, 4000, 3000);
    getImageBitmap(SVG, { width: 8000, height: 6000 });
    const { width, height } = requests[1].size!;
    expect(width * height).toBeLessThanOrEqual(4096 * 4096);
    requests[1].d.resolve(sized(width, height));
    await imageLoadsSettled();
    getImageBitmap(SVG, { width: 16_000, height: 12_000 });
    renderer.dispose();
    expect(requests).toHaveLength(2);
  });

  it('brings a first raster past the pixel ceiling down to it, though it fits the texture side', async () => {
    const requests = manualLoader();
    const renderer = liveRenderer(8192);
    await primeNatural(requests, 5000, 5000);
    getImageBitmap(SVG, { width: 5000, height: 5000 });
    expect(requests[1]?.size).toEqual({ width: 4096, height: 4096 });
    requests[1].d.resolve(sized(4096, 4096));
    await imageLoadsSettled();
    getImageBitmap(SVG, { width: 5000, height: 5000 });
    renderer.dispose();
    expect(requests).toHaveLength(2);
  });

  it('keeps the size another view needs, up to the new limit, when a renderer that holds less opens', async () => {
    const requests = manualLoader();
    const large = liveRenderer();
    await primeNatural(requests, 4096, 4096);
    for (const side of [128, 4096]) {
      getImageBitmap(SVG, { width: side, height: side });
      requests[requests.length - 1].d.resolve(sized(side, side));
      await imageLoadsSettled();
    }
    const small = liveRenderer(2048);
    getImageBitmap(SVG, { width: 128, height: 128 });
    expect(requests[3]?.size).toEqual({ width: 2048, height: 2048 });
    requests[3].d.resolve(sized(2048, 2048));
    await imageLoadsSettled();
    // The large view's capped request still counts as asking for the floor, however long the two go on.
    for (let frame = 0; frame < 300; frame++) {
      for (const r of [large, small]) r.beginFrame();
      getImageBitmap(SVG, { width: 128, height: 128 });
      getImageBitmap(SVG, { width: 4096, height: 4096 });
    }
    for (const r of [large, small]) r.dispose();
    expect(requests).toHaveLength(4);
  });

  it('checks the current texture cap when an exact SVG raster lands', async () => {
    const requests = manualLoader();
    const large = liveRenderer();
    const original = await primeNatural(requests, 1024, 1024);
    const huge = { width: 4096, height: 4096 };
    getImageBitmap(SVG, huge);
    const small = liveRenderer(2048);
    try {
      requests[1].d.resolve(sized(4096, 4096));
      await imageLoadsSettled();
      expect(getImageBitmap(SVG, huge)).toBe(original);
      expect(requests[2].size).toEqual({ width: 2048, height: 2048 });
      requests[2].d.resolve(sized(2048, 2048));
      await imageLoadsSettled();
      expect(getImageBitmap(SVG)?.width).toBe(2048);
    } finally {
      small.dispose();
      large.dispose();
    }
  });

  it('reconsiders a rejected shrink answer when the held raster no longer uploads', async () => {
    const requests = manualLoader();
    const large = liveRenderer();
    const original = await primeNatural(requests, 4096, 4096);
    const draw = { width: 1024, height: 1024 };
    getImageBitmap(SVG, draw);
    requests[1].d.resolve(sized(512, 512));
    await imageLoadsSettled();
    expect(getImageBitmap(SVG, draw)).toBe(original);
    expect(requests).toHaveLength(2);
    const small = liveRenderer(1024);
    try {
      getImageBitmap(SVG, draw);
      expect(requests[2].size).toEqual(draw);
      requests[2].d.resolve(sized(512, 512));
      await imageLoadsSettled();
      expect(getImageBitmap(SVG)?.width).toBe(512);
    } finally {
      small.dispose();
      large.dispose();
    }
  });

  it('asks once for a size the loader answers smaller, and goes on from the size it got', async () => {
    const requests = manualLoader();
    await primeNatural(requests, 100, 50);
    getImageBitmap(SVG, { width: 800, height: 400 });
    requests[1].d.resolve(sized(200, 100));
    await flush();
    getImageBitmap(SVG, { width: 800, height: 400 });
    getImageBitmap(SVG, { width: 100, height: 50 }); // half the raster held, not an eighth: kept
    expect(requests).toHaveLength(2);

    getImageBitmap(SVG, { width: 400, height: 200 });
    expect(requests[2]?.size).toEqual({ width: 400, height: 200 });
    requests[2].d.resolve(sized(200, 100));
    await flush();
    // Two sizes both answered short do not take turns asking.
    getImageBitmap(SVG, { width: 800, height: 400 });
    getImageBitmap(SVG, { width: 400, height: 200 });
    expect(requests).toHaveLength(3);
  });

  it('asks again for a size that failed after retryImage, or once another raster lands', async () => {
    const requests = manualLoader();
    await primeNatural(requests, 100, 50);
    const failAt400 = async () => {
      const at = requests.length;
      getImageBitmap(SVG, { width: 400, height: 200 });
      expect(requests).toHaveLength(at + 1);
      requests[at].d.reject(new Error('offline'));
      await flush();
    };
    await failAt400();
    let notified = 0;
    subscribeImageReady(() => { notified++; });
    retryImage(SVG);
    expect(notified).toBe(1);
    await failAt400();
    getImageBitmap(SVG, { width: 200, height: 100 });
    requests[3].d.resolve(sized(200, 100));
    await flush();
    await failAt400();
  });

  it('goes on rasterizing through the loader a source was loaded with', async () => {
    const requests = manualLoader();
    await primeNatural(requests, 100, 50);
    __setImageLoaderForTests(() => Promise.reject(new Error('no window')));
    getImageBitmap(SVG, { width: 200, height: 100 });
    expect(requests[1]?.size).toEqual({ width: 200, height: 100 });
  });

  it('keeps the old raster when a re-raster fails, and does not retry that bucket', async () => {
    const requests = manualLoader();
    const natural = await primeNatural(requests, 100, 50);
    getImageBitmap(SVG, { width: 300, height: 150 });
    requests[1].d.reject(new Error('too big'));
    await flush();

    expect(imageStatus(SVG)).toBe('ready');
    expect(getImageBitmap(SVG, { width: 300, height: 150 })).toBe(natural);
    expect(requests).toHaveLength(2);
  });

  it('requests a larger SVG bucket after a smaller one failed', async () => {
    const requests = manualLoader();
    await primeNatural(requests, 100, 50);
    getImageBitmap(SVG, { width: 200, height: 100 });
    requests[1].d.reject(new Error('offline'));
    await imageLoadsSettled();

    getImageBitmap(SVG, { width: 400, height: 200 });
    expect(requests[2]?.size).toEqual({ width: 400, height: 200 });
    requests[2].d.resolve(sized(400, 200));
    await imageLoadsSettled();
  });

  it('gives up the bucket of a re-raster whose loader throws rather than rejects', async () => {
    __setImageLoaderForTests((_src, size) => {
      if (size) throw new Error('too big');
      return Promise.resolve(sized(100, 50));
    });
    getImageBitmap(SVG);
    await flush();
    getImageBitmap(SVG, { width: 300, height: 150 });
    await flush();

    expect(imagePending(SVG)).toBe(false);
  });

  it('frees the replaced raster’s GL texture when the new one lands', async () => {
    const { gl, calls } = createGLRecorder();
    const glCache = new GLImageCache(webglDevice(gl));
    const requests = manualLoader();
    const natural = await primeNatural(requests, 100, 50);
    glCache.upload(natural, natural);
    const deletes = () => calls.filter((c) => c.name === 'deleteTexture').length;
    const before = deletes();

    getImageBitmap(SVG, { width: 300, height: 150 });
    expect(deletes()).toBe(before);
    requests[1].d.resolve(sized(400, 200));
    await flush();
    expect(deletes()).toBe(before + 1);
    glCache.dispose();
  });
});

describe('imageCache — default vector loader', () => {
  beforeEach(() => _resetImageCacheForTests());
  afterEach(() => vi.unstubAllGlobals());

  it('does not rasterize a capped SVG again at the size it holds', async () => {
    const { drawn } = stubWindow(9000, 1001);
    getImageBitmap('wide.svg');
    await flush();
    getImageBitmap('wide.svg', { width: 9000, height: 1001 });
    await flush();
    expect(drawn).toHaveLength(1);
  });

  it.each([100, 6000])('decodes a %i-pixel SVG once and preserves its natural size', async (width) => {
    const { drawn, decodes } = stubWindow(width, 50);
    const SVG = 'data:image/svg+xml,%3Csvg%3E';
    getImageBitmap(SVG);
    await flush();
    const rasterWidth = Math.min(width, 4096);
    const rasterHeight = Math.floor(50 * rasterWidth / width);
    expect(getImageBitmap(SVG)).toMatchObject({ width: rasterWidth, height: rasterHeight });
    expect(imageNaturalSize(SVG)).toEqual({ width, height: 50 });
    getImageBitmap(SVG, { width: width / 8, height: 50 / 8 });
    await flush();
    const shrunk = { width: Math.floor(width / 8), height: Math.floor(50 / 8) };
    expect(getImageBitmap(SVG)).toMatchObject(shrunk);
    expect(decodes()).toBe(1);
    expect(drawn).toEqual([[0, 0, rasterWidth, rasterHeight], [0, 0, shrunk.width, shrunk.height]]);
  });
});

describe('imageCache — a loader that says what size its source declares', () => {
  beforeEach(() => _resetImageCacheForTests());

  it('keeps the size through a loader that hands the default one what it does not serve', async () => {
    const { drawn } = stubWindow(6000, 50);
    try {
      const fallback = imageLoader();
      setImageLoader((src, size) => fallback(src, size));
      getImageBitmap('wide.svg');
      await flush();
      expect(getImageBitmap('wide.svg')).toMatchObject({ width: 4096, height: 34 });
      expect(imageNaturalSize('wide.svg')).toEqual({ width: 6000, height: 50 });
      getImageBitmap('wide.svg', { width: 6000, height: 50 });
      await flush();
      expect(drawn).toHaveLength(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps the size of a raster source answered with a smaller bitmap', async () => {
    setImageLoader(async () => ({ bitmap: fakeBitmap(), natural: { width: 200, height: 100 } }));
    getImageBitmap('preview.png');
    await flush();
    expect(imageNaturalSize('preview.png')).toEqual({ width: 200, height: 100 });
  });
});

describe('imageCache — release and retry', () => {
  beforeEach(() => _resetImageCacheForTests());

  it('releaseImage forgets a src, frees its texture, and lets a later read load again', async () => {
    const bmp = fakeBitmap();
    let calls = 0;
    __setImageLoaderForTests(() => { calls++; return Promise.resolve(bmp); });
    getImageBitmap('a');
    await flush();
    const rec = createGLRecorder();
    const gl = new GLImageCache(webglDevice(rec.gl));
    gl.upload(bmp, bmp);
    rec.reset();

    releaseImage('a');
    expect(imageStatus('a')).toBe('idle');
    expect(rec.calls.some((c) => c.name === 'deleteTexture')).toBe(true);

    expect(getImageBitmap('a')).toBeUndefined();
    expect(calls).toBe(2);
    gl.dispose();
  });

  it('keeps budget protection for a drawn bitmap after releasing its runtime name', async () => {
    setImageCacheBudget(20);
    const shared = fakeBitmap();
    __setImageLoaderForTests(async (src) => src === 'shared' ? shared : fakeBitmap());
    getImageBitmap('shared');
    await imageLoadsSettled();
    const name = bitmapSrc(shared);
    const gl = new GLImageCache(webglDevice(createGLRecorder().gl));
    try {
      gl.beginFrame();
      gl.upload(shared, shared);
      releaseImage(name);
      getImageBitmap('pressure');
      await imageLoadsSettled();
      expect(imageStatus('shared')).toBe('ready');
    } finally {
      gl.dispose();
    }
  });

  it('releaseImage drops a load in flight, whose result is then ignored', async () => {
    const d = deferred<ImageBitmap>();
    __setImageLoaderForTests(() => d.promise);
    getImageBitmap('a');
    releaseImage('a');
    d.resolve(fakeBitmap());
    await flush();
    expect(imageStatus('a')).toBe('idle');
  });

  it('retryImage reloads a failed src and tells subscribers it is loading', async () => {
    let fail = true;
    const bmp = fakeBitmap();
    __setImageLoaderForTests(() => (fail ? Promise.reject(new Error('offline')) : Promise.resolve(bmp)));
    getImageBitmap('a');
    await flush();
    expect(imageStatus('a')).toBe('error');

    let notified = 0;
    subscribeImageReady(() => { notified++; });
    fail = false;
    retryImage('a');
    expect(imageStatus('a')).toBe('loading');
    expect(notified).toBe(1);
    await flush();
    expect(imageStatus('a')).toBe('ready');
    expect(getImageBitmap('a')).toBe(bmp);
  });

  it('retryImage leaves a src that has not failed alone', async () => {
    let calls = 0;
    __setImageLoaderForTests(() => { calls++; return Promise.resolve(fakeBitmap()); });
    retryImage('never-asked');
    expect(imageStatus('never-asked')).toBe('idle');
    getImageBitmap('a');
    await flush();
    retryImage('a');
    expect(imageStatus('a')).toBe('ready');
    expect(calls).toBe(1);
  });
});

describe('the image cache byte budget', () => {
  beforeEach(() => _resetImageCacheForTests());

  // A 2x2 bitmap decodes to 16 bytes of RGBA.
  const BUDGET_FOR_ONE = 20;

  async function load(src: string): Promise<ImageBitmap> {
    const bmp = fakeBitmap();
    __setImageLoaderForTests(async () => bmp);
    getImageBitmap(src);
    await flush();
    return bmp;
  }

  it('drops the least recently read image once a load takes the cache past it', async () => {
    setImageCacheBudget(BUDGET_FOR_ONE);
    await load('a');
    await load('b');
    expect(imageStatus('a')).toBe('idle');
    expect(imageStatus('b')).toBe('ready');
  });

  it('drops an image two sources share only when neither was just read, and then from both', async () => {
    setImageCacheBudget(BUDGET_FOR_ONE);
    const shared = fakeBitmap();
    __setImageLoaderForTests(async (src) => (src.startsWith('shared') ? shared : fakeBitmap()));
    const read = async (...srcs: string[]) => {
      for (const src of srcs) getImageBitmap(src);
      await flush();
    };
    const statuses = () => ['shared-1', 'shared-2'].map(imageStatus);
    await read('shared-1', 'shared-2');
    await read('shared-2');
    await read('first');
    expect(statuses()).toEqual(['ready', 'ready']);
    await read('second');
    expect(statuses()).toEqual(['idle', 'idle']);
  });

  it('keeps everything under the default budget', async () => {
    await load('a');
    await load('b');
    expect(imageStatus('a')).toBe('ready');
  });

  it('spares an image a live renderer drew in its latest frame', async () => {
    setImageCacheBudget(BUDGET_FOR_ONE);
    const gl = createGLRecorder().gl;
    const textures = new GLImageCache(webglDevice(gl));
    const a = await load('a');
    textures.beginFrame();
    textures.upload(a, a);
    await load('b');
    expect(imageStatus('a')).toBe('ready');

    // A frame that leaves it out is what releases it.
    textures.beginFrame();
    await load('c');
    expect(imageStatus('a')).toBe('idle');
    textures.dispose();
  });

  it('spares an image read since the last load landed, drawn through GL or not', async () => {
    setImageCacheBudget(BUDGET_FOR_ONE);
    await load('a');
    const d = deferred<ImageBitmap>();
    __setImageLoaderForTests(() => d.promise);
    getImageBitmap('b');
    getImageBitmap('a');
    d.resolve(fakeBitmap());
    await flush();
    expect(imageStatus('a')).toBe('ready');
    expect(imageStatus('b')).toBe('ready');
  });

  it('frees the texture of an image it drops', async () => {
    setImageCacheBudget(BUDGET_FOR_ONE);
    const recorder = createGLRecorder();
    const textures = new GLImageCache(webglDevice(recorder.gl));
    const a = await load('a');
    textures.beginFrame();
    textures.upload(a, a);
    textures.beginFrame();
    recorder.reset();
    await load('b');
    expect(recorder.calls.filter((c) => c.name === 'deleteTexture')).toHaveLength(1);
    textures.dispose();
  });
});

describe('the failed loads the image cache remembers', () => {
  beforeEach(() => _resetImageCacheForTests());

  const broken = (n: number) => Array.from({ length: n }, (_, i) => `broken-${i}.png`);

  it('keeps every one a scene goes on drawing, and comes back down to 256 once nothing reads them', async () => {
    const asked: string[] = [];
    // Each load fails some frames after it was asked for, a few at a time.
    const failures: (() => void)[] = [];
    __setImageLoaderForTests((src) => {
      asked.push(src);
      return new Promise((_, reject) => { failures.push(() => reject(new Error('unavailable'))); });
    });
    const renderer = new GLImageCache(webglDevice(createGLRecorder().gl));
    const srcs = broken(300);
    for (let frame = 0; frame < 40; frame++) {
      renderer.withImageReads(() => {
        for (const src of srcs) getImageBitmap(src);
        renderer.beginFrame();
      });
      for (const fail of failures.splice(0, 10)) fail();
      await flush();
    }
    expect(asked).toHaveLength(300);
    expect(srcs.every((src) => imageStatus(src) === 'error')).toBe(true);

    for (let frame = 0; frame < 3; frame++) renderer.beginFrame();
    getImageBitmap('one more.png');
    failures.shift()!();
    await flush();
    renderer.dispose();
    expect(srcs.filter((src) => imageStatus(src) === 'error')).toHaveLength(255);
    expect(imageStatus('one more.png')).toBe('error');
  });

  it('evicts by last read when older requests fail later', async () => {
    const rejectBySource = new Map<string, (error: Error) => void>();
    __setImageLoaderForTests((src) => new Promise((_, reject) => rejectBySource.set(src, reject)));
    const fail = (src: string) => rejectBySource.get(src)!(new Error('unavailable'));
    getImageBitmap('early.png');
    getImageBitmap('late.png');
    fail('late.png');
    fail('early.png');
    await flush();
    for (const src of broken(255)) {
      getImageBitmap(src);
      fail(src);
    }
    await flush();
    expect(imageStatus('early.png')).toBe('idle');
    expect(imageStatus('late.png')).toBe('error');
  });

  it('prunes unread failures even with an idle renderer', async () => {
    __setImageLoaderForTests(async () => { throw new Error('unavailable'); });
    const still = new GLImageCache(webglDevice(createGLRecorder().gl));
    try {
      const srcs = broken(300);
      for (const src of srcs) getImageBitmap(src);
      still.beginFrame();
      await imageLoadsSettled();
      expect(srcs.filter((src) => imageStatus(src) === 'error')).toHaveLength(256);
    } finally {
      still.dispose();
    }
  });

  it('keeps the failures in a still renderer’s latest frame while another renderer advances', async () => {
    __setImageLoaderForTests(async () => { throw new Error('unavailable'); });
    const still = new GLImageCache(webglDevice(createGLRecorder().gl));
    const busy = new GLImageCache(webglDevice(createGLRecorder().gl));
    try {
      const srcs = broken(300);
      still.withImageReads(() => {
        for (const src of srcs) getImageBitmap(src);
        still.beginFrame();
      });
      await imageLoadsSettled();
      for (let i = 0; i < 4; i++) busy.beginFrame();
      getImageBitmap('other.png');
      await imageLoadsSettled();
      expect(srcs.every((src) => imageStatus(src) === 'error')).toBe(true);
    } finally {
      still.dispose();
      busy.dispose();
    }
  });

  it('does not evict a bitmap adopted by a subscriber during failure eviction', async () => {
    __setImageLoaderForTests(async () => { throw new Error('unavailable'); });
    const still = new GLImageCache(webglDevice(createGLRecorder().gl));
    const first = 'weasel-bitmap:elsewhere.1', second = 'weasel-bitmap:elsewhere.2';
    const bitmap = { width: 2, height: 2, close: vi.fn() } as unknown as ImageBitmap;
    try {
      still.withImageReads(() => {
        for (const src of [first, second, ...broken(300)]) getImageBitmap(src);
        still.beginFrame();
      });
      await imageLoadsSettled();
      registerTextureAs(imagePatternTextureId(first), fakeBitmap());
      const unsubscribe = textureRegistry.subscribe(() => adoptBitmapSrc(second, bitmap));
      try {
        still.beginFrame();
        getImageBitmap('one more.png');
        await imageLoadsSettled();
        expect(getImageBitmap(second)).toBe(bitmap);
        expect(bitmap.close).not.toHaveBeenCalled();
      } finally {
        unsubscribe();
      }
    } finally {
      still.dispose();
    }
  });

  it('with no renderer live, keeps those read since the last failure', async () => {
    let asked = 0;
    __setImageLoaderForTests(async () => { asked++; throw new Error('unavailable'); });
    const srcs = broken(300);
    const readAll = () => { for (const src of srcs) getImageBitmap(src); };
    subscribeImageReady(readAll);
    readAll();
    await flush();
    await flush();
    expect(asked).toBe(300);
  });
});

describe('bitmapSrc', () => {
  beforeEach(() => _resetImageCacheForTests());

  it('names a bitmap so an image node draws it with no load', () => {
    let calls = 0;
    __setImageLoaderForTests(() => { calls++; return new Promise<ImageBitmap>(() => {}); });
    const bmp = fakeBitmap();
    const src = bitmapSrc(bmp);
    expect(getImageBitmap(src)).toBe(bmp);
    expect(imageStatus(src)).toBe('ready');
    expect(calls).toBe(0);
  });

  it('gives the same bitmap the same src and another bitmap another', () => {
    const a = fakeBitmap();
    expect(bitmapSrc(a)).toBe(bitmapSrc(a));
    expect(bitmapSrc(fakeBitmap())).not.toBe(bitmapSrc(a));
  });

  it('frees the texture and the name on releaseImage, and a later read does not try to load it', () => {
    let calls = 0;
    __setImageLoaderForTests(() => { calls++; return new Promise<ImageBitmap>(() => {}); });
    const recorder = createGLRecorder();
    const textures = new GLImageCache(webglDevice(recorder.gl));
    const bmp = fakeBitmap();
    const src = bitmapSrc(bmp);
    textures.upload(bmp, bmp);
    recorder.reset();
    releaseImage(src);
    expect(recorder.calls.filter((c) => c.name === 'deleteTexture')).toHaveLength(1);
    expect(getImageBitmap(src)).toBeUndefined();
    expect(calls).toBe(0);
    expect(bitmapSrc(bmp)).not.toBe(src);
    textures.dispose();
  });

  it('is never dropped to fit the budget', async () => {
    setImageCacheBudget(1);
    const bmp = fakeBitmap();
    const src = bitmapSrc(bmp);
    __setImageLoaderForTests(() => Promise.resolve(fakeBitmap()));
    getImageBitmap('other');
    await flush();
    expect(getImageBitmap(src)).toBe(bmp);
  });
});

describe('imageLoadsSettled', () => {
  beforeEach(() => _resetImageCacheForTests());

  it('waits for the loads in flight, a failed one included, and counts them', async () => {
    let fail!: (e: Error) => void;
    __setImageLoaderForTests((src) => (src === 'bad'
      ? new Promise<ImageBitmap>((_, reject) => { fail = reject; })
      : Promise.resolve(fakeBitmap())));
    getImageBitmap('good');
    getImageBitmap('bad');
    let count: number | undefined;
    const settled = imageLoadsSettled().then((n) => { count = n; });
    await flush();
    expect(count).toBeUndefined();
    fail(new Error('gone'));
    await settled;
    expect(count).toBe(2);
    expect(imageStatus('bad')).toBe('error');
    expect(await imageLoadsSettled()).toBe(0);
  });
});
