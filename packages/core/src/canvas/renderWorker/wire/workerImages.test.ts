import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  bitmapSrc, getImageBitmap, imageLoader, imageStatus, releaseImage, setImageLoader,
  type ImageLoader, type ImageRasterSize,
} from '@weasel-js/renderer';
import { imageNaturalSize } from '@weasel-js/renderer/internal';
import { __setImageLoaderForTests, _resetImageCacheForTests } from '@weasel-js/renderer/test-seams';
import { answerImage, loadFromPage } from './workerImages';
import type { FromWorker } from './protocol';

describe('answerImage', () => {
  it('answers at once for a bitmap name the page minted and has let go of', () => {
    const src = bitmapSrc({ width: 4, height: 4, close() {} } as ImageBitmap);
    releaseImage(src);
    const reply = vi.fn();
    answerImage({ type: 'image', id: 1, src }, reply);
    expect(reply).toHaveBeenCalledWith({ type: 'image', id: 1, src, error: expect.any(String) });
  });

  it('answers with the raster the page holds when the page will not raster one larger', async () => {
    const fake = (size?: ImageRasterSize) => ({ width: size?.width ?? 2000, height: size?.height ?? 200, close() {} }) as ImageBitmap;
    __setImageLoaderForTests(async (_src, size) => fake(size));
    vi.stubGlobal('createImageBitmap', async (b: ImageBitmap) => b);
    const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
    const src = 'wide.svg';
    getImageBitmap(src);
    await settle();
    // Rastered as large as the page's texture side allows.
    getImageBitmap(src, { width: 8000, height: 800 });
    await settle();
    const reply = vi.fn();
    answerImage({ type: 'image', id: 1, src, size: { width: 12000, height: 1200 } }, reply);
    await settle();
    expect(reply).toHaveBeenCalledWith({ type: 'image', id: 1, src, bitmap: expect.objectContaining({ width: 4096 }), natural: { width: 2000, height: 200 } });
  });

  it('answers a smaller size than the page holds at that size, while the page keeps its own', async () => {
    const held = { width: 1600, height: 800, close() {} } as ImageBitmap;
    __setImageLoaderForTests((_src, size) => (size ? new Promise<ImageBitmap>(() => {}) : Promise.resolve(held)));
    vi.stubGlobal('createImageBitmap', async (b: ImageBitmap, o?: ImageBitmapOptions) => (
      { width: o?.resizeWidth ?? b.width, height: o?.resizeHeight ?? b.height, close() {} }));
    const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
    const src = 'shrunk.svg';
    getImageBitmap(src);
    await settle();
    const reply = vi.fn();
    answerImage({ type: 'image', id: 1, src, size: { width: 200, height: 100 } }, reply);
    await settle();
    expect(reply.mock.calls[0]![0].bitmap).toMatchObject({ width: 200, height: 100 });
    expect(getImageBitmap(src)).toBe(held);
  });

  it('answers with the raster the page holds when the page fails to raster one larger', async () => {
    __setImageLoaderForTests(async (_src, size) => {
      if (size) throw new Error('too big');
      return { width: 200, height: 200, close() {} } as ImageBitmap;
    });
    vi.stubGlobal('createImageBitmap', async (b: ImageBitmap) => b);
    const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
    const src = 'square.svg';
    getImageBitmap(src);
    await settle();
    const reply = vi.fn();
    answerImage({ type: 'image', id: 1, src, size: { width: 800, height: 800 } }, reply);
    await settle();
    expect(reply).toHaveBeenCalledWith({ type: 'image', id: 1, src, bitmap: expect.objectContaining({ width: 200 }), natural: { width: 200, height: 200 } });
  });

  it('waits for its own source to re-raster, not for any image on the page to land', async () => {
    let finish: (b: ImageBitmap) => void = () => {};
    __setImageLoaderForTests((src, size) => {
      if (src === 'other.png') return Promise.resolve({ width: 1, height: 1, close() {} } as ImageBitmap);
      if (!size) return Promise.resolve({ width: 200, height: 200, close() {} } as ImageBitmap);
      return new Promise<ImageBitmap>((r) => { finish = r; });
    });
    vi.stubGlobal('createImageBitmap', async (b: ImageBitmap) => b);
    const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
    const src = 'sharp.svg';
    getImageBitmap(src);
    await settle();
    const reply = vi.fn();
    answerImage({ type: 'image', id: 1, src, size: { width: 800, height: 800 } }, reply);
    getImageBitmap('other.png');
    await settle();
    expect(reply).not.toHaveBeenCalled();
    finish({ width: 800, height: 800, close() {} } as ImageBitmap);
    await settle();
    expect(reply).toHaveBeenCalledWith({ type: 'image', id: 1, src, bitmap: expect.objectContaining({ width: 800 }), natural: { width: 200, height: 200 } });
  });

  it('waits past another size the page was rasterizing for the one it was asked for', async () => {
    const rasters: { size: ImageRasterSize; land: (b: ImageBitmap) => void }[] = [];
    const sized = (width: number, height: number) => ({ width, height, close() {} }) as ImageBitmap;
    __setImageLoaderForTests((_src, size) => (size
      ? new Promise<ImageBitmap>((land) => { rasters.push({ size, land }); })
      : Promise.resolve(sized(200, 200))));
    vi.stubGlobal('createImageBitmap', async (b: ImageBitmap) => b);
    const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
    const src = 'busy.svg';
    getImageBitmap(src);
    await settle();
    getImageBitmap(src, { width: 400, height: 400 });
    const reply = vi.fn();
    answerImage({ type: 'image', id: 1, src, size: { width: 800, height: 800 } }, reply);
    rasters[0]!.land(sized(400, 400));
    await settle();
    expect(reply).not.toHaveBeenCalled();
    expect(rasters[1]!.size).toEqual({ width: 800, height: 800 });
    rasters[1]!.land(sized(800, 800));
    await settle();
    expect(reply.mock.calls[0]![0].bitmap).toMatchObject({ width: 800 });
  });

  it('closes a copy that lands after the page stopped waiting, and sends nothing', async () => {
    let land: (b: ImageBitmap) => void = () => {};
    __setImageLoaderForTests(async () => ({ width: 2, height: 2, close() {} }) as ImageBitmap);
    vi.stubGlobal('createImageBitmap', () => new Promise<ImageBitmap>((r) => { land = r; }));
    const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
    getImageBitmap('late.png');
    await settle();
    const reply = vi.fn();
    const stop = answerImage({ type: 'image', id: 1, src: 'late.png' }, reply);
    stop();
    const copy = { width: 2, height: 2, close: vi.fn() };
    land(copy as unknown as ImageBitmap);
    await settle();
    expect(reply).not.toHaveBeenCalled();
    expect(copy.close).toHaveBeenCalled();
  });

  it('closes the copy and answers with an error when sending it fails', async () => {
    __setImageLoaderForTests(async () => ({ width: 2, height: 2, close() {} }) as ImageBitmap);
    const copy = { width: 2, height: 2, close: vi.fn() };
    vi.stubGlobal('createImageBitmap', async () => copy);
    const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
    getImageBitmap('detached.png');
    await settle();
    const reply = vi.fn((answer: { bitmap?: ImageBitmap }) => {
      if (answer.bitmap) throw new Error('could not transfer');
    });
    answerImage({ type: 'image', id: 1, src: 'detached.png' }, reply);
    await settle();
    expect(copy.close).toHaveBeenCalled();
    expect(reply).toHaveBeenLastCalledWith({ type: 'image', id: 1, src: 'detached.png', error: 'Error: could not transfer' });
  });

  it('loads again for the worker when the page releases the source before its first decode lands', async () => {
    const loads: ((b: ImageBitmap) => void)[] = [];
    __setImageLoaderForTests(() => new Promise<ImageBitmap>((r) => { loads.push(r); }));
    vi.stubGlobal('createImageBitmap', async (b: ImageBitmap) => b);
    const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
    const src = 'released.svg';
    const reply = vi.fn();
    answerImage({ type: 'image', id: 1, src }, reply);
    expect(loads).toHaveLength(1);
    releaseImage(src);
    // The release is heard, and the worker's wait starts the load again.
    expect(loads).toHaveLength(2);
    loads[0]!({ width: 1, height: 1, close() {} } as ImageBitmap);
    loads[1]!({ width: 6, height: 6, close() {} } as ImageBitmap);
    await settle();
    expect(reply).toHaveBeenCalledWith({ type: 'image', id: 1, src, bitmap: expect.objectContaining({ width: 6 }), natural: { width: 6, height: 6 } });
  });
});

