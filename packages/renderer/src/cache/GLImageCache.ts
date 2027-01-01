/**
 * Texture upload cache for ImageBitmap objects, keyed by source identity
 * (WeakMap) so GC can reclaim unreferenced bitmaps. A collected source's
 * texture is queued and deleted at the renderer's next frame; GC timing is
 * not prompt, so a source's owner that knows it will never be drawn again
 * frees it at once with {@link releaseImageSource}, and `dispose` frees them
 * all.
 *
 * A texture clamps at its edges unless a draw repeats it, as a runtime bitmap's pattern tile does.
 * Texels are stored premultiplied, whatever the source: what samples one
 * divides the alpha back out before any color math (`STRAIGHT_RGB_GLSL`).
 */

import { hasBitmapOwner } from '../images/bitmapOwners';
import type { GpuDevice, GpuFilter, GpuTexture } from '../gpu/types';
import type { ImageTexSource } from './uploadPremultiplied';
import type { TextureWrap } from './GLTextureCache';
import { createMippedTexture } from './createMippedTexture';

/**
 * MIN_FILTER strategy for uploaded textures: `'linear'` never mipmaps,
 * `'mipmap'` builds them at upload and samples them in every whole draw, and
 * `'auto'` samples them in a whole draw at half size or smaller, building them
 * the first time one asks, and in no other. Only a draw of the whole bitmap
 * samples them: a sub-rect draw would blend in the cells around its rect.
 */
export type ImageMinification = 'linear' | 'mipmap' | 'auto';

type TexSource = ImageTexSource;

/** Assumed when no live context has reported its `MAX_TEXTURE_SIZE`. Above
 *  WebGL2's guaranteed 2048, and at or below what every current GPU reports. */
const DEFAULT_MAX_TEXTURE_SIDE = 4096;

/** A draw's size in device pixels, of the whole source whatever part of it shows. */
export interface DrawnSize { readonly width: number; readonly height: number }

/** What a draw that does not say its size counts as: large enough for any raster. */
export const UNSIZED: DrawnSize = { width: Infinity, height: Infinity };

/** The size covering a draw at `a` and one at `b`: the larger of each side. */
export const largerOf = (a: DrawnSize, b: DrawnSize): DrawnSize => (
  { width: Math.max(a.width, b.width), height: Math.max(a.height, b.height) }
);

/** The last frame a source was drawn in, and the largest it was drawn there. */
interface LastDrawn { frame: number; width: number; height: number }

interface DrawnRecord {
  frame: number;
  readFrame?: object;
  readonly at: WeakMap<object, LastDrawn>;
}

/** Weak, so a renderer dropped without `dispose` takes its cache, context and
 *  textures with it. */
const live = new Set<WeakRef<GLImageCache>>();

/** Drop the refs of collected caches, so `live` is bounded by the caches alive rather than by every one made. */
function pruneLive(): void {
  for (const ref of live) if (ref.deref() === undefined) live.delete(ref);
}

function* liveCaches(): Generator<GLImageCache> {
  for (const ref of live) {
    const cache = ref.deref();
    if (cache === undefined) live.delete(ref);
    else yield cache;
  }
}

/** Free `key`'s texture in every live renderer. For an owner that has replaced
 *  a source and will never draw the old one again — a later draw of it simply
 *  re-uploads. */
export function releaseImageSource(key: object): void {
  const keepDraw = hasBitmapOwner(key);
  for (const cache of liveCaches()) cache.release(key, keepDraw);
}

/** Whether any live renderer drew `key` in the latest frame it rendered. */
export function imageSourceInLatestFrame(key: object): boolean {
  for (const cache of liveCaches()) if (cache.drewInLatestFrame(key)) return true;
  return false;
}

/** Count `to` as drawn wherever `from` was in a live renderer's latest frame, for an owner putting `to` in its
 *  place: the picture is on screen though no frame has drawn the new source yet. */
export function carryLatestDraw(from: object, to: object): void {
  for (const cache of liveCaches()) cache.carryDraw(from, to);
}

