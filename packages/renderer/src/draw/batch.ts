import type { ColorRamp } from '@weasel-js/paint';
import { IDENTITY_COLOR_MATRIX } from '../state/GroupState';
import { foldColorInto, foldsColor, texturedUnder, type Tint } from './foldColor';
import type { Mesh } from '@weasel-js/geom/tessellate';
import { parseColor } from '@weasel-js/paint';
import { PAINT_MODE_PLAIN, WHITE_SLOT, packSlot, withMatrix } from '../shaders/batchFill';
import type { DrawContext } from './drawContext';
import { retryUncut, flushForOwnDraw } from './clip';
import { flushBatch } from './flushBatch';
import {
  openRun, runTakes, slotForAtlas, slotForBitmap, slotForRamps, slotForTexture, takeHulls, takeMatrix,
} from './batchRun';
import { type BatchPaint, rampVertices } from './gradient';
import { pushPatternMesh } from './patternBatch';
import type { Rect } from '@weasel-js/geom';
import type { GpuTexture } from '../gpu/types';
import type { TextureWrap } from '../cache/GLTextureCache';

/**
 * Vertices above which a mesh keeps its own draw, by whether a run is open.
 *
 * Batching trades a draw call for copying and re-uploading the mesh every
 * frame, where a mesh already in the persistent cache costs nothing per frame
 * beyond the draw. Drawn alone with a run open, a mesh also closes that run and
 * switches program twice, so it breaks even far later there. Both values sit
 * below what `tests/perf/mesh-batch.spec.ts` measured: being wrong on the
 * open-run side costs ten times more.
 */
const MAX_BATCHED_MESH_VERTICES = 96;

const MAX_BATCHED_MESH_VERTICES_IN_RUN = 1024;

/** The caps {@link canBatchMesh} reads. Mutable only so `mesh-batch.spec.ts`
 *  can time both sides of them in one page; the barrel does not export it. */
export const meshBatching = {
  maxVertices: MAX_BATCHED_MESH_VERTICES,
  maxVerticesInRun: MAX_BATCHED_MESH_VERTICES_IN_RUN,
};

/** Whether a mesh can join a run. Stencil fills need their own two-pass dance,
 *  and a mesh past the cap is cheaper as its own draw. */
export function canBatchMesh(ctx: DrawContext, mesh: Mesh): boolean {
  if (mesh.requiresStencil) return false;
  const cap = ctx.drawBatch.length > 0 ? meshBatching.maxVerticesInRun : meshBatching.maxVertices;
  return (mesh.vertices.length >> 1) <= cap;
}

/** Whether some run could take a mesh, whichever is open now. */
export function fitsARun(mesh: Mesh): boolean {
  return !mesh.requiresStencil && (mesh.vertices.length >> 1) <= meshBatching.maxVerticesInRun;
}

/**
 * Open or continue a run for `vertices` more of solid geometry, flushing first
 * if the run would overflow, was staged at another clip depth, or has no room
 * for the matrix. Returns what the vertices carry in `a_texSlot`.
 *
 * Fill opacity folds into the vertex alpha, and so do the group's alpha and
 * color matrix (`foldColor`), which is why the matrix a solid asks its run for
 * is identity: a group's matrix cannot break a run of them.
 */
export function stageSolid(ctx: DrawContext, vertices: number): number {
  const folds = foldsColor(ctx);
  return stagePlain(
    ctx, vertices, folds ? IDENTITY_COLOR_MATRIX : ctx.state.colorMatrix, folds ? 1 : ctx.state.alpha,
  );
}

/** {@link stageSolid} for vertices the run draws under `colorMatrix` and `alpha`. */
export function stagePlain(
  ctx: DrawContext, vertices: number, colorMatrix: Float32Array, alpha: number,
): number {
  const open = ctx.batchState;
  if (open !== undefined && !runTakes(ctx, open, colorMatrix, alpha)) flushBatch(ctx);
  if (ctx.drawBatch.wouldOverflow(vertices)) flushBatch(ctx);
  const staged = openRun(ctx);
  const matrix = takeMatrix(staged, colorMatrix, alpha);
  return packSlot(takeHulls(ctx, staged, withMatrix(WHITE_SLOT, matrix)), PAINT_MODE_PLAIN);
}

/**
 * Open or continue a run for one more image quad, flushing first if the run
 * would overflow or cannot give this bitmap a slot. A run adopts a bitmap it
 * has not seen rather than breaking, which is what lets a ground rect and the
 * atlas quad over it share a draw. Returns the slot the quad's vertices carry
 * and their tint. A runtime bitmap's pattern tile stages its `vertices` here
 * too, repeating.
 */
