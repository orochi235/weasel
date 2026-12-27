import type { DrawnSize } from '../cache/GLImageCache';
import type { TextureWrap } from '../cache/GLTextureCache';
import type { GpuTexture } from '../gpu/types';
import type { TextureEntry } from '../textures/registerTexture';
import type { DrawContext } from './drawContext';

/** Upload `bitmap` for a draw that shows it at `size`, or at one it cannot say. */
export function uploadBitmap(ctx: DrawContext, bitmap: ImageBitmap, size?: DrawnSize): void {
  ctx.imageCache.upload(bitmap, bitmap, size);
  ctx.retainedSources?.addBitmap(bitmap, size);
}

/** Upload `source`, registered under `id`, to the texture cache. */
export function uploadRegistered(ctx: DrawContext, id: string, source: TextureEntry['source'], wrap: TextureWrap): void {
  ctx.textureCache.uploadRegistered(id, source, wrap);
  ctx.retainedSources?.addRegistered(id, source, ctx.textureCache.shownUnder(id));
}

/**
 * Upload `entry`, the one `id` looked up, and return its texture sampled with
 * `wrap`: under `id` in the texture cache, or, for a weak entry, by its
 * source in the image cache, which lets the texture go when the source does.
 */
export function uploadTexture(
  ctx: DrawContext, id: string, entry: TextureEntry, wrap: TextureWrap = 'clamp',
): GpuTexture {
  if (!entry.weak) {
    uploadRegistered(ctx, id, entry.source, wrap);
    return ctx.textureCache.texture(id);
  }
  const key = entry.source;
  uploadBitmap(ctx, key as ImageBitmap);
  ctx.imageCache.setMagFilter(key, 'linear');
  ctx.imageCache.setMinFilter(key, false);
  ctx.imageCache.setWrap(key, wrap);
  return ctx.imageCache.texture(key);
}
