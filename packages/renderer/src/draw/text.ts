import type { Paint, Stroke, TexturePaint } from '@weasel-js/paint';
import { type LaidOutGroup, type LaidOutDecoration, type PaintRunsOptions, cachedPaintRuns } from '@weasel-js/text';
import { laidOutText } from '../textLayout';
import type { TextDrawCommand } from '../DrawCommand';
import type { ShaderProgram } from '../shaders/ShaderProgram';
import type { GlMat3 } from '@weasel-js/geom';
import type { Mesh } from '@weasel-js/geom/tessellate';
import { isSolidPaint, parseColor } from '@weasel-js/paint';
import {
  ensureFontTexture,
  textureCacheKey,
  syncDynamicPageTexture,
  dynamicPageTextureId,
  GLYPH_MODE_MSDF,
  GLYPH_MODE_R8,
  glyphFieldScale,
  SYNTH_BOLD_AMOUNT,
} from '@weasel-js/font';
import { alignedGlyphStroke, outlineGroupMesh, outlineGroupStrokeMesh } from '../glyphOutlineMesh';
import type { BatchCut } from '../batchClip';
import { placeGlyph, type PlacedGlyph } from '../glyphCorners';
import { QuadGrowth } from './glyphArea';
import { QUAD_STRIDE, SYNTHETIC_ITALIC_RADIANS } from '@weasel-js/text';
import { deviceScaleOf, type DrawContext, type GlyphPaintKind } from './drawContext';
import { drawTriangles } from './drawTriangles';
import { atMeshOrigin } from './uniforms';
import { drawColorGlyphs } from './colorGlyphs';
import { modelScale } from './modelScale';
import { clipTest } from './stencil';
import type { GpuStencilState } from '../gpu/types';
import { enterUncut, leaveUncut, flushForOwnDraw } from './clip';
import { BATCH_MODEL, flushBatch } from './flushBatch';
import { solidColor, stageSolid, stageGlyphs, tryStageFill } from './batch';
import { foldColor, foldColorInto } from './foldColor';
import { batchPaint } from './gradient';
import { bindPattern, bindGradient } from './paintBind';
import { drawGlyphRibbon, drawPathFillByKind, drawRibbonOnSide } from './pathPaint';
import { overlapShows } from './clippedTrim';
import { drawScratchPaint, bindScratchPaint } from './scratchPass';
import type { ScreenBox } from '../paintedBounds';

/**
 * On-screen glyph size (CSS px) at or above which a face with registered
 * outlines is drawn as geometry instead of sampled from a distance field.
 *
 * 48 is the dynamic tier's own `BAKE_SIZE`, which makes it the size at which
 * that tier stops being an interpolation and starts being a magnification:
 * `glyphRasterizer.ts` measures coverage error bottoming out *at* the bake
 * size and rising on both sides, and past a few times it the reconstructed
 * field shows the raster as contour wobble. The same number is a safe
 * crossing for the baked MSDF atlas, which is still crisp here — outlines are
 * exact, so switching early costs nothing but the tessellation, and the
 * hinting the atlas has and outlines don't stopped mattering well below this.
 */
export const OUTLINE_MIN_SCREEN_PX = 48;

/** Refilled per command: `cachedPaintRuns` reads it and keeps nothing of it. */
const paintOpts: PaintRunsOptions = { outlineMinSize: undefined, inkCells: undefined };

export function drawText(ctx: DrawContext, cmd: TextDrawCommand): void {
  // Screen threshold → world threshold: a 12px label at 8× zoom is 96 screen
  // pixels of text and wants outlines exactly as much as a 96px heading does.
  const minScreen = ctx.textOutlineMinScreenSize ?? OUTLINE_MIN_SCREEN_PX;
  // An infinite threshold promotes nothing by size, but a stroked run still takes outlines: no other tier strokes.
  const world = minScreen / modelScale(ctx.state.transform);
  const outlineMinSize = Number.isNaN(world) ? undefined : world;

  const { laid, dx, dy } = laidOutText(cmd);
  paintOpts.outlineMinSize = outlineMinSize;
  paintOpts.inkCells = cmd.inkCells;
  const { groups, decorations } = cachedPaintRuns(laid, cmd.runs, paintOpts, 'read');
  // Decorations are checked too: text whose glyphs are all ink-free — every
  // one still awaiting a dynamic-atlas bake, say — produces no groups at all
  // while still carrying a rule that has to be drawn.
  if (groups.length === 0 && decorations.length === 0) return;

  for (const group of groups) {
    if (group.source === 'outline') drawTextOutlineGroup(ctx, group, dx, dy);
    else if (group.source === 'color') drawColorGlyphs(ctx, group, dx, dy);
    else drawTextGroup(ctx, group, dx, dy);
  }

  drawTextDecorations(ctx, decorations, dx, dy);
}

