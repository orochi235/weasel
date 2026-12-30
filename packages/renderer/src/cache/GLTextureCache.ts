/**
 * Texture upload + cache, keyed by a string id (the font family name or
 * image id). The cache is context-bound; discard and create a new one on
 * context loss.
 *
 * Atlas format: RGBA UNSIGNED_BYTE, linear filtering, no mipmaps: mipmap
 * resampling corrupts the multi-channel SDF signal.
 */

import { imageLoadCount, observeImageLoads } from '../textures/imageLoadCount';
import type { GpuDevice, GpuSampling, GpuTexture } from '../gpu/types';
import type { ImageTexSource } from './uploadPremultiplied';
import { warnOnce } from '../warnOnce';
import type { DrawnSize } from './GLImageCache';
import { createMippedTexture } from './createMippedTexture';

type TexSource = ImageTexSource;

/** How a texture samples outside `0..1`. Pattern tiles need `'repeat'`;
 *  everything else clamps. Both backends repeat a texture of any size, so a
 *  tile of any size tiles correctly. */
export type TextureWrap = 'clamp' | 'repeat';

/** The part of the texture registry a sweep reads. */
export interface RegisteredTextureIds {
  getVersion(): number;
  get(id: string): { source: TexSource } | undefined;
}

function sampled(wrap: TextureWrap): GpuSampling {
  return { min: 'linear', mag: 'linear', wrapS: wrap, wrapT: wrap };
}

const CLAMPED = sampled('clamp');

export class GLTextureCache {
  private readonly map = new Map<string, GpuTexture>();
  private readonly wraps = new Map<string, TextureWrap>();
  /** The source each image-backed id was last uploaded from. */
  private readonly sources = new Map<string, { source: TexSource; size: DrawnSize }>();
  /** What an image element under each id showed when uploaded; see `shownPixels`. */
  private readonly shown = new Map<string, string>();
  /** Whether each image-backed id's texels were last written premultiplied. */
  private readonly premultiplied = new Map<string, boolean>();
  /** The ids that came from the texture registry, which a sweep may drop. */
  private readonly registered = new Set<string>();
  /** The ids made from raw bytes: glyph pages, which no image upload may write over. */
  private readonly pages = new Set<string>();
  private sweptVersion = -1;

  /** `drew` hears of each registry-backed source a draw binds, so the image cache spares it. */
  constructor(private readonly gpu: GpuDevice, private readonly drew?: (source: TexSource, size?: DrawnSize) => void) {}

  has(id: string): boolean {
    return this.map.has(id);
  }

  /** Uploads the pixels once per id and source: a different source under an
   *  id already uploaded, as a font variant registered again with `replace`,
   *  sends its pixels into the same texture. `wrap` is re-applied whenever it
   *  differs from what the id was last uploaded under: the same registered
   *  image can be a clamped shader texture in one draw and a repeating pattern
   *  tile in the next. */
  upload(id: string, source: TexSource, wrap: TextureWrap = 'clamp'): string {
    // A font atlas's channels are a distance field, not a color: kept straight, from a bitmap made straight.
    if (this.collidesWithPage(id)) return id;
    this.registered.delete(id);
    return this.ensure(id, source, wrap, false, 'straight');
  }

  private ensure(
    id: string, source: TexSource, wrap: TextureWrap, premultiply: boolean, bitmapAlpha?: 'straight',
  ): string {
    const cached = this.map.get(id);
    if (cached) {
      const was = this.premultiplied.get(id);
      if (was !== undefined && was !== premultiply) {
        warnOnce(`texture-alpha:${id}`, `weasel: texture id '${id}' names both a font atlas and a registered texture; `
          + 'each upload under it replaces the other\'s pixels');
      }
      if (this.rewrites(id, source, premultiply)) {
        this.gpu.writeTexture(cached, { source, premultiply, bitmapAlpha });
        this.remember(id, source, premultiply);
      }
      if (this.wraps.get(id) !== wrap) this.applyWrap(id, cached, wrap);
      return id;
    }

    const tex = this.gpu.createTexture('rgba8', sampled(wrap), { source, premultiply, bitmapAlpha });
    this.map.set(id, tex);
    this.wraps.set(id, wrap);
    this.remember(id, source, premultiply);
    return id;
  }

