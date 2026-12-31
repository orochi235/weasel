/**
 * Images across the worker boundary. A worker decodes a raster itself, off the page's thread.
 * Two kinds of source only the page can serve: an SVG, which needs an `<img>` to rasterize from,
 * and a `bitmapSrc` name, whose bitmap the page made. For those the worker asks the page, which
 * answers from its own image cache with a copy it transfers.
 */
import {
  getImageBitmap, imageLoader, imagePending, imageStatus, isBitmapSrc, isVectorImageSrc, loadImageBitmap, setImageLoader, subscribeImageReady,
  type ImageLoader, type ImageRasterSize,
} from '@weasel-js/renderer';
import { imageNaturalSize } from '@weasel-js/renderer/internal';
import type { FromWorker, ToWorker } from './protocol';

type Loaded = Awaited<ReturnType<ImageLoader>>;
type Waiter = { resolve: (b: Loaded) => void; reject: (e: Error) => void };
type Ask = (src: string, size: ImageRasterSize | undefined) => Promise<Loaded>;

/** Every page this realm's hosts serve, oldest first, with the base its document resolves a relative `src`
 *  against. The image cache is the realm's, so a load asks each page in turn until one answers: a `bitmapSrc` name is
 *  only the page that minted it's. */
const pages: { ask: Ask; base: string | undefined }[] = [];
/** The loader the first host found in place, which loads what no page has to serve. */
let before: ImageLoader = loadImageBitmap;

/** Whether `src` names its own scheme, so no base changes what it names. */
const absolute = (src: string): boolean => /^[a-z][a-z\d+.-]*:/i.test(src);

/** A raster the worker fetches itself, a relative `src` resolved against each page's base in turn, oldest first,
 *  as the page's own renderer resolves it against its document. A loader the worker module set is handed `src` as
 *  written: its naming is its own. */
async function loadRaster(src: string, size: ImageRasterSize | undefined): Promise<Loaded> {
  const bases = before === loadImageBitmap && !absolute(src) ? pages.flatMap((p) => (p.base ? [p.base] : [])) : [];
  if (bases.length === 0) return before(src, size);
  let failure: unknown;
  for (const base of bases) {
    try {
      return await before(new URL(src, base).href, size);
    } catch (e) {
      failure = e;
    }
  }
  throw failure;
}

const loadFromPages: ImageLoader = async (src, size) => {
  if (!isVectorImageSrc(src) && !isBitmapSrc(src)) return loadRaster(src, size);
  let failure: unknown = new Error(`weasel render worker: no page to load ${src} from`);
  for (const { ask } of [...pages]) {
    try {
      return await ask(src, size);
    } catch (e) {
      failure = e;
    }
  }
  throw failure;
};

/** What the page behind one host serves of the worker's loads. */
export interface PageImages {
  /** Hand the page's answer to the request it answers. */
  answer(answer: Extract<ToWorker, { type: 'image' }>, closeUnclaimed?: boolean): void;
  /** The base the page's document resolves a relative `src` against, once the page says it. */
  setBase(base: string | undefined): void;
  /** Stop asking this page: what still waits on it is asked of the next. */
  dispose(): Set<number>;
}

let nextImageRequest = 0;

/** Route the worker's loads of what only the page can serve through `ask`, beside any other
 *  host's page in this realm. Each request carries an id its answer echoes: the page answers a
 *  request for a sharper raster only once that raster lands, so answers come out of order. */
export function loadFromPage(ask: (request: Extract<FromWorker, { type: 'image' }>) => void, base?: string): PageImages {
  const waiting = new Map<number, Waiter>();
  let closed = false;
  const askPage: Ask = (src, size) => new Promise<Loaded>((resolve, reject) => {
    // A load that copied the page list before this page closed still reaches it, and moves on.
    if (closed) return reject(new Error('weasel render worker: the page closed'));
    const id = ++nextImageRequest;
    waiting.set(id, { resolve, reject });
    try {
      ask(size ? { type: 'image', id, src, size } : { type: 'image', id, src });
    } catch (e) {
      // A request that never went has nothing to answer it.
      waiting.delete(id);
      reject(e);
    }
  });
  const page = { ask: askPage, base };
  pages.push(page);
  if (pages.length === 1) {
    before = imageLoader();
    setImageLoader(loadFromPages);
  }
  return {
    setBase(next) { page.base = next; },
    answer(answer, closeUnclaimed = true) {
      const waiter = waiting.get(answer.id);
      // An answer nothing waits for (it came after the page closed) still holds a bitmap: close it.
      if (!waiter) {
        if (closeUnclaimed) answer.bitmap?.close();
        return;
      }
      waiting.delete(answer.id);
      const { bitmap, natural } = answer;
      if (bitmap) waiter.resolve(natural ? { bitmap, natural } : bitmap);
      else waiter.reject(new Error(answer.error ?? `weasel render worker: the page could not load ${answer.src}`));
    },
    dispose() {
      const at = pages.indexOf(page);
      if (at < 0) return new Set();
      closed = true;
      pages.splice(at, 1);
      // A loader the worker set over this one since is its own to keep.
      if (pages.length === 0 && imageLoader() === loadFromPages) setImageLoader(before);
      const outstanding = new Set(waiting.keys());
      for (const w of waiting.values()) w.reject(new Error('weasel render worker: the page closed'));
      waiting.clear();
      return outstanding;
    },
  };
}

/**
 * Answer a worker's request for `src` from the page's image cache, once it holds a raster at
 * least `size` large or has finished trying. A larger one is answered scaled down to `size`. Returns a function that stops waiting.
 */
export function answerImage(
  request: Extract<FromWorker, { type: 'image' }>,
  reply: (answer: Extract<ToWorker, { type: 'image' }>) => void,
): () => void {
  const { id, src, size } = request;
  let stopped = false;
  const send = (copy: ImageBitmap, natural: ImageRasterSize | undefined) => {
    if (stopped) return copy.close();
    try {
      reply({ type: 'image', id, src, bitmap: copy, ...(natural && { natural }) });
    } catch (e) {
      copy.close();
      reply({ type: 'image', id, src, error: String(e) });
    }
  };
  const attempt = (): boolean => {
    const bitmap = getImageBitmap(src, size);
    const bigEnough = !size || (bitmap && bitmap.width >= size.width && bitmap.height >= size.height);
    // A raster smaller than asked for waits while the page is rasterizing this source, and no longer: the read
    // above starts one for `size` unless the page has found it cannot make one that large.
    if (bitmap && (bigEnough || !imagePending(src))) {
      // A copy, so the page's own stays whole and the worker's cache can own the one it gets.
      // Scaled to the size asked for where the page's is larger, which the page may have every reason to keep.
      const larger = size && bigEnough && (bitmap.width > size.width || bitmap.height > size.height);
      const copy = larger
        ? createImageBitmap(bitmap, { resizeWidth: size.width, resizeHeight: size.height, resizeQuality: 'high' })
        : createImageBitmap(bitmap);
      const natural = imageNaturalSize(src);
      copy.then((b) => send(b, natural), (e: unknown) => {
        if (!stopped) reply({ type: 'image', id, src, error: String(e) });
      });
      return true;
    }
    // A name the page minted and has let go of never loads again.
    const status = imageStatus(src);
    if (status === 'error' || (!bitmap && isBitmapSrc(src) && status === 'idle')) {
      reply({ type: 'image', id, src, error: `weasel: could not load ${src}` });
      return true;
    }
    return false;
  };
  let off = () => {};
  if (!attempt()) off = subscribeImageReady(() => { if (attempt()) off(); });
  return () => { stopped = true; off(); };
}