/**
 * Paint one group of tessellated glyph outlines as a single mesh: cached
 * em-space triangles are transformed on the CPU into world space and appended
 * to one buffer, so a paragraph set in one face and color is one draw call
 * rather than one per glyph.
 */
function drawTextOutlineGroup(ctx: DrawContext, group: LaidOutGroup, dx: number, dy: number): void {
  const fill = group.fill?.paint;
  if (fill !== undefined) {
    const mesh = outlineGroupMesh(group, dx, dy);
    if (mesh) drawOutlineMesh(ctx, fill, mesh);
  }

  // Stroke after fill — Canvas2D's fillText-then-strokeText convention, and
  // SVG's default paint-order. A second batched draw call over the same
  // group, not a call per glyph.
  const stroke = group.stroke;
  const strokePaint = stroke?.paint;
  if (!strokePaint) return;
  const colors = stroke.vertexColors?.length ? stroke.vertexColors : undefined;
  const align = stroke.align ?? 'center';
  if (colors && align !== 'center') {
    drawAlignedGlyphStroke(ctx, group, dx, dy, alignedGlyphStroke(stroke), { paint: strokePaint, vertexColors: colors }, align);
    return;
  }
  const paint = { paint: strokePaint, vertexColors: colors };
  const once = overlapShows(ctx, paint);
  const ribbon = outlineGroupStrokeMesh(group, dx, dy, ctx.state.transform, undefined, once);
  if (!ribbon) return;
  drawGlyphRibbon(ctx, ribbon.anchorA ? paint : { paint: strokePaint }, ribbon, once);
}

/**
 * An aligned glyph stroke with per-anchor colors, which the CPU cut drops with
 * the anchors: `doubled`, its ribbon at twice its width, drawn on its side of
 * the glyphs through the stencil, as an aligned path stroke with them is.
 */
function drawAlignedGlyphStroke(
  ctx: DrawContext, group: LaidOutGroup, dx: number, dy: number, doubled: Stroke,
  paint: { paint: Paint; vertexColors: number[] }, align: 'inner' | 'outer',
): void {
  flushForOwnDraw(ctx);
  const cache = ctx.meshCache;
  for (const glyph of group.glyphs) {
    const single = { ...group, glyphs: [glyph] };
    const fill = outlineGroupMesh(single, dx, dy);
    const ribbon = outlineGroupStrokeMesh(single, dx, dy, ctx.state.transform, doubled);
    if (!ribbon) continue;
    if (!fill) {
      if (align === 'outer') {
        const ink = ribbon.anchorA ? paint : { paint: paint.paint };
        drawGlyphRibbon(ctx, ink, ribbon, overlapShows(ctx, ink));
      }
      continue;
    }
    drawRibbonOnSide(
      ctx, ribbon.anchorA ? paint : { paint: paint.paint }, align,
      fill, cache.uploadTransient(fill), ribbon, cache.uploadTransient(ribbon),
    );
  }
}

/**
 * Paint one merged glyph-outline mesh, staging it where it fits. A paragraph
 * can mix tiers — a heading drawn as outlines and a caption drawn from the
 * atlas are groups of one command — and an outline that painted itself while
 * glyphs sat staged behind it would come out under them.
 */
function drawOutlineMesh(ctx: DrawContext, fill: Paint, mesh: Mesh): void {
  const paint = batchPaint(ctx, fill, false);
  if (paint === null) return;
  if (tryStageFill(ctx, mesh, paint)) return;
  atMeshOrigin(ctx, mesh.origin, () => drawPathFillByKind(ctx, fill, ctx.meshCache.uploadTransient(mesh)));
}

/**
 * Stage the rules an underline, strikethrough or overline asks for.
 *
 * Color resolution matches `drawTextGroup` exactly, `fill.opacity` included,
 * so a rule can never disagree with the glyphs it underlines. They stage as
 * ordinary rects, which is what keeps them in the run their glyphs are in. A
 * rule under a texture paint is geometry under it, the way an outline glyph is.
 */
function drawTextDecorations(
  ctx: DrawContext, decorations: readonly LaidOutDecoration[], dx: number, dy: number,
): void {
  for (const d of decorations) {
    const paint = d.fill.paint;
    if (paint === undefined) continue;
    if (glyphPaintKindOf(paint) !== null) {
      drawOutlineMesh(ctx, paint, ruleMesh(d.x0 + dx, d.y0 + dy, d.x1 + dx, d.y1 + dy));
      continue;
    }
    const [r, g, b, a] = isSolidPaint(paint) ? solidColor(paint) : [0, 0, 0, 1];
    let cut: BatchCut | null | undefined;
    for (;;) {
      const slot = stageSolid(ctx, 4);
      const rgba = foldColor(ctx, r, g, b, a);
      if (ctx.drawBatch.pushRect(
        d.x0 + dx, d.y0 + dy, d.x1 - d.x0, d.y1 - d.y0, ctx.state.transform, rgba, slot,
      )) break;
      cut = enterUncut(ctx);
    }
    if (cut !== undefined) leaveUncut(ctx, cut);
  }
}

