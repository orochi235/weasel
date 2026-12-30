import { type ImageDrawCommand, type SpritesDrawCommand, type TileDrawCommand, SPRITE_STRIDE } from '../DrawCommand';
import type { BatchCut } from '../batchClip';
import type { DrawnSize } from '../cache/GLImageCache';
import { deviceScaleOf, type DrawContext } from './drawContext';
import { enterUncut, leaveUncut, retryUncut } from './clip';
import { flushBatch } from './flushBatch';
import { stageImage, stageTexture } from './batch';
import { uploadBitmap } from './uploadTexture';
import { closed } from './closedBitmap';

/**
 * Stage one image quad. Nothing reaches the GPU here — `flushBatch` draws the
 * run this joins.
 *
 * The upload has to happen now rather than at flush: a run is keyed on bitmap
 * identity, and `flushBatch` binds a texture it assumes already exists.
 */
/** Texels per device pixel at which a mipmap starts to beat one bilinear tap. */
const MINIFIED = 2;

function isMinified(ctx: DrawContext, cmd: ImageDrawCommand): boolean {
  const m = ctx.state.transform;
  const { x: sx, y: sy } = deviceScaleOf(ctx);
  const a = m[0] * sx, b = m[1] * sy, c = m[3] * sx, d = m[4] * sy;
  const det = a * d - b * c;
  if (det === 0 || !Number.isFinite(det)) return false;
  const src = cmd.source ?? cmd.image;
  const u = src.width / cmd.width / det, v = src.height / cmd.height / det;
  const du = d * u, bv = b * v, cu = c * u, av = a * v;
  const x = du * du + bv * bv, y = cu * cu + av * av;
  if (!Number.isFinite(x + y)) return false;
  // The largest squared stretch reaches the threshold when T²I − AᵀA ceases to be positive definite.
  const xx = MINIFIED * MINIFIED - x, yy = MINIFIED * MINIFIED - y;
  const xy = du * cu + bv * av;
  return xx <= 0 || yy <= 0 || xx * yy <= xy * xy;
}

/** The device pixels all of `cmd`'s image would cover, drawn as its shown part is. */
function drawnSize(ctx: DrawContext, { image, source, width, height }: ImageDrawCommand): DrawnSize {
  const m = ctx.state.transform;
  const { x: sx, y: sy } = deviceScaleOf(ctx);
  const src = source ?? image;
  return {
    width: Math.abs(width) * Math.hypot(m[0] * sx, m[1] * sy) * image.width / src.width,
    height: Math.abs(height) * Math.hypot(m[3] * sx, m[4] * sy) * image.height / src.height,
  };
}

/** Whether a draw samples all of `image`, so mipmaps cannot pull in texels
 *  from outside what it shows. */
const drawsWhole = (image: ImageBitmap, src: ImageDrawCommand['source']): boolean =>
  !src || (src.x <= 0 && src.y <= 0 && src.x + src.width >= image.width && src.y + src.height >= image.height);


export function drawImage(ctx: DrawContext, cmd: ImageDrawCommand): void {
  if (closed(cmd.image)) return;
  uploadBitmap(ctx, cmd.image, drawnSize(ctx, cmd));
  // Without mipmaps a whole draw samples as a sub-rect one does, so it stays in their run.
  const mips = drawsWhole(cmd.image, cmd.source)
    && ctx.imageCache.samplesMipmaps(cmd.image, () => isMinified(ctx, cmd));
  const { slot, tint } = stageImage(ctx, cmd.image, cmd.sampling ?? 'linear', mips);

  // Sampling window: the whole bitmap unless `source` narrows it, with the
  // flips applied by swapping the ends rather than moving the quad.
  const src = cmd.source;
  let u0 = 0, v0 = 0, u1 = 1, v1 = 1;
  if (src) {
    const tw = cmd.image.width, th = cmd.image.height;
    u0 = src.x / tw; u1 = (src.x + src.width) / tw;
    v0 = src.y / th; v1 = (src.y + src.height) / th;
  }
  if (cmd.flipX) { const t = u0; u0 = u1; u1 = t; }
  if (cmd.flipY) { const t = v0; v0 = v1; v1 = t; }

  if (!ctx.drawBatch.pushQuad(
    cmd.x, cmd.y, cmd.width, cmd.height, ctx.state.transform,
    u0, v0, u1, v1,
    // Group alpha rides here with the opacity, in the tint's fourth channel.
    (cmd.opacity ?? 1) * tint[3],
    slot, tint[0], tint[1], tint[2],
  )) retryUncut(ctx, cmd, undefined, drawImage);
}

/**
 * Stage a packed run of sprites. The same staging `drawImage` does, minus a
 * command object per quad — see `SpritesDrawCommand`.
 *
 * The run is opened once and reopened only when the per-flush cap forces a
 * chunk, so the state check that costs a command its own run happens twice in
 * a frame rather than twenty thousand times.
 */
export function drawSprites(ctx: DrawContext, cmd: SpritesDrawCommand): void {
  const data = cmd.sprites;
  const count = Math.floor(data.length / SPRITE_STRIDE);
  if (count === 0 || closed(cmd.image)) return;
  uploadBitmap(ctx, cmd.image);
  const sampling = cmd.sampling ?? 'linear';
  // Sprites sample cells of a sheet, which mipmaps would blend with their neighbors.
  const stage = () => stageImage(ctx, cmd.image, sampling, false);
  let { slot, tint } = stage();

  const batch = ctx.drawBatch;
  const m = ctx.state.transform;
  const tw = cmd.image.width;
  const th = cmd.image.height;

  for (let s = 0, i = 0; s < count; s++, i += SPRITE_STRIDE) {
    if (batch.wouldOverflow(4)) {
      flushBatch(ctx);
      ({ slot, tint } = stage());
    }
    const sx = data[i + 4], sy = data[i + 5], sw = data[i + 6], sh = data[i + 7];
    let cut: BatchCut | null | undefined;
    while (!batch.pushQuad(
      data[i], data[i + 1], data[i + 2], data[i + 3], m,
      sx / tw, sy / th, (sx + sw) / tw, (sy + sh) / th,
      data[i + 8] * tint[3], slot, tint[0], tint[1], tint[2],
    )) {
      cut = enterUncut(ctx);
      ({ slot, tint } = stage());
    }
    if (cut !== undefined) {
      leaveUncut(ctx, cut);
      ({ slot, tint } = stage());
    }
  }
}

/** Stage a baked tile's quad. Its texture was drawn into, so its rows run bottom-up: v is flipped. */
export function drawTile(ctx: DrawContext, cmd: TileDrawCommand): void {
  const texture = ctx.tiles?.textureOf(cmd.tile);
  if (!texture) return;
  const { slot, tint } = stageTexture(ctx, texture);
  const n = cmd.tile.size, src = cmd.source;
  const u0 = src ? src.x / n : 0, u1 = src ? (src.x + src.width) / n : 1;
  const v0 = 1 - (src ? src.y / n : 0), v1 = 1 - (src ? (src.y + src.height) / n : 1);
  if (!ctx.drawBatch.pushQuad(
    cmd.x, cmd.y, cmd.width, cmd.height, ctx.state.transform,
    u0, v0, u1, v1, (cmd.opacity ?? 1) * tint[3], slot, tint[0], tint[1], tint[2],
  )) retryUncut(ctx, cmd, undefined, drawTile);
}
