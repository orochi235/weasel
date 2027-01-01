import { mat3, type Rect } from '@weasel-js/geom';
import type { CommandPaint } from '@weasel-js/paint';
import {
  clampedPieces,
  type ImageDrawCommand,
  SPRITE_STRIDE,
  type SpritesDrawCommand,
  getTexture,
  tileExtent,
} from '@weasel-js/renderer';
import { clampedRasterPlan, normalizeSampledQuad, type ClampedRasterPlan } from '@weasel-js/renderer/internal';
import { createPart } from '@weasel-js/registry';
import { foldPixels, foldsBeforeSampling } from './color';
import { type DrawState, type PageCtx, pageFlip, skip } from './drawCommands';
import { affinePlaces, ContentStream } from './content';
import { num } from './num';
import { name, type PdfDict, PdfReal, type PdfRef } from './objects';
import { paintToFrame } from './shading';
import type { RasterPixels } from './writePdf';

type TextureEntry = NonNullable<ReturnType<typeof getTexture>>;

/** A texture paint as a draw command carries it, its units already resolved. */
export type TextureFill = Extract<CommandPaint, { kind: 'texture' }>;

/** Rasters are made at this many pixels to a point. */
export const RASTER_SCALE = 2;

/** What is reported where the renderer would blend an image's texels before the color matrix and PDF blends them after. */
export const MATRIX_BEFORE_SAMPLING = 'image color matrix applied before its pixels are blended';

type Source = ImageBitmap | HTMLImageElement;
type Sampling = 'linear' | 'nearest' | undefined;

let nextId = 0;
const idOf = createPart((_image: Source): number => ++nextId);
/** An object embedded once, and for a bitmap, its size in texels. */
interface Embedded { ref: PdfRef; width: number; height: number }
const embeddedIn = createPart((_objects: object) => new Map<string, Embedded>());
/** Per image and color matrix, whether its texels go through the matrix before PDF smooths them as the renderer's
 *  go through it after: see `foldsBeforeSampling`. */
const foldsIn = createPart((_objects: object) => new Map<string, boolean>());

function sizeOf(image: Source): { width: number; height: number } {
  const w = 'naturalWidth' in image ? image.naturalWidth : image.width;
  const h = 'naturalHeight' in image ? image.naturalHeight : image.height;
  return { width: w || 1, height: h || 1 };
}

function defaultReadPixels(image: Source): RasterPixels {
  const { width: w, height: h } = sizeOf(image);
  const ctx = new OffscreenCanvas(w, h).getContext('2d');
  if (!ctx) throw new Error('pdf: no 2D context to read image pixels with');
  ctx.drawImage(image, 0, 0);
  return { width: w, height: h, data: ctx.getImageData(0, 0, w, h).data };
}

/** Whether `px` is a bitmap PDF can hold: a whole number of pixels each way, at least one, and four bytes for each. */
export function fitsPixels(px: RasterPixels): boolean {
  const { width: w, height: h } = px;
  return Number.isSafeInteger(w) && Number.isSafeInteger(h) && w > 0 && h > 0 && px.data.length === w * h * 4;
}

/** A memo for this document: one entry per key, however many pages ask. */
function memo(ctx: PageCtx): Map<string, Embedded> {
  return embeddedIn(ctx.objects);
}

/** Forgets every image and pattern the memo holds past object `at`, which `PdfObjects.rollback` is taking back. */
export function forgetImagesPast(ctx: PageCtx, at: number): void {
  const cache = memo(ctx);
  for (const [key, { ref }] of cache) if (ref.id > at) cache.delete(key);
}

function imageObject(ctx: PageCtx, dict: PdfDict, data: Uint8Array): PdfRef {
  const ref = ctx.objects.alloc();
  ctx.objects.streamDeflated(ref, { Type: name('XObject'), Subtype: name('Image'), ...dict }, data);
  return ref;
}

/** `px` with one more texel along each side, the ones a repeat of it puts there. */
function wrapped(px: RasterPixels): RasterPixels {
  const { width: w, height: h, data } = px;
  const out = { width: w + 2, height: h + 2, data: new Uint8ClampedArray((w + 2) * (h + 2) * 4) };
  for (let y = 0; y < out.height; y++) {
    const row = ((y - 1 + h) % h) * w;
    for (let x = 0; x < out.width; x++) {
      const from = (row + ((x - 1 + w) % w)) * 4;
      out.data.set(data.subarray(from, from + 4), (y * out.width + x) * 4);
    }
  }
  return out;
}

