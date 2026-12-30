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

/** Upload `source`, registered under `id`, to the texture cache. `false` when there is nothing to draw: `source` is
 *  an image element with no picture to show, failed or still loading, and no earlier one is kept under `id`. */
export function uploadRegistered(
  ctx: DrawContext, id: string, source: TextureEntry['source'], wrap: TextureWrap, size?: DrawnSize,
): boolean {
  const uploaded = ctx.textureCache.uploadRegistered(id, source, wrap, size);
  const displayed = uploaded ? ctx.textureCache.sourceUnder(id) : undefined;
  const shown = source === displayed ? ctx.textureCache.shownUnder(id) : undefined;
  ctx.retainedSources?.addRegistered(id, source, shown, displayed, size);
  return uploaded;
}

/** Whether {@link uploadRegistered} would leave a texture to draw, asked by a run before it opens a slot for one. A
 *  retained surface drawn without it still waits for `source` to load. */
export function registeredDraws(ctx: DrawContext, id: string, source: TextureEntry['source']): boolean {
  if (ctx.textureCache.holdsOrCanUpload(id, source)) return true;
  ctx.retainedSources?.addRegistered(id, source, undefined);
  return false;
}

/**
 * Upload `entry`, the one `id` looked up, and return its texture sampled with
 * `wrap`: under `id` in the texture cache, or, for a weak entry, by its
 * source in the image cache, which lets the texture go when the source does.
 * `null` when there is nothing to draw; see {@link uploadRegistered}.
 */
export function uploadTexture(
  ctx: DrawContext, id: string, entry: TextureEntry, wrap: TextureWrap = 'clamp', size?: DrawnSize,
): GpuTexture | null {
  if (!entry.weak) {
    return uploadRegistered(ctx, id, entry.source, wrap, size) ? ctx.textureCache.texture(id) : null;
  }
  const key = entry.source;
  uploadBitmap(ctx, key as ImageBitmap, size);
  ctx.imageCache.setMagFilter(key, 'linear');
  ctx.imageCache.setMinFilter(key, false);
  ctx.imageCache.setWrap(key, wrap);
  return ctx.imageCache.texture(key);
}
