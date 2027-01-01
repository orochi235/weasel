import { beforeEach, describe, expect, it, vi } from 'vitest';
import { imagePatternTextureId } from '../patterns/imagePatternId';
import { registerTextureAs, textureRegistry } from '../textures/registerTexture';
import { releaseImageSource } from '../cache/GLImageCache';
import {
  __setImageLoaderForTests, _resetImageCacheForTests, adoptBitmapSrc, bitmapSrc, getImageBitmap, holdImageBitmaps,
  imageLoadsSettled, imageStatus, releaseImage, setImageCacheBudget, subscribeImageReady,
} from './imageCache';
import { bitmapNameGeneration } from './bitmapNames';

vi.mock('../cache/GLImageCache', async (original) => ({
  ...(await original<typeof import('../cache/GLImageCache')>()),
  releaseImageSource: vi.fn(),
}));

/** A bitmap that counts its `close()` calls and reads 0×0 once closed, as a real one does. */
function counted(side = 2): ImageBitmap & { closes: number } {
  const b = {
    width: side, height: side, closes: 0,
    close() { b.closes++; b.width = 0; b.height = 0; },
  };
  return b as unknown as ImageBitmap & { closes: number };
}

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((res) => { resolve = res; });
  return { promise, resolve };
}

async function load(src: string, bitmap: ImageBitmap): Promise<void> {
  __setImageLoaderForTests(async () => bitmap);
  getImageBitmap(src);
  await flush();
}

// A 2x2 bitmap decodes to 16 bytes of RGBA.
const BUDGET_FOR_ONE = 20;