function clampedPixels(raw: RasterPixels, plan: ClampedRasterPlan): RasterPixels {
  const { x, y, width, height } = plan;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row++) {
    const sourceRow = Math.max(0, Math.min(raw.height - 1, row + y)) * raw.width;
    for (let col = 0; col < width; col++) {
      const from = (sourceRow + Math.max(0, Math.min(raw.width - 1, col + x))) * 4;
      const to = (row * width + col) * 4;
      data[to] = raw.data[from]!;
      data[to + 1] = raw.data[from + 1]!;
      data[to + 2] = raw.data[from + 2]!;
      data[to + 3] = raw.data[from + 3]!;
    }
  }
  return { width, height, data };
}

/**
 * The image as an XObject, with its alpha as an SMask when any pixel is translucent. `wrap` embeds it
 * `wrapped`, and answers that size. Memoized per image, sampling, wrap, and color matrix across the whole document.
 */
function imageXObject(
  ctx: PageCtx, image: Source, state: DrawState, sampling: Sampling, wrap = false, padded?: ClampedRasterPlan,
): Embedded | null {
  const interpolate = sampling !== 'nearest';
  const crop = padded ? ` ${padded.x},${padded.y},${padded.width},${padded.height}` : '';
  const key = `${idOf(image)} ${interpolate} ${wrap} ${state.colorMatrix?.join(',') ?? ''}${crop}`;
  const cache = memo(ctx);
  const hit = cache.get(key);
  if (hit) return hit;

  let raw: RasterPixels;
  try {
    raw = (ctx.opts.readPixels ?? defaultReadPixels)(image);
  } catch {
    skip(ctx, 'image could not be read');
    return null;
  }
  if (!fitsPixels(raw)) {
    skip(ctx, 'image has the wrong number of pixels');
    return null;
  }
  const px = padded ? clampedPixels(raw, padded) : wrap ? wrapped(raw) : raw;
  const made = { ref: pixelsXObject(ctx, { ...px, data: foldPixels(px.data, state.colorMatrix) }, interpolate), width: px.width, height: px.height };
  cache.set(key, made);
  return made;
}

/** Straight top-down RGBA as an image XObject, with its alpha as an SMask when any pixel is translucent. */
function pixelsXObject(ctx: PageCtx, raw: RasterPixels, interpolate: boolean): PdfRef {
  const rgba = raw.data;
  const n = raw.width * raw.height;
  const rgb = new Uint8Array(n * 3);
  const alpha = new Uint8Array(n);
  let translucent = false;
  for (let i = 0; i < n; i++) {
    rgb[i * 3] = rgba[i * 4];
    rgb[i * 3 + 1] = rgba[i * 4 + 1];
    rgb[i * 3 + 2] = rgba[i * 4 + 2];
    alpha[i] = rgba[i * 4 + 3];
    if (alpha[i] < 255) translucent = true;
  }
  const dims = (space: string): PdfDict => ({
    Width: raw.width,
    Height: raw.height,
    ColorSpace: name(space),
    BitsPerComponent: 8,
    Interpolate: interpolate,
  });
  const mask = translucent ? imageObject(ctx, dims('DeviceGray'), alpha) : undefined;
  return imageObject(ctx, { ...dims('DeviceRGB'), SMask: mask }, rgb);
}

/** Draws rasterized pixels over `rect`, given in the page's y-down frame. */
export function writeRaster(ctx: PageCtx, raw: RasterPixels, rect: Rect): void {
  place(ctx, pixelsXObject(ctx, raw, true), raw.width, raw.height, {
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    opacity: 1,
  });
}

interface Place {
  x: number;
  y: number;
  width: number;
  height: number;
  source?: Rect;
  flipX?: boolean;
  flipY?: boolean;
  opacity: number;
}

/** Draws one placement of `ref`, whose bitmap is `iw` by `ih` pixels, upright in the page's y-down frame, a source
 *  past the bitmap clamped to its edge as the renderer clamps it. */
