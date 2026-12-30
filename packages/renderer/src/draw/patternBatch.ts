import type { TexturePaint } from '@weasel-js/paint';
import type { Mesh } from '@weasel-js/geom/tessellate';
import { mat3, type GlMat3, type Rect } from '@weasel-js/geom';
import type { DrawnSize } from '../cache/GLImageCache';
import { pixelSize } from '../cache/GLTextureCache';
import type { GradientUV } from '../drawBatch';
import { PAINT_MODE_IMAGE, withMatrix } from '../shaders/batchFill';
import { getTexture, noteTextureDrawnAt, type TextureEntry } from '../textures/registerTexture';
import { patternTileSpace } from '../math/patternSpace';
import { deviceScaleOf, type DrawContext } from './drawContext';
import { retryUncut } from './clip';
import { flushBatch } from './flushBatch';
import { stageImage } from './batch';
import { openRun, runTakes, slotForAtlas, takeHulls, takeMatrix } from './batchRun';
import { gradientSpaceInverse } from './gradient';
import { registeredDraws, uploadBitmap, uploadRegistered } from './uploadTexture';
import { texturedUnder } from './foldColor';

/** A pattern a run can carry: its tile coordinate, in tiles, affine in the
 *  coordinates the geometry arrives in. */
export interface PatternBatchPaint {
  kind: 'pattern';
  id: string;
  source: TextureEntry['source'];
  /** Uploaded by the source's identity, as an image quad's bitmap: see `TextureEntry.weak`. */
  weak: boolean;
  opacity: number;
  size?: DrawnSize;
  uv: GradientUV;
}

/** A color page and a pattern tile have no distance field, so nothing reads
 *  their slot's scale. */
const NO_FIELD = [0, 0] as const;

/**
 * `fill` as a run's vertices carry it, `null` when its tile has no inverse
 * or its image no picture (it draws nothing, as `bindPattern` does), and `undefined` for a texture the
 * registry does not hold, which `bindPattern` warns about.
 *
 * The pattern program recovers the tile coordinate per fragment from the
 * screen position; the coordinate is affine in that position, so a vertex can
 * carry it and the rasterizer's interpolation is exact. The texture is
 * uploaded to repeat, which tiles a coordinate past 0..1 at the sampler.
 */
export function patternBatchPaint(
  ctx: DrawContext, fill: TexturePaint,
): PatternBatchPaint | undefined | null {
  const entry = getTexture(fill.texture.id);
  if (!entry) return undefined;
  const inverse = gradientSpaceInverse(ctx, fill.units);
  const tileSpace = inverse && patternTileSpace(inverse, fill.origin ?? { x: 0, y: 0 }, fill.transform);
  if (!tileSpace) return null;
  if (!entry.weak && !registeredDraws(ctx, fill.texture.id, entry.source)) return null;
  const g = mat3.multiply(tileSpace, ctx.state.transform);
  const [tw, th] = tileExtent(fill, entry, ctx.textureCache.pixelSizeFor(fill.texture.id, entry.source));
  const size = noteTileDrawnAt(ctx, fill.texture.id, tileSpace, tw, th);
  return {
    kind: 'pattern', id: fill.texture.id, source: entry.source, weak: entry.weak === true,
    opacity: fill.opacity ?? 1, size,
    uv: {
      ux: g[0] / tw, uy: g[3] / tw, u0: g[6] / tw,
      vx: g[1] / th, vy: g[4] / th, v0: g[7] / th,
    },
  };
}

/** Tile extent in paint-space units — one tile spans this many units of
 *  whatever space `units` names. A side the paint leaves out is the size the
 *  texture stands for, else its size in `pixels`: the source's own, unless the
 *  caller draws others in their place, as a renderer does while a replacement loads. */
export function tileExtent(paint: TexturePaint, { source, size }: TextureEntry, pixels: DrawnSize = pixelSize(source)): [number, number] {
  const extent = size ?? pixels;
  const w = paint.width ?? extent.width;
  const h = paint.height ?? extent.height;
  return [w > 0 ? w : 1, h > 0 ? h : 1];
}

/**
 * Tell the texture's owner how many device pixels one tile of `tw` × `th`
 * spans, `tileSpace` taking a screen point to tile units: an image pattern's
 * picture is then rastered sharp enough for the tile, whatever size another
 * reader of the same picture draws it at.
 */