describe('loadFromPage', () => {
  it('rejects a request whose send throws with that error, and moves on to the next page', async () => {
    const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
    const broken = loadFromPage(() => { throw new Error('port gone'); });
    const asked: Extract<FromWorker, { type: 'image' }>[] = [];
    const next = loadFromPage((r) => asked.push(r));
    getImageBitmap('thrown.svg');
    await settle();
    expect(asked).toHaveLength(1);
    next.answer({ type: 'image', id: asked[0]!.id, src: 'thrown.svg', bitmap: { width: 2, height: 2, close() {} } as ImageBitmap });
    await settle();
    expect(getImageBitmap('thrown.svg')?.width).toBe(2);
    broken.dispose();
    next.dispose();
  });

  it('hands each answer to the request it answers, whatever order the page answers in', async () => {
    const asked: Extract<FromWorker, { type: 'image' }>[] = [];
    const page = loadFromPage((request) => asked.push(request));
    const answer = page.answer;
    const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
    const raster = (side: number) => ({ width: side, height: side, close() {} }) as ImageBitmap;
    const src = 'shape.svg';
    getImageBitmap(src);
    answer({ type: 'image', id: asked[0]!.id, src, bitmap: raster(10) });
    await settle();
    // A sharper raster goes out, and the picture is dropped and asked for again before it lands.
    getImageBitmap(src, { width: 40, height: 40 });
    releaseImage(src);
    getImageBitmap(src);
    const [, sharp, again] = asked;
    // The page holds the natural raster already and answers the later request first.
    answer({ type: 'image', id: again!.id, src, bitmap: raster(10) });
    answer({ type: 'image', id: sharp!.id, src, bitmap: raster(40) });
    await settle();
    // Natural size: what a vector raster's later scales are measured against.
    expect(getImageBitmap(src)?.width).toBe(10);
    page.dispose();
  });

  it("measures an SVG against the size it declares, not the enlarged raster the page answered with", async () => {
    const asked: Extract<FromWorker, { type: 'image' }>[] = [];
    const page = loadFromPage((request) => asked.push(request));
    const settle = async () => { for (let i = 0; i < 9; i++) await Promise.resolve(); };
    const raster = (side: number) => ({ width: side, height: side, close() {} }) as ImageBitmap;
    const src = 'enlarged.svg';
    getImageBitmap(src);
    page.answer({ type: 'image', id: asked[0]!.id, src, bitmap: raster(400), natural: { width: 100, height: 100 } });
    await settle();
    expect(imageNaturalSize(src)).toEqual({ width: 100, height: 100 });
    getImageBitmap(src, { width: 100, height: 100 });
    expect(asked[1]!.size).toEqual({ width: 100, height: 100 });
    page.dispose();
  });

  it("asks the next host's page for what one page could not load, and stops asking a page once disposed", async () => {
    const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
    const firstAsked: Extract<FromWorker, { type: 'image' }>[] = [];
    const secondAsked: Extract<FromWorker, { type: 'image' }>[] = [];
    const first = loadFromPage((r) => firstAsked.push(r));
    const second = loadFromPage((r) => secondAsked.push(r));
    getImageBitmap('minted.svg');
    expect(firstAsked).toHaveLength(1);
    first.answer({ type: 'image', id: firstAsked[0]!.id, src: 'minted.svg', error: 'not mine' });
    await settle();
    expect(secondAsked).toHaveLength(1);
    second.answer({ type: 'image', id: secondAsked[0]!.id, src: 'minted.svg', bitmap: { width: 3, height: 3, close() {} } as ImageBitmap });
    await settle();
    expect(getImageBitmap('minted.svg')?.width).toBe(3);
    first.dispose();
    getImageBitmap('later.svg');
    expect(firstAsked).toHaveLength(1);
    expect(secondAsked).toHaveLength(2);
    second.dispose();
  });

  it('moves past a page disposed while a load was asking the one before it', async () => {
    const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
    const firstAsked: Extract<FromWorker, { type: 'image' }>[] = [];
    const secondAsked: Extract<FromWorker, { type: 'image' }>[] = [];
    const first = loadFromPage((r) => firstAsked.push(r));
    const second = loadFromPage((r) => secondAsked.push(r));
    const third = loadFromPage(() => {});
    getImageBitmap('gone.svg');
    second.dispose();
    first.answer({ type: 'image', id: firstAsked[0]!.id, src: 'gone.svg', error: 'not mine' });
    await settle();
    expect(secondAsked).toHaveLength(0);
    third.dispose();
    await settle();
    expect(imageStatus('gone.svg')).toBe('error');
    first.dispose();
  });

  it("loads through the worker's own loader what no page serves, and puts it back when the last page closes", async () => {
    const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
    const own = vi.fn(async () => ({ width: 5, height: 5, close() {} }) as ImageBitmap);
    setImageLoader(own);
    const page = loadFromPage(() => {});
    getImageBitmap('photo.png');
    await settle();
    expect(own).toHaveBeenCalledWith('photo.png', undefined);
    page.dispose();
    expect(imageLoader()).toBe(own);
  });

  it('closes the bitmap of an answer nothing waits for', () => {
    const page = loadFromPage(() => {});
    const bitmap = { width: 1, height: 1, close: vi.fn() } as unknown as ImageBitmap;
    page.answer({ type: 'image', id: 99, src: 'nobody.svg', bitmap });
    expect(bitmap.close).toHaveBeenCalledTimes(1);
    page.dispose();
  });

  it("fetches a relative raster against each page's base in turn, keyed by the src as written", async () => {
    const fetched: string[] = [];
    vi.stubGlobal('Image', undefined);
    vi.stubGlobal('createImageBitmap', vi.fn());
    vi.stubGlobal('fetch', vi.fn(async (url: unknown) => { fetched.push(String(url)); throw new Error('not here'); }));
    const editor = loadFromPage(() => {}, 'https://site.test/editor/');
    const other = loadFromPage(() => {});
    other.setBase('https://site.test/other/index.html');
    getImageBitmap('./art.png');
    getImageBitmap('https://cdn.test/abs.png');
    await vi.waitFor(() => expect(imageStatus('./art.png')).toBe('error'));
    await vi.waitFor(() => expect(imageStatus('https://cdn.test/abs.png')).toBe('error'));
    expect(fetched.filter((url) => url.endsWith('art.png'))).toEqual(['https://site.test/editor/art.png', 'https://site.test/other/art.png']);
    expect(fetched).toContain('https://cdn.test/abs.png');
    editor.dispose();
    other.dispose();
  });

  it('hands a loader the worker set itself the src as written', async () => {
    const own = vi.fn(async () => ({ width: 1, height: 1, close() {} }) as ImageBitmap);
    setImageLoader(own);
    const page = loadFromPage(() => {}, 'https://site.test/editor/');
    getImageBitmap('./mine.png');
    await vi.waitFor(() => expect(own).toHaveBeenCalledWith('./mine.png', undefined));
    page.dispose();
  });

  it('keeps a loader the worker set after its pages', () => {
    const page = loadFromPage(() => {});
    const own = vi.fn<ImageLoader>();
    setImageLoader(own);
    page.dispose();
    expect(imageLoader()).toBe(own);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  _resetImageCacheForTests();
});