  private remember(id: string, source: TexSource, premultiply: boolean): void {
    this.sources.set(id, { source, size: pixelSize(source) });
    this.premultiplied.set(id, premultiply);
    const pixels = shownPixels(source);
    if (pixels === undefined) this.shown.delete(id);
    else this.shown.set(id, pixels);
  }

  /** Whether a registered upload of `source` under `id` leaves a texture to draw: one already made, or one made from
   *  a source with a picture to show. */
  holdsOrCanUpload(id: string, source: TexSource): boolean {
    if ('naturalWidth' in source) observeImageLoads(source);
    return this.map.has(id) || hasPicture(source);
  }

  /** `upload` for an id from the texture registry, which a sweep deletes once
   *  the registry drops it. A registered texture is an image, so its texels
   *  are premultiplied. Returns whether `id` has a texture to draw. */
  uploadRegistered(id: string, source: TexSource, wrap: TextureWrap = 'clamp', size?: DrawnSize): boolean {
    if (this.collidesWithPage(id)) return true;
    if (!this.holdsOrCanUpload(id, source)) return false;
    if (!this.registered.has(id)) {
      this.registered.add(id);
      // A draw can name an id the registry dropped after this frame's sweep; the next sweep must judge it.
      this.sweptVersion = -1;
    }
    this.ensure(id, source, wrap, true);
    const displayed = this.sourceUnder(id);
    if (displayed) this.drew?.(displayed, size);
    return true;
  }

  /** The source of the pixels uploaded under `id`. */
  sourceUnder(id: string): TexSource | undefined { return this.sources.get(id)?.source; }

  /** The requested pixel size, or the uploaded size while a replacement has no picture. */
  pixelSizeFor(id: string, source: TexSource): DrawnSize | undefined {
    return hasPicture(source) ? pixelSize(source) : this.sources.get(id)?.size;
  }

  /** What the image element under `id` showed when last uploaded; see `showsOther`. */
  shownUnder(id: string): string | undefined {
    return this.shown.get(id);
  }

  /** Whether `uploadRegistered(id, source)` would send new pixels to a
   *  texture already made for `id`. */
  replaces(id: string, source: TexSource): boolean {
    return !this.pages.has(id) && this.map.has(id) && this.rewrites(id, source, true);
  }

  private rewrites(id: string, source: TexSource, premultiply: boolean): boolean {
    // The last picture stays until another decodes.
    if (!hasPicture(source)) return false;
    if (this.sourceUnder(id) !== source || this.premultiplied.get(id) !== premultiply) return true;
    return showsOther(source, this.shown.get(id));
  }

  /**
   * Delete textures whose registry entries disappeared or now show a different source.
   * The renderer calls this at the top of `render()`, before any draw, so a
   * texture is never deleted under a draw that has it bound.
   */
  sweep(registry: RegisteredTextureIds): void {
    const version = registry.getVersion();
    if (version === this.sweptVersion) return;
    this.sweptVersion = version;
    for (const id of this.registered) {
      const current = registry.get(id)?.source;
      if (current !== undefined) {
        if (current === this.sourceUnder(id)) continue;
        if (!hasPicture(current)) {
          this.sweptVersion = -1;
          continue;
        }
      }
      const tex = this.map.get(id);
      if (tex) this.gpu.deleteTexture(tex);
      this.map.delete(id);
      this.wraps.delete(id);
      this.sources.delete(id);
      this.shown.delete(id);
      this.premultiplied.delete(id);
      this.registered.delete(id);
    }
  }

  /** An image under a glyph page's id is refused: writing it would pour RGBA texels over the page. */
  private collidesWithPage(id: string): boolean {
    if (!this.pages.has(id)) return false;
    warnPageCollision(id);
    return true;
  }

  /** Whether `id` is free for a page made from bytes; warns when an image holds it. */
  private pageIdFree(id: string): boolean {
    if (!this.map.has(id)) return true;
    if (!this.pages.has(id)) warnPageCollision(id);
    return false;
  }

  /** Records `tex`, made, as the page under `id`: claimed only once made, so a failed allocation claims nothing. */
  private keepPage(id: string, tex: GpuTexture): void {
    this.map.set(id, tex);
    this.wraps.set(id, 'clamp');
    this.pages.add(id);
  }