function place(ctx: PageCtx, ref: PdfRef, iw: number, ih: number, p: Place): void {
  const src = p.source ?? { x: 0, y: 0, width: iw, height: ih };
  if (!(p.width !== 0 && p.height !== 0)) return;
  const { source } = p;
  for (const piece of source ? clampedPieces({ ...p, source }, iw, ih) : [p]) {
    const crop = piece.source ?? src;
    if (crop.width > 0 && crop.height > 0) placeWithin(ctx, ref, iw, ih, { ...p, ...piece }, crop);
  }
}

/** {@link place} for a source `src` the bitmap holds. */
function placeWithin(ctx: PageCtx, ref: PdfRef, iw: number, ih: number, p: Place, src: Rect): void {
  const { out } = ctx;
  // Where the whole bitmap lands so that `src` fills the rect.
  const W = (iw * p.width) / src.width;
  const H = (ih * p.height) / src.height;
  const left = p.x - (src.x * p.width) / src.width;
  const top = p.y - (src.y * p.height) / src.height;
  const right = p.x + p.width + (src.x * p.width) / src.width;
  const bottom = p.y + p.height + (src.y * p.height) / src.height;
  const a = p.flipX ? -W : W;
  const e = p.flipX ? right : left;
  const d = p.flipY ? H : -H;
  const f = p.flipY ? bottom - H : top + H;

  out.op('q');
  if (p.opacity !== 1) out.op('gs', `/${ctx.resources.extGState(p.opacity, p.opacity)}`);
  if (p.source) out.op('re', p.x, p.y, p.width, p.height).op('W').op('n');
  out.op('cm', a, 0, 0, d, e, f);
  out.op('Do', `/${ctx.resources.xobject(ref)}`);
  out.op('Q');
}

/**
 * Whether PDF's own blending of `image`'s texels, each `width` by `height` points on the page, shows a color
 * the renderer does not: it blends them before the color matrix, and a PDF image holds texels already through
 * it. Not for a texel finer than a raster's pixel, whose raster would hold less than the bitmap does. An image
 * that cannot be read is left to `imageXObject`, which reports it.
 */
function blendsWrong(ctx: PageCtx, image: Source, state: DrawState, width: number, height: number): boolean {
  const m = state.colorMatrix;
  const { width: iw, height: ih } = sizeOf(image);
  if (!m || iw * ih <= 1 || Math.max(width, height) * RASTER_SCALE <= 1) return false;
  const key = `${idOf(image)} ${m.join(',')}`;
  const cache = foldsIn(ctx.objects);
  let folds = cache.get(key);
  if (folds === undefined) {
    let raw: RasterPixels | null;
    try {
      raw = (ctx.opts.readPixels ?? defaultReadPixels)(image);
    } catch {
      raw = null;
    }
    folds = !raw || !fitsPixels(raw) || foldsBeforeSampling(raw.data, m);
    cache.set(key, folds);
  }
  return !folds;
}

/** Whether an image command is one PDF would color wrong between texels: see `blendsWrong`. */
export function imageBlendsWrong(ctx: PageCtx, cmd: ImageDrawCommand | SpritesDrawCommand, state: DrawState): boolean {
  if (cmd.sampling === 'nearest') return false;
  const [a, b, c, d] = mat3.toAffine(state.transform);
  const wrong = (dw: number, dh: number, sw: number, sh: number) =>
    blendsWrong(ctx, cmd.image, state, Math.abs(dw / sw) * Math.hypot(a, b), Math.abs(dh / sh) * Math.hypot(c, d));
  if (cmd.kind === 'image') {
    const { width, height } = cmd.source ?? sizeOf(cmd.image);
    return wrong(cmd.width, cmd.height, width, height);
  }
  const s = cmd.sprites;
  for (let i = 0; i + SPRITE_STRIDE <= s.length; i += SPRITE_STRIDE) if (wrong(s[i + 2], s[i + 3], s[i + 6], s[i + 7])) return true;
  return false;
}

/** Whether a texture fill is one PDF would color wrong between texels: see `blendsWrong`. */
export function textureBlendsWrong(ctx: PageCtx, paint: TextureFill, state: DrawState): boolean {
  const entry = getTexture(paint.texture.id);
  const matrix = entry && tileMatrix(ctx, paint, entry, state);
  if (!matrix) return false;
  const { width, height } = sizeOf(entry.source);
  return blendsWrong(ctx, entry.source, state, Math.hypot(matrix[0]!, matrix[1]!) / width, Math.hypot(matrix[2]!, matrix[3]!) / height);
}