function ruleMesh(x0: number, y0: number, x1: number, y1: number): Mesh {
  const w = x1 - x0, h = y1 - y0;
  return {
    vertices: new Float32Array([0, 0, w, 0, w, h, 0, h]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
    origin: { x: x0, y: y0 },
  };
}

/** `drawTextGroup`'s and `drawPaintedGlyphs`' quad growth, each restarted per group. */
const textGrowth = new QuadGrowth();
const paintedGrowth = new QuadGrowth();

/**
 * Stage one group of atlas glyphs into the batch.
 *
 * The text color and the atlas (a slot index packed with the paint mode) ride
 * the vertices, so a run off a baked MSDF atlas and one off the runtime canvas
 * bake belong to the same draw, and so does whatever else the page put around
 * them. The synthetic-bold threshold rides them too, and the synthetic
 * oblique is sheared into the corners as `pushGlyph` places them.
 */
function drawTextGroup(
  ctx: DrawContext, group: LaidOutGroup, dx: number, dy: number,
): void {
  if (group.source === 'canvas') {
    if (!syncDynamicPageTexture(ctx.textureCache, group.page)) return;
  } else {
    if (!ensureFontTexture(group.family, group.weight, group.style, ctx.textureCache)) return;
  }
  if (group.quadData.length === 0) return;

  const atlasId = group.source === 'canvas'
    ? dynamicPageTextureId(group.page)
    : textureCacheKey(group.family, group.weight, group.style);
  const mode = group.source === 'canvas' ? GLYPH_MODE_R8 : GLYPH_MODE_MSDF;
  const fieldScale = glyphFieldScale(
    group.source === 'canvas' ? 'canvas' : 'atlas', group.family, group.weight, group.style,
  );
  if (!fieldScale) return;
  const bold = group.synthetic.bold ? SYNTH_BOLD_AMOUNT : 0;
  const tanItalic = group.synthetic.italic ? Math.tan(SYNTHETIC_ITALIC_RADIANS) : 0;
  const fill = group.fill?.paint;
  if (fill === undefined) return;
  const paintKind = glyphPaintKindOf(fill);
  if (paintKind !== null) {
    drawPaintedGlyphs(ctx, group, dx, dy, paintKind, atlasId, mode, bold, tanItalic, fieldScale);
    return;
  }
  const color = isSolidPaint(fill) ? parseColor(fill.color) : BLACK;
  const opacity = isSolidPaint(fill) ? fill.opacity ?? 1 : 1;

  const batch = ctx.drawBatch;
  const m = ctx.state.transform;
  const quads = group.quadData;
  const scale = deviceScaleOf(ctx);
  const growth = ctx.batchVariants && textGrowth.begin(m, scale, tanItalic, fieldScale);
  let area = (growth?.at(quads, 0) ?? 0) > 0;
  let slot = stageGlyphs(ctx, atlasId, fieldScale, area);
  const rgba = foldColorInto(ctx, color[0], color[1], color[2], color[3] * opacity, glyphRgba);

  for (let at = 0; at < quads.length; at += QUAD_STRIDE) {
    const grow = growth?.at(quads, at) ?? 0;
    if ((grow > 0) !== area) {
      area = grow > 0;
      slot = stageGlyphs(ctx, atlasId, fieldScale, area);
    }
    if (batch.wouldOverflow(4)) {
      flushBatch(ctx);
      slot = stageGlyphs(ctx, atlasId, fieldScale, area);
    }
    let cut: BatchCut | null | undefined;
    while (!batch.pushGlyph(quads, at, dx, dy, tanItalic, m, rgba, slot, mode, bold, grow, scale)) {
      cut = enterUncut(ctx);
      slot = stageGlyphs(ctx, atlasId, fieldScale, area);
    }
    if (cut !== undefined) {
      leaveUncut(ctx, cut);
      slot = stageGlyphs(ctx, atlasId, fieldScale, area);
    }
  }
}

const BLACK = [0, 0, 0, 1] as const;
/** The color `drawTextGroup` stages its glyphs in. Read by `pushGlyph` as each
 *  quad is staged and kept by nothing, so one array serves every group. */
const glyphRgba: [number, number, number, number] = [0, 0, 0, 0];

/** Which glyph-paint program `fill` needs, or `null` for a paint the batch
 *  draws as one color. */
export function glyphPaintKindOf(fill: Paint): GlyphPaintKind | null {
  const kind = fill.kind ?? 'solid';
  if (kind === 'texture') return 'pattern';
  if (kind === 'linear-gradient' || kind === 'radial-gradient' || kind === 'conic-gradient') {
    return 'gradient';
  }
  return kind === 'solid' ? null : 'texture';
}

/** The texture slot a glyph-paint run's vertices carry. Its program samples
 *  `u_atlas` by name, so nothing reads it. */
const GLYPH_PAINT_SLOT = 1;
const OPAQUE_WHITE = [1, 1, 1, 1] as const;

/**
 * Draw one group of atlas glyphs with a texture paint, its coverage masking
 * the paint — see `shaders/glyphPaint.ts`.
 *
 * Its own draw, as a pattern-filled path is: the glyph vertex has no room for
 * a paint coordinate beside its atlas one, and widening it would cost every
 * vertex in every run. The quads still stage through `DrawBatch`, drained
 * first, and are drawn from it here before anything else can stage behind
 * them, so no run ever holds them and nothing outside this function has to
 * know they exist.
 */
function drawPaintedGlyphs(
  ctx: DrawContext, group: LaidOutGroup, dx: number, dy: number,
  kind: GlyphPaintKind, atlasId: string, mode: number, bold: number, tanItalic: number,
  fieldScale: readonly [number, number],
): void {
  const prog = ctx.glyphPaintProgram?.(kind);
  if (!prog) return;
  flushForOwnDraw(ctx);
  const fill = group.fill!.paint!;
  const m = ctx.state.transform;
  const growth = paintedGrowth.begin(m, deviceScaleOf(ctx), tanItalic, fieldScale);
  const draw = (bound: ShaderProgram): void => {
    bound.setTexture('u_atlas', ctx.textureCache.texture(atlasId));
    bound.set1f('u_synthBold', bold);
    bound.set2f('u_fieldScale', fieldScale[0], fieldScale[1]);
    drawPaintedGlyphQuads(ctx, bound, group, dx, dy, mode, tanItalic, growth);
  };
  if (kind === 'texture') {
    drawScratchPaint(ctx, fill, glyphScreenBounds(group, dx, dy, tanItalic, m, growth),
      (painted) => draw(bindScratchPaint(ctx, prog, painted)));
    return;
  }
  let bound: ShaderProgram | null;
  if (kind === 'pattern') {
    bound = bindPattern(ctx, prog, fill as TexturePaint, BATCH_MODEL);
  } else {
    bound = bindGradient(ctx, prog, fill as Extract<Paint, { kind: 'linear-gradient' | 'radial-gradient' | 'conic-gradient' }>, BATCH_MODEL);
  }
  if (bound) draw(bound);
}

function drawPaintedGlyphQuads(
  ctx: DrawContext, bound: ShaderProgram, group: LaidOutGroup, dx: number, dy: number,
  mode: number, tanItalic: number, growth: ReturnType<typeof paintedGrowth.begin>,
): void {
  const m = ctx.state.transform;
  const stencil = clipTest(ctx.clipDepth);

  const batch = ctx.drawBatch;
  // `flushForOwnDraw` put every clip on the stencil, which this draw tests.
  const cut = batch.clip;
  batch.clip = null;
  const quads = group.quadData;
  for (let at = 0; at < quads.length; at += QUAD_STRIDE) {
    if (batch.wouldOverflow(4)) drawStagedGlyphs(ctx, bound, stencil);
    batch.pushGlyph(quads, at, dx, dy, tanItalic, m, OPAQUE_WHITE, GLYPH_PAINT_SLOT, mode, 0, growth.at(quads, at), growth.scale);
  }
  drawStagedGlyphs(ctx, bound, stencil);
  batch.clip = cut;
}

function drawStagedGlyphs(ctx: DrawContext, prog: ShaderProgram, stencil: GpuStencilState | null): void {
  const batch = ctx.drawBatch;
  if (batch.length === 0) return;
  const { geometry, count } = batch.upload();
  drawTriangles(ctx, prog, geometry, count, { stencil });
  batch.reset();
}

/** The screen-space box of a group's glyph quads, each grown as `growth`
 *  says, corner for corner as `DrawBatch.pushGlyph` places them. */
function glyphScreenBounds(
  group: LaidOutGroup, dx: number, dy: number, tanItalic: number, m: GlMat3, growth: QuadGrowth,
): ScreenBox {
  const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const q = group.quadData;
  const placed: PlacedGlyph = { xy: [], uv: [] };
  for (let at = 0; at < q.length; at += QUAD_STRIDE) {
    placeGlyph(q, at, dx, dy, tanItalic, m, growth.at(q, at), growth.scale, placed);
    const c = placed.xy;
    for (let k = 0; k < 8; k += 2) {
      b.minX = Math.min(b.minX, c[k]); b.maxX = Math.max(b.maxX, c[k]);
      b.minY = Math.min(b.minY, c[k + 1]); b.maxY = Math.max(b.maxY, c[k + 1]);
    }
  }
  return b;
}