  /** The page under `id`; `undefined`, warned, when an image holds the id, so a glyph patch never writes an image. */
  private pageTexture(id: string): GpuTexture | undefined {
    if (this.map.has(id) && !this.pages.has(id)) {
      warnPageCollision(id);
      return undefined;
    }
    return this.texture(id);
  }

  private applyWrap(id: string, tex: GpuTexture, wrap: TextureWrap): void {
    this.gpu.setSampling(tex, { wrapS: wrap, wrapT: wrap });
    this.wraps.set(id, wrap);
  }

  /** Create a single-channel R8 texture from raw bytes (full upload).
   *  No-op if `id` already exists. Same LINEAR/CLAMP sampling as `upload`. */
  uploadR8(id: string, width: number, height: number, data: Uint8Array): void {
    if (!this.pageIdFree(id)) return;
    this.keepPage(id, this.gpu.createTexture('r8', CLAMPED, { width, height, data }));
  }

  /** Patch a rect of an existing R8 page with tightly-packed w×h bytes. An image under `id` is left alone. */
  subImageR8(id: string, x: number, y: number, w: number, h: number, data: Uint8Array): void {
    const tex = this.pageTexture(id);
    if (tex) this.gpu.writeSubTexture(tex, x, y, w, h, data);
  }

  /** Create a texture from premultiplied RGBA bytes that are a color: a page
   *  of color glyphs. Mipmapped, as a font atlas must never be, because one is
   *  drawn well below the size it was baked at. No-op if `id` already exists. */
  uploadRGBA(id: string, width: number, height: number, data: Uint8Array): void {
    if (!this.pageIdFree(id)) return;
    const sampling = { ...CLAMPED, mipmap: true, anisotropy: this.gpu.limits.maxAnisotropy ?? 1 };
    this.keepPage(id, createMippedTexture(this.gpu, 'rgba8', sampling, { width, height, data }));
  }

  /** Patch a rect of an existing RGBA page with tightly-packed w×h texels. An image under `id` is left alone. */
  subImageRGBA(id: string, x: number, y: number, w: number, h: number, data: Uint8Array): void {
    const tex = this.pageTexture(id);
    if (!tex) return;
    this.gpu.writeSubTexture(tex, x, y, w, h, data);
    this.gpu.generateMipmaps(tex);
  }

  /** The texture uploaded for `id`. */
  texture(id: string): GpuTexture {
    const tex = this.map.get(id);
    if (!tex) throw new Error(`GLTextureCache: texture "${id}" not uploaded`);
    return tex;
  }

  /**
   * Delete every uploaded texture and clear the map. The cache is
   * refillable afterward.
   */
  free(): void {
    for (const tex of this.map.values()) this.gpu.deleteTexture(tex);
    this.map.clear();
    this.wraps.clear();
    this.sources.clear();
    this.shown.clear();
    this.premultiplied.clear();
    this.registered.clear();
    this.pages.clear();
  }
}

/** What an image element shows, which changes when it loads a new src; `undefined` for any other source, whose
 *  pixels its identity fixes. */
function shownPixels(source: TexSource): string | undefined {
  if (!('naturalWidth' in source)) return undefined;
  return `${source.currentSrc}|${source.naturalWidth}x${source.naturalHeight}|${imageLoadCount(source)}`;
}

/** Whether `source` is an image element now showing something other than `shown`, once its load completes: it loads
 *  a new src in place. */
export function showsOther(source: TexSource, shown: string | undefined): boolean {
  if (!hasPicture(source)) return false;
  const pixels = shownPixels(source);
  return pixels !== undefined && pixels !== shown;
}

/** The size of `source`'s own pixels, 0 by 0 for an image element that has none. */
export function pixelSize(source: TexSource): DrawnSize {
  return 'naturalWidth' in source
    ? { width: source.naturalWidth, height: source.naturalHeight }
    : { width: source.width, height: source.height };
}

/** Whether `source` has pixels to upload. An image element has none while it loads, nor once a load failed, which
 *  leaves it complete with no size; any other source always does. */
function hasPicture(source: TexSource): boolean {
  return !('naturalWidth' in source) || (source.complete && source.naturalWidth > 0);
}

function warnPageCollision(id: string): void {
  warnOnce(`texture-page:${id}`, `weasel: texture id '${id}' names both a glyph page and an image; `
    + 'only the one made first is kept');
}