export function stageImage(
  ctx: DrawContext, image: ImageBitmap, sampling: 'linear' | 'nearest', mips: boolean,
  wrap: TextureWrap = 'clamp', vertices = 4,
): { slot: number; tint: Tint } {
  const under = texturedUnder(ctx, false);
  const open = ctx.batchState;
  if (open !== undefined
      && (!runTakes(ctx, open, under.colorMatrix, under.alpha)
          || slotForBitmap(open, image, sampling, mips, wrap) < 0)) {
    flushBatch(ctx);
  }
  if (ctx.drawBatch.wouldOverflow(vertices)) flushBatch(ctx);
  const staged = openRun(ctx);
  let slot = slotForBitmap(staged, image, sampling, mips, wrap);
  if (slot > staged.textures.length) {
    staged.textures.push({ kind: 'bitmap', image, sampling, mips, wrap });
    slot = staged.textures.length;
  }
  under.slot = takeHulls(ctx, staged, withMatrix(slot, takeMatrix(staged, under.colorMatrix, under.alpha)));
  return under;
}

/** {@link stageImage} for a texture the renderer drew into, as a baked tile is. */
export function stageTexture(ctx: DrawContext, texture: GpuTexture): { slot: number; tint: Tint } {
  const under = texturedUnder(ctx, false);
  const open = ctx.batchState;
  if (open !== undefined && (!runTakes(ctx, open, under.colorMatrix, under.alpha) || slotForTexture(open, texture) < 0)) {
    flushBatch(ctx);
  }
  if (ctx.drawBatch.wouldOverflow(4)) flushBatch(ctx);
  const staged = openRun(ctx);
  let slot = slotForTexture(staged, texture);
  if (slot > staged.textures.length) {
    staged.textures.push({ kind: 'target', texture });
    slot = staged.textures.length;
  }
  under.slot = takeHulls(ctx, staged, withMatrix(slot, takeMatrix(staged, under.colorMatrix, under.alpha)));
  return under;
}

/**
 * Open or continue a run for a glyph off the font atlas `atlasId`, flushing
 * first if the run would overflow or has no slot left for it. Every glyph a
 * face contributes to a frame shares one texture, so a paragraph is one run,
 * and a second face costs one more slot rather than a flush per word. Returns
 * the slot the glyph's vertices carry; its color is mapped as a solid's is.
 */
export function stageGlyphs(
  ctx: DrawContext, atlasId: string, fieldScale: readonly [number, number], area: boolean,
): number {
  const folds = foldsColor(ctx);
  const colorMatrix = folds ? IDENTITY_COLOR_MATRIX : ctx.state.colorMatrix;
  const alpha = folds ? 1 : ctx.state.alpha;
  const open = ctx.batchState;
  if (open !== undefined
      && (!runTakes(ctx, open, colorMatrix, alpha) || slotForAtlas(open, atlasId) < 0)) {
    flushBatch(ctx);
  }
  if (ctx.drawBatch.wouldOverflow(4)) flushBatch(ctx);
  const staged = openRun(ctx);
  let slot = slotForAtlas(staged, atlasId);
  if (slot > staged.textures.length) {
    staged.textures.push({ kind: 'atlas', id: atlasId, fieldScale });
    slot = staged.textures.length;
  }
  if (area) staged.areaGlyphs = true;
  return takeHulls(ctx, staged, withMatrix(slot, takeMatrix(staged, colorMatrix, alpha)));
}

/**
 * Open or continue a run for geometry filled from the ramp atlas, flushing
 * first if the run would overflow, has no slot left, or if baking `ramp` would
 * move the rows already staged.
 *
 * **That last one is the trap.** A staged vertex names its ramp by where the
 * row sits, so growing the atlas — which changes every row's `v` — or recycling
 * a row repaints geometry already staged with somebody else's gradient. Both
 * are irreversible once done, so the question is asked before the bake, not
 * after.
 */
function stageRamps(
  ctx: DrawContext, ramp: ColorRamp, vertices: number,
): { slot: number; tint: Tint; rowV: number } {
  if (ctx.gradRamps.wouldReshape(ramp)) flushBatch(ctx);
  const under = texturedUnder(ctx, true);
  const open = ctx.batchState;
  if (open !== undefined
      && (!runTakes(ctx, open, under.colorMatrix, under.alpha) || slotForRamps(open) < 0)) {
    flushBatch(ctx);
  }
  if (ctx.drawBatch.wouldOverflow(vertices)) flushBatch(ctx);
  const staged = openRun(ctx);
  const slot = slotForRamps(staged);
  staged.ramps = true;
  return {
    slot: takeHulls(ctx, staged, withMatrix(slot, takeMatrix(staged, under.colorMatrix, under.alpha))),
    tint: under.tint,
    rowV: ctx.gradRamps.rowV(ctx.gradRamps.upload(ramp)),
  };
}

/** Straight-alpha rgba for a solid paint, its `opacity` taken into the alpha. */
export function solidColor(paint: { color: string; opacity?: number }): [number, number, number, number] {
  const [r, g, b, a] = parseColor(paint.color);
  return [r, g, b, a * (paint.opacity ?? 1)];
}