/** A frame count per renderer, as {@link markFramesBegun} last left it. */
export type FrameMarks = WeakMap<object, number>;

/** Set `marks` to the frames each live renderer has begun by now. */
export function markFramesBegun(marks: FrameMarks): void {
  for (const cache of liveCaches()) cache.markFrame(marks);
}

/** How many frames have begun since `marks` was set: the fewest any live renderer began whose latest frame drew
 *  `key` at a size `counts` takes, so one that sits still with it on screen holds the count, or the most any began
 *  when none did. `undefined` when no renderer is live. */
export function framesBegunSince(
  marks: FrameMarks, key: object | undefined, counts: (drawn: DrawnSize) => boolean,
): number | undefined {
  let most: number | undefined;
  let fewestDrawing: number | undefined;
  for (const cache of liveCaches()) {
    const begun = cache.framesSince(marks);
    most = Math.max(most ?? 0, begun);
    const drawn = key && cache.latestDraw(key);
    if (drawn && counts(drawn)) fewestDrawing = Math.min(fewestDrawing ?? begun, begun);
  }
  return fewestDrawing ?? most;
}

let readScope: { owner: GLImageCache; frame: object } | undefined;

function withReadScope<T>(scope: typeof readScope, read: () => T): T {
  const previous = readScope;
  readScope = scope;
  try {
    return read();
  } finally {
    readScope = previous;
  }
}

/** Run a headless build outside any enclosing renderer's image read scope. */
export const withoutImageReads = <T,>(build: () => T): T => withReadScope(undefined, build);

export const imageReadFrame = (): object | undefined => readScope?.frame;

export function liveImageReadFrames(): object[] {
  const frames: object[] = [];
  for (const cache of liveCaches()) {
    const frame = cache.latestReadFrame();
    if (frame !== undefined) frames.push(frame);
  }
  return frames;
}

/** The largest texture side every live renderer can hold: the smallest
 *  `MAX_TEXTURE_SIZE` among them, or a conservative default when none is live. */
export function maxImageTextureSide(): number {
  let side = Infinity;
  for (const cache of liveCaches()) side = Math.min(side, cache.maxTextureSide);
  return Number.isFinite(side) ? side : DEFAULT_MAX_TEXTURE_SIDE;
}

export class GLImageCache {
  /** This context's `MAX_TEXTURE_SIZE`. */
  readonly maxTextureSide: number;

  private map = new WeakMap<object, GpuTexture>();
  /** Every texture `map` holds, so `dispose` can reach them — a WeakMap
   *  cannot be enumerated. */
  private readonly textures = new Set<GpuTexture>();
  private finalizer: FinalizationRegistry<GpuTexture>;
  private readonly pendingDeletes: GpuTexture[] = [];
  /** Under `'auto'`, the sources whose mipmaps are built. */
  private mipped = new WeakSet<object>();
  private drawn: DrawnRecord;
  private offscreenDepth = 0;
  private readonly ref = new WeakRef(this);

  /** `minification` selects the MIN_FILTER strategy for uploaded textures.
   *  `'mipmap'` generates mipmaps and filters LINEAR_MIPMAP_LINEAR: when a
   *  large source bitmap is drawn small, bilinear-only minification
   *  undersamples and produces moiré. `'auto'` pays for that only on the
   *  textures a frame draws small, when it first does. `replacing` is the
   *  cache this one takes over from, whose latest frame it answers for. */
  constructor(
    private readonly gpu: GpuDevice,
    private readonly minification: ImageMinification = 'linear',
    replacing?: GLImageCache,
  ) {
    this.drawn = replacing?.drawn ?? { frame: 0, at: new WeakMap() };
    this.maxTextureSide = gpu.limits.maxTextureSize ?? DEFAULT_MAX_TEXTURE_SIDE;
    this.finalizer = this.watchCollections();
    pruneLive();
    live.add(this.ref);
  }