export function noteTileDrawnAt(ctx: DrawContext, id: string, tileSpace: GlMat3, tw: number, th: number): DrawnSize | undefined {
  const det = Math.abs(tileSpace[0] * tileSpace[4] - tileSpace[1] * tileSpace[3]);
  if (!(det > 0) || !Number.isFinite(det)) return;
  const { x: sx, y: sy } = deviceScaleOf(ctx);
  const size = {
    width: tw * Math.hypot(tileSpace[4] * sx, tileSpace[1] * sy) / det,
    height: th * Math.hypot(tileSpace[3] * sx, tileSpace[0] * sy) / det,
  };
  noteTextureDrawnAt(id, size);
  ctx.retainedSources?.addPatternSize(id, size);
  return size;
}

/**
 * Open or continue a run for `vertices` more of pattern-filled geometry,
 * flushing first if the run would overflow, has no slot for the tile, or holds
 * it already and the registry has since replaced its pixels: the upload
 * rewrites the one texture both would sample.
 */
function stagePattern(
  ctx: DrawContext, paint: PatternBatchPaint, vertices: number,
): { slot: number; tint: readonly [number, number, number, number] } {
  if (paint.weak) {
    const bitmap = paint.source as ImageBitmap;
    uploadBitmap(ctx, bitmap, paint.size);
    return stageImage(ctx, bitmap, 'linear', false, 'repeat', vertices);
  }
  const under = texturedUnder(ctx, false);
  const open = ctx.batchState;
  if (open !== undefined
      && (!runTakes(ctx, open, under.colorMatrix, under.alpha)
          || slotForAtlas(open, paint.id) < 0
          || (slotForAtlas(open, paint.id) <= open.textures.length
              && ctx.textureCache.replaces(paint.id, paint.source)))) {
    flushBatch(ctx);
  }
  if (ctx.drawBatch.wouldOverflow(vertices)) flushBatch(ctx);
  uploadRegistered(ctx, paint.id, paint.source, 'repeat', paint.size);
  const staged = openRun(ctx);
  let slot = slotForAtlas(staged, paint.id);
  if (slot > staged.textures.length) {
    staged.textures.push({ kind: 'atlas', id: paint.id, fieldScale: NO_FIELD });
    slot = staged.textures.length;
  }
  under.slot = takeHulls(ctx, staged, withMatrix(slot, takeMatrix(staged, under.colorMatrix, under.alpha)));
  return under;
}

/**
 * `uv` less the whole tiles it has reached at `(x, y)`. The tile repeats, so
 * they change nothing sampled, and far from the origin a float32 coordinate
 * has no bits left for the texel without taking them out in doubles.
 */
function nearTile(uv: GradientUV, x: number, y: number): GradientUV {
  return {
    ...uv,
    u0: uv.u0 - Math.floor(uv.ux * x + uv.uy * y + uv.u0),
    v0: uv.v0 - Math.floor(uv.vx * x + uv.vy * y + uv.v0),
  };
}

export function pushPatternRect(
  ctx: DrawContext,
  rect: Rect,
  paint: PatternBatchPaint,
): void {
  const { slot, tint } = stagePattern(ctx, paint, 4);
  // White vertices but for the tint; the opacity and group alpha ride
  // `a_post`, after the matrix, as an image quad's do.
  if (!ctx.drawBatch.pushGradientRect(
    rect.x, rect.y, rect.width, rect.height, ctx.state.transform,
    nearTile(paint.uv, rect.x, rect.y), paint.opacity * tint[3], slot, PAINT_MODE_IMAGE,
    tint[0], tint[1], tint[2], 1,
  )) retryUncut(ctx, rect, paint, pushPatternRect);
}

export function pushPatternMesh(ctx: DrawContext, mesh: Mesh, paint: PatternBatchPaint): void {
  const { slot, tint } = stagePattern(ctx, paint, mesh.vertices.length >> 1);
  const at = mesh.vertices.length > 0
    ? { x: mesh.vertices[0] + (mesh.origin?.x ?? 0), y: mesh.vertices[1] + (mesh.origin?.y ?? 0) }
    : { x: 0, y: 0 };
  if (!ctx.drawBatch.pushGradientMesh(
    mesh, ctx.state.transform,
    nearTile(paint.uv, at.x, at.y), paint.opacity * tint[3], slot, PAINT_MODE_IMAGE,
    tint[0], tint[1], tint[2], 1,
  )) retryUncut(ctx, mesh, paint, pushPatternMesh);
}