const STAGED: [number, number, number, number] = [0, 0, 0, 0];

/** Straight-alpha rgba for a solid paint under the live group state, read
 *  before the next call overwrites it. */
function stagedColor(
  ctx: DrawContext, paint: { color: string; opacity?: number },
): readonly [number, number, number, number] {
  const c = parseColor(paint.color);
  return foldColorInto(ctx, c[0], c[1], c[2], c[3] * (paint.opacity ?? 1), STAGED);
}

export function pushRect(
  ctx: DrawContext,
  rect: Rect,
  fill: { color: string; opacity?: number },
): void {
  const slot = stageSolid(ctx, 4);
  if (!ctx.drawBatch.pushRect(
    rect.x, rect.y, rect.width, rect.height, ctx.state.transform, stagedColor(ctx, fill), slot,
  )) retryUncut(ctx, rect, fill, pushRect);
}

function pushMesh(
  ctx: DrawContext,
  mesh: Mesh,
  paint: { color: string; opacity?: number },
): void {
  const slot = stageSolid(ctx, mesh.vertices.length >> 1);
  const [r, g, b, a] = stagedColor(ctx, paint);
  if (!ctx.drawBatch.pushMesh(mesh, ctx.state.transform, r, g, b, a, slot)) {
    retryUncut(ctx, mesh, paint, pushMesh);
  }
}

export function pushRampRect(
  ctx: DrawContext,
  rect: Rect,
  paint: Extract<BatchPaint, { kind: 'ramp' }>,
): void {
  const { slot, tint, rowV } = stageRamps(ctx, paint.ramp, 4);
  const { uv, post } = rampVertices(paint, rowV);
  // White vertices but for the tint, so the ramp texel passes through as its
  // own color, and the alpha channel carries what `u_opacity` used to.
  if (!ctx.drawBatch.pushGradientRect(
    rect.x, rect.y, rect.width, rect.height, ctx.state.transform,
    uv, post, slot, paint.mode, tint[0], tint[1], tint[2], (paint.opacity ?? 1) * tint[3],
  )) retryUncut(ctx, rect, paint, pushRampRect);
}

function pushRampMesh(
  ctx: DrawContext, mesh: Mesh, paint: Extract<BatchPaint, { kind: 'ramp' }>,
): void {
  const { slot, tint, rowV } = stageRamps(ctx, paint.ramp, mesh.vertices.length >> 1);
  const { uv, post } = rampVertices(paint, rowV);
  if (!ctx.drawBatch.pushGradientMesh(
    mesh, ctx.state.transform,
    uv, post, slot, paint.mode, tint[0], tint[1], tint[2], (paint.opacity ?? 1) * tint[3],
  )) retryUncut(ctx, mesh, paint, pushRampMesh);
}

/**
 * Stage `mesh` into the run, or drain the run so the caller can draw it itself.
 *
 * `true` means the mesh is in the batch and the caller is done. `false` comes
 * back only *after* a flush, so an emitter cannot earn permission to draw for
 * itself without also draining the batch. `paint` is `undefined` when it is one
 * no run can express — see `batchPaint`.
 */
export function tryStageFill(
  ctx: DrawContext,
  mesh: Mesh,
  paint: BatchPaint | undefined,
): boolean {
  if (paint !== undefined && canBatchMesh(ctx, mesh)) {
    if (paint.kind === 'ramp') pushRampMesh(ctx, mesh, paint);
    else if (paint.kind === 'pattern') pushPatternMesh(ctx, mesh, paint);
    else pushMesh(ctx, mesh, paint);
    return true;
  }
  flushForOwnDraw(ctx);
  return false;
}

/** A color page has no distance field, so nothing reads its slot's scale. */
const NO_FIELD = [0, 0] as const;

/**
 * Open or continue a run for a quad off the page of color glyphs `atlasId`.
 * The page takes a slot as a font atlas does, and the quad is staged as an
 * image's is: its texel is a color, which the group's matrix reaches as a tint
 * or in the shader.
 */
export function stageColorGlyphs(
  ctx: DrawContext, atlasId: string,
): { slot: number; tint: Tint } {
  const under = texturedUnder(ctx, false);
  const open = ctx.batchState;
  if (open !== undefined
      && (!runTakes(ctx, open, under.colorMatrix, under.alpha)
          || slotForAtlas(open, atlasId) < 0)) {
    flushBatch(ctx);
  }
  if (ctx.drawBatch.wouldOverflow(4)) flushBatch(ctx);
  const staged = openRun(ctx);
  let slot = slotForAtlas(staged, atlasId);
  if (slot > staged.textures.length) {
    staged.textures.push({ kind: 'atlas', id: atlasId, fieldScale: NO_FIELD });
    slot = staged.textures.length;
  }
  under.slot = takeHulls(ctx, staged, withMatrix(slot, takeMatrix(staged, under.colorMatrix, under.alpha)));
  return under;
}