  private watchCollections(): FinalizationRegistry<GpuTexture> {
    return new FinalizationRegistry<GpuTexture>((tex) => {
      if (this.textures.delete(tex)) this.pendingDeletes.push(tex);
    });
  }

  /** Open a frame: what {@link drewInLatestFrame} answers about from here on.
   *  The renderer calls this at the top of each `render()`. */
  beginFrame(): void {
    this.drawn.frame++;
    this.drawn.readFrame = readScope?.owner === this ? readScope.frame : {};
    this.drainPendingDeletes();
  }

  latestReadFrame(): object | undefined { return this.drawn.readFrame; }

  withImageReads<T>(buildAndRender: () => T): T {
    return withReadScope({ owner: this, frame: {} }, buildAndRender);
  }

  withFrameReads<T>(draw: () => T): T {
    return withReadScope({ owner: this, frame: this.drawn.readFrame! }, draw);
  }

  /** Whether `key` was uploaded or bound since the last {@link beginFrame}. */
  drewInLatestFrame(key: object): boolean {
    return this.latestDraw(key) !== undefined;
  }

  /** The largest `key` was drawn since the last {@link beginFrame}, or `undefined` when it was not. */
  latestDraw(key: object): DrawnSize | undefined {
    const last = this.drawn.at.get(key);
    return last?.frame === this.drawn.frame ? last : undefined;
  }

  /** Count `to` as drawn in the latest frame, as large as `from` was, if `from` was. */
  carryDraw(from: object, to: object): void {
    const last = this.latestDraw(from);
    if (last) this.record(to, last);
  }

  private record(key: object, { width, height }: DrawnSize): void {
    const { at, frame } = this.drawn;
    const last = at.get(key);
    if (last === undefined) at.set(key, { frame, width, height });
    else if (last.frame !== frame) {
      last.frame = frame;
      last.width = width;
      last.height = height;
    } else {
      last.width = Math.max(last.width, width);
      last.height = Math.max(last.height, height);
    }
  }

  /** Set this renderer's entry in `marks` to the frames it has begun. */
  markFrame(marks: FrameMarks): void { marks.set(this.drawn, this.drawn.frame); }

  /** The frames begun since {@link markFrame}, or every one for a renderer made since. */
  framesSince(marks: FrameMarks): number { return this.drawn.frame - (marks.get(this.drawn) ?? 0); }

  beginOffscreen(): void { this.offscreenDepth++; }

  endOffscreen(): void { this.offscreenDepth--; }

  /** Count `key` as drawn this frame though another cache holds its texture: a registered
   *  texture's source, which is the image cache's own bitmap for an image pattern. */
  noteDrawn(key: object, size: DrawnSize = UNSIZED): void {
    if (this.offscreenDepth === 0) {
      this.reopen();
      this.record(key, size);
    }
  }

  /** Delete the textures of sources collected since the last call. */
  drainPendingDeletes(): void {
    if (this.pendingDeletes.length === 0) return;
    for (const tex of this.pendingDeletes) this.gpu.deleteTexture(tex);
    this.pendingDeletes.length = 0;
  }

  /** Delete any texture owned for `key`, keeping draw history for a still-owned bitmap. */
  release(key: object, keepDraw = false): void {
    if (!keepDraw) this.drawn.at.delete(key);
    const tex = this.map.get(key);
    if (!tex) return;
    this.gpu.deleteTexture(tex);
    this.textures.delete(tex);
    this.finalizer.unregister(key);
    this.map.delete(key);
    this.mipped.delete(key);
  }

  /** Delete every texture this cache uploaded, forget them, and, until it uploads or records a draw again, stop answering
   *  {@link releaseImageSource} and {@link maxImageTextureSide}. Idempotent. */
  dispose(): void {
    for (const tex of this.textures) this.gpu.deleteTexture(tex);
    this.drainPendingDeletes();
    this.abandon();
  }