export function writeImage(ctx: PageCtx, cmd: ImageDrawCommand | SpritesDrawCommand, state: DrawState): boolean {
  const { width: iw, height: ih } = sizeOf(cmd.image);
  const write = (placement: Place): boolean => {
    const { source } = placement;
    const quad = source && normalizeSampledQuad({ ...placement, source });
    const padding = quad ? clampedRasterPlan(quad, iw, ih) : null;
    const raster = imageXObject(ctx, cmd.image, state, cmd.sampling, false, padding ?? undefined);
    if (!raster) return false;
    if (padding) placeWithin(ctx, raster.ref, raster.width, raster.height,
      { ...placement, ...padding.quad }, padding.quad.source);
    else place(ctx, raster.ref, iw, ih, placement);
    return true;
  };
  if (cmd.kind === 'image') return write({ ...cmd, opacity: (cmd.opacity ?? 1) * state.alpha });
  const s = cmd.sprites;
  for (let i = 0; i + SPRITE_STRIDE <= s.length; i += SPRITE_STRIDE) {
    const [dx, dy, dw, dh, sx, sy, sw, sh, opacity] = s.subarray(i, i + SPRITE_STRIDE);
    if (!write({
      x: dx, y: dy, width: dw, height: dh,
      source: { x: sx, y: sy, width: sw, height: sh },
      opacity: opacity * state.alpha,
    })) return false;
  }
  return true;
}

/** The affine from one tile, as the unit square, to the page's own space, or `null` where its placement has no inverse. */
function tileMatrix(ctx: PageCtx, paint: TextureFill, entry: TextureEntry, state: DrawState): number[] | null {
  const toFrame = paintToFrame(ctx, paint, state);
  if (!toFrame) return null;
  const [a, b, c, d] = paint.transform ?? [1, 0, 0, 1];
  const o = paint.origin ?? { x: 0, y: 0 };
  const placement = mat3.fromAffine([a, b, c, d, o.x, o.y]);
  if (!mat3.invert(placement)) return null;
  // A pattern's matrix maps to the page's own space, below the flip that opens the content stream.
  const m = mat3.multiply(mat3.multiply(pageFlip(ctx), mat3.multiply(Float64Array.from(state.transform), toFrame)), placement);
  const [w, h] = tileExtent(paint, entry);
  // The tile is the unit square and the matrix scales it, so a tile of any size keeps its precision.
  const [ma, mb, mc, md, me, mf] = mat3.toAffine(m);
  return [ma * w, mb * w, mc * h, md * h, me, mf];
}

/**
 * The tiling pattern a texture paint names, as a resource name for `scn`; `null` when the
 * texture is not registered or its placement has no inverse, which paints nothing.
 */
export function texturePattern(ctx: PageCtx, paint: TextureFill, state: DrawState): string | null {
  const entry = getTexture(paint.texture.id);
  if (!entry) return null;
  const matrix = tileMatrix(ctx, paint, entry, state);
  if (!matrix) return null;

  const key = `pattern ${idOf(entry.source)} ${matrix.join(',')} ${state.colorMatrix?.join(',') ?? ''}`;
  const cache = memo(ctx);
  let ref = cache.get(key)?.ref;
  if (!ref) {
    // The renderer filters across the seam between tiles, so each cell holds a texel of its neighbors on every
    // side, which the cell's box cuts off again.
    const image = imageXObject(ctx, entry.source, state, 'linear', true);
    if (!image) return null;
    ref = ctx.objects.alloc();
    const [tw, th] = [image.width - 2, image.height - 2];
    const placed = [image.width / tw, 0, 0, -image.height / th, -1 / tw, 1 + 1 / th].map((v) => num(v, 10));
    const places = affinePlaces(matrix);
    ctx.objects.streamDeflated(
      ref,
      {
        Type: name('Pattern'),
        PatternType: 1,
        PaintType: 1,
        TilingType: 1,
        BBox: [0, 0, 1, 1],
        XStep: 1,
        YStep: 1,
        Matrix: matrix.map((v, i) => new PdfReal(v, places[i]!)),
        Resources: { XObject: { Im1: image.ref } },
      },
      new ContentStream().op('cm', ...placed).op('Do', '/Im1').bytes(),
    );
    cache.set(key, { ref, width: 1, height: 1 });
  }
  return ctx.resources.pattern(ref);
}