describe('the image cache closes the bitmaps it drops', () => {
  beforeEach(() => _resetImageCacheForTests());

  it('closes one dropped to fit its budget, and only that one', async () => {
    setImageCacheBudget(BUDGET_FOR_ONE);
    const a = counted(), b = counted();
    await load('a', a);
    await load('b', b);
    expect(imageStatus('a')).toBe('idle');
    expect(a.closes).toBe(1);
    expect(b.closes).toBe(0);
  });

  it('closes one released, and one that lands after its load was released', async () => {
    const a = counted();
    await load('a', a);
    releaseImage('a');
    expect(a.closes).toBe(1);

    const d = deferred<ImageBitmap>();
    __setImageLoaderForTests(() => d.promise);
    getImageBitmap('late');
    releaseImage('late');
    const late = counted();
    d.resolve(late);
    await flush();
    expect(late.closes).toBe(1);
    expect(imageStatus('late')).toBe('idle');
  });

  it('closes a vector raster a sharper one replaces, and one landing for a src released meanwhile', async () => {
    const SVG = 'data:image/svg+xml,%3Csvg%3E';
    const asked: ReturnType<typeof deferred<ImageBitmap>>[] = [];
    __setImageLoaderForTests(() => {
      const d = deferred<ImageBitmap>();
      asked.push(d);
      return d.promise;
    });
    getImageBitmap(SVG);
    const natural = counted(100);
    asked[0]!.resolve(natural);
    await flush();
    getImageBitmap(SVG, { width: 400, height: 400 });
    const sharp = counted(400);
    asked[1]!.resolve(sharp);
    await flush();
    expect(getImageBitmap(SVG)).toBe(sharp);
    expect(natural.closes).toBe(1);

    getImageBitmap(SVG, { width: 1600, height: 1600 });
    releaseImage(SVG);
    expect(sharp.closes).toBe(1);
    const stale = counted(1600);
    asked[2]!.resolve(stale);
    await flush();
    expect(stale.closes).toBe(1);
  });

  it('leaves open a bitmap two loads share when the first is released before it lands', async () => {
    const first = deferred<ImageBitmap>(), second = deferred<ImageBitmap>();
    __setImageLoaderForTests((src) => (src === 'one' ? first : second).promise);
    getImageBitmap('one');
    getImageBitmap('two');
    releaseImage('one');
    const shared = counted();
    first.resolve(shared);
    await flush();
    expect(shared.closes).toBe(0);
    second.resolve(shared);
    await flush();
    expect(getImageBitmap('two')).toBe(shared);
    expect(shared.closes).toBe(0);
    releaseImage('two');
    expect(shared.closes).toBe(1);
  });

  it('closes an adopted bitmap another adoption replaces', () => {
    const first = counted(), second = counted();
    adoptBitmapSrc('weasel-bitmap:elsewhere.1', first);
    adoptBitmapSrc('weasel-bitmap:elsewhere.1', second);
    expect(first.closes).toBe(1);
    expect(second.closes).toBe(0);
  });

  it('never closes a bitmap it named but does not own', () => {
    const mine = counted();
    releaseImage(bitmapSrc(mine));
    expect(mine.closes).toBe(0);
  });

  it('retires the name of a bitmap it owns when it closes it, and not while a hold keeps it open', async () => {
    const b = counted();
    const name = bitmapSrc(b);
    await load('a', b);
    const release = holdImageBitmaps();
    releaseImage('a');
    expect(imageStatus(name)).toBe('ready');
    const before = bitmapNameGeneration();
    const listener = vi.fn(() => imageStatus(name));
    const unsubscribe = subscribeImageReady(listener);
    release();
    unsubscribe();
    expect(listener).toHaveReturnedWith('idle');
    expect(bitmapNameGeneration()).toBe(before + 1);
    expect(imageStatus(name)).toBe('idle');
    expect(getImageBitmap(name)).toBeUndefined();
    expect(bitmapNameGeneration()).toBe(before + 1);
  });

  it('retires a name its maker closed the bitmap of, or whose bitmap was collected, when it is next read', () => {
    const mine = counted();
    const name = bitmapSrc(mine);
    const before = bitmapNameGeneration();
    mine.close();
    expect([imageStatus(name), imageStatus(name)]).toEqual(['idle', 'idle']);
    expect(releaseImageSource).toHaveBeenCalledWith(mine);
    expect(bitmapNameGeneration()).toBe(before + 1);

    vi.stubGlobal('WeakRef', class { deref(): undefined { return undefined; } });
    try {
      const collected = bitmapSrc(counted());
      expect(getImageBitmap(collected)).toBeUndefined();
      expect(getImageBitmap(collected)).toBeUndefined();
      expect(bitmapNameGeneration()).toBe(before + 2);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('invalidates retained pixels on the first generation read after the maker closes a bitmap', () => {
    const mine = counted();
    bitmapSrc(mine);
    const before = bitmapNameGeneration();
    mine.close();
    expect(bitmapNameGeneration()).toBe(before + 1);
  });

  it('invalidates retained pixels and notifies once for each released image status', async () => {
    await load('ready', counted());
    __setImageLoaderForTests(async () => { throw new Error('failed'); });
    getImageBitmap('failed');
    await imageLoadsSettled();
    __setImageLoaderForTests(() => new Promise(() => {}));
    getImageBitmap('loading');
    const runtime = counted();
    for (const src of ['ready', 'failed', 'loading', bitmapSrc(runtime), 'absent']) {
      const before = bitmapNameGeneration();
      const listener = vi.fn(() => releaseImage(src));
      const unsubscribe = subscribeImageReady(listener);
      releaseImage(src);
      unsubscribe();
      const changes = src === 'absent' ? 0 : 1;
      expect(listener).toHaveBeenCalledTimes(changes);
      expect(bitmapNameGeneration()).toBe(before + changes);
    }
  });

  it('removes all aliases of an evicted bitmap before notifying texture consumers', async () => {
    setImageCacheBudget(BUDGET_FOR_ONE);
    const shared = counted();
    await load('one', shared);
    await load('two', shared);
    registerTextureAs(imagePatternTextureId('two'), shared);
    const observed = vi.fn(() => [imageStatus('one'), imageStatus('two')]);
    const unsubscribe = textureRegistry.subscribe(observed);
    try {
      await load('pressure', counted());
      expect(observed).toHaveReturnedWith(['idle', 'idle']);
      expect(shared.closes).toBe(1);
    } finally {
      unsubscribe();
    }
  });

  it('detaches all evicted aliases before settling a load that notifies image-ready listeners', async () => {
    const vector = 'shared.svg';
    const alias = 'weasel-bitmap:elsewhere.1';
    const shared = counted();
    __setImageLoaderForTests(async (_src, size) => size ? new Promise<ImageBitmap>(() => {}) : shared);
    getImageBitmap(vector);
    await flush();
    adoptBitmapSrc(alias, shared);
    const dropped = counted();
    const droppedName = bitmapSrc(dropped);
    await load('dropped', dropped);
    getImageBitmap(vector, { width: 4, height: 4 });
    releaseImage('dropped');
    expect(getImageBitmap(droppedName)).toBe(dropped);

    const fresh = counted();
    const unsubscribe = subscribeImageReady(() => {
      if (getImageBitmap(droppedName) !== undefined) return;
      unsubscribe();
      adoptBitmapSrc(alias, fresh);
    });
    try {
      setImageCacheBudget(BUDGET_FOR_ONE);
      await load('first-pressure', counted());
      await load('second-pressure', counted());
      expect(getImageBitmap(alias)).toBe(fresh);
      expect(fresh.closes).toBe(0);
    } finally {
      unsubscribe();
    }
  });

  it.each([false, true])('keeps runtime names live when aliases are evicted with hold %s', async (held) => {
    setImageCacheBudget(BUDGET_FOR_ONE);
    const shared = counted();
    const name = bitmapSrc(shared);
    const release = held ? holdImageBitmaps() : undefined;
    try {
      await load('one', shared);
      await load('two', shared);
      await load('pressure', counted());
      expect(imageStatus('one')).toBe('idle');
      expect(imageStatus('two')).toBe('idle');
      expect(getImageBitmap(name)).toBe(shared);
    } finally {
      release?.();
    }
    expect(getImageBitmap(name)).toBe(shared);
    expect(shared.closes).toBe(0);
  });

  it('remembers an explicit release while another alias holds a named bitmap', async () => {
    setImageCacheBudget(BUDGET_FOR_ONE);
    const shared = counted();
    const name = bitmapSrc(shared);
    await load('one', shared);
    await load('two', shared);
    releaseImage('one');
    expect(getImageBitmap(name)).toBe(shared);
    await load('pressure', counted());
    expect(imageStatus('two')).toBe('idle');
    expect(getImageBitmap(name)).toBeUndefined();
    expect(shared.closes).toBe(1);
  });

  it('keeps what it drops open while a hold is open, and closes it when the last one goes', async () => {
    setImageCacheBudget(BUDGET_FOR_ONE);
    const a = counted(), b = counted();
    const outer = holdImageBitmaps();
    const inner = holdImageBitmaps();
    await load('a', a);
    await load('b', b);
    expect(imageStatus('a')).toBe('idle');
    expect(a.closes).toBe(0);
    inner();
    inner();
    expect(a.closes).toBe(0);
    outer();
    expect(a.closes).toBe(1);
    expect(b.closes).toBe(0);
  });

  it('frees the textures a draw during a hold uploaded again, when the hold closes the bitmap', () => {
    const b = counted();
    const release = holdImageBitmaps();
    adoptBitmapSrc('weasel-bitmap:elsewhere.4', b);
    releaseImage('weasel-bitmap:elsewhere.4');
    const freed = () => vi.mocked(releaseImageSource).mock.calls.filter(([key]) => key === b).length;
    expect(freed()).toBe(1);
    release();
    expect(b.closes).toBe(1);
    expect(freed()).toBe(2);
  });

  it('frees those textures when the hold ends though a load begun before the drop is stalled, and closes after it', async () => {
    const stalled = deferred<ImageBitmap>();
    __setImageLoaderForTests((src) => (src === 'stalled' ? stalled.promise : new Promise(() => {})));
    getImageBitmap('stalled');
    const b = counted();
    const release = holdImageBitmaps();
    adoptBitmapSrc('weasel-bitmap:elsewhere.6', b);
    releaseImage('weasel-bitmap:elsewhere.6');
    getImageBitmap('begun after the drop');
    const freed = () => vi.mocked(releaseImageSource).mock.calls.filter(([key]) => key === b).length;
    expect(freed()).toBe(1);
    release();
    expect(freed()).toBe(2);
    expect(b.closes).toBe(0);
    stalled.resolve(counted());
    await flush();
    expect(b.closes).toBe(1);
  });

  it('holds what it drops under a hold only weakly, so one nothing else references can be collected', () => {
    // A WeakRef whose target was collected: the deferred close has nothing left to reach.
    vi.stubGlobal('WeakRef', class { deref(): undefined { return undefined; } });
    try {
      const b = counted();
      const release = holdImageBitmaps();
      adoptBitmapSrc('weasel-bitmap:elsewhere.5', b);
      releaseImage('weasel-bitmap:elsewhere.5');
      release();
      expect(b.closes).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('leaves open a bitmap dropped under a hold and taken back before it ends', () => {
    const b = counted();
    const release = holdImageBitmaps();
    adoptBitmapSrc('weasel-bitmap:elsewhere.2', b);
    releaseImage('weasel-bitmap:elsewhere.2');
    adoptBitmapSrc('weasel-bitmap:elsewhere.3', b);
    release();
    expect(b.closes).toBe(0);
  });

  it('never answers a read with a bitmap the loader that read started made it close', async () => {
    // A foreign bitmap name whose loader treats it as SVG, so one source can be re-rastered, released, and adopted.
    const src = 'weasel-bitmap:elsewhere/logo.svg';
    const first = counted(100), adopted = counted(100), early = counted(100);
    let reraster = () => releaseImage(src);
    __setImageLoaderForTests((_src, size) => {
      if (!size) return Promise.resolve(first);
      reraster();
      return Promise.reject(new Error('gone'));
    });
    const load = async () => { getImageBitmap(src); await flush(); };
    await load();
    expect(getImageBitmap(src, { width: 400, height: 400 })).toBeUndefined();
    expect(first.closes).toBe(1);

    Object.assign(first, { width: 100, height: 100 });
    await load();
    reraster = () => adoptBitmapSrc(src, adopted);
    expect(getImageBitmap(src, { width: 400, height: 400 })).toBe(adopted);

    releaseImage(src);
    __setImageLoaderForTests(() => { adoptBitmapSrc(src, early); return new Promise(() => {}); });
    expect(getImageBitmap(src)).toBe(early);
  });

  it('closes what it holds on a reset, held or not, and settles the waits on its loads', async () => {
    const b = counted(), dropped = counted();
    await load('a', b);
    const release = holdImageBitmaps();
    adoptBitmapSrc('weasel-bitmap:elsewhere.7', dropped);
    releaseImage('weasel-bitmap:elsewhere.7');
    __setImageLoaderForTests(() => new Promise(() => {}));
    getImageBitmap('stalled');
    const settled = imageLoadsSettled();
    _resetImageCacheForTests();
    expect([b.closes, dropped.closes]).toEqual([1, 1]);
    expect(await settled).toBe(1);
    release();
    const next = counted();
    await load('a', next);
    releaseImage('a');
    expect(next.closes).toBe(1);
  });
});