  /** {@link dispose} without the deletes, for a cache whose context was lost:
   *  its textures died with it. */
  abandon(): void {
    this.textures.clear();
    this.map = new WeakMap();
    this.mipped = new WeakSet();
    this.pendingDeletes.length = 0;
    // A registry that is dropped drops its registrations, which would hold every live source's texture record.
    this.finalizer = this.watchCollections();
    live.delete(this.ref);
  }

  /** Answer the module-level queries again after a dispose. The draw history starts over: until then the old one
   *  stays for a cache made in place of this one. */
  private reopen(): void {
    if (live.has(this.ref)) return;
    live.add(this.ref);
    this.drawn = { frame: 0, at: new WeakMap() };
  }

  /** `key`'s texture, uploaded from `source` the first time, counted as drawn this frame at `size`. */
  upload(key: object, source: TexSource, size?: DrawnSize): GpuTexture {
    const existing = this.map.get(key);
    if (existing) {
      this.noteDrawn(key, size);
      return existing;
    }

    const mips = this.minification === 'mipmap';
    const sampling = { min: 'linear', mag: 'linear', wrapS: 'clamp', wrapT: 'clamp' } as const;
    const data = { source, premultiply: true };
    const tex = mips
      ? createMippedTexture(this.gpu, 'rgba8', sampling, data)
      : this.gpu.createTexture('rgba8', sampling, data);
    if (mips) this.mipped.add(key);

    this.map.set(key, tex);
    this.textures.add(tex);
    this.reopen();
    this.finalizer.register(key, tex, key);
    this.noteDrawn(key, size);
    return tex;
  }

  /** Whether a draw of the whole of `key` samples its mipmaps. Every one does under `'mipmap'` and none under
   *  `'linear'`; under `'auto'` one does when `minified` says the draw shows it at half size or smaller, building
   *  them first if they are missing. The answer depends on the draw alone and never on which draws of `key` came
   *  before, so a retained surface holds the pixels the same commands give drawn in place. `minified` is only
   *  called under `'auto'`. */
  samplesMipmaps(key: object, minified: () => boolean): boolean {
    if (this.minification === 'linear') return false;
    if (this.minification === 'auto') {
      if (!minified()) return false;
      this.buildMipmaps(key);
    }
    return this.mipped.has(key);
  }

  /** Build `key`'s mipmaps, which a draw then samples through
   *  {@link setMinFilter}. Its texture must be uploaded. */
  buildMipmaps(key: object): void {
    const tex = this.map.get(key);
    if (!tex || this.mipped.has(key)) return;
    this.gpu.generateMipmaps(tex);
    this.mipped.add(key);
  }

  /** Minify `key`'s texture through its mipmaps when `mips` asks and it has
   *  them, else with one bilinear tap. Per flush, like {@link setMagFilter}:
   *  one bitmap can be drawn whole and by sub-rect in a frame. */
  setMinFilter(key: object, mips: boolean): void {
    this.gpu.setSampling(this.texture(key), { min: 'linear', mipmap: mips && this.mipped.has(key) });
  }

  /** The texture uploaded for `key`, counted as drawn this frame: at the size its upload gave, if it had one. */
  texture(key: object): GpuTexture {
    const tex = this.map.get(key);
    if (!tex) throw new Error('GLImageCache: image not uploaded; call upload() first');
    if (!this.drewInLatestFrame(key)) this.noteDrawn(key);
    return tex;
  }

  /** Set `key`'s magnification filter. The same bitmap can be drawn at both
   *  filters in one frame, so a batch sets it per flush; the device skips a
   *  value the texture already holds. */
  setMagFilter(key: object, filter: GpuFilter): void {
    this.gpu.setSampling(this.texture(key), { mag: filter });
  }

  /** Clamp `key`'s texture at its edges or repeat it, per flush as
   *  {@link setMagFilter} is: one bitmap can be an image quad and a pattern
   *  tile in one frame. */
  setWrap(key: object, wrap: TextureWrap): void {
    this.gpu.setSampling(this.texture(key), { wrapS: wrap, wrapT: wrap });
  }
}
