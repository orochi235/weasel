import {
  hasMarker, resolveScreenLength, type CommandPaint, type CommandStroke, type Paint,
} from '@weasel-js/paint';
import type { Path } from '@weasel-js/geom';
import type { PathDrawCommand } from '../DrawCommand';
import { meshGeometryFor, type GLMeshHandle } from '../cache/GLMeshCache';
import type { Mesh } from '@weasel-js/geom/tessellate';
import type { ShaderProgram } from '../shaders/ShaderProgram';
import { widthHasInk } from '@weasel-js/stroke';
import { strokeMesh } from '../cache/strokeMeshCache';
import { resolveStrokeLengths, type StrokedPathCommand } from '../strokeLengths';
import { alignedRibbonStroke, ribbonAligns, type StrokeSpaces } from '@weasel-js/stroke';
import { cachedMarkerHeads } from '../cache/markerCommandCache';
import type { GpuStencilState } from '../gpu/types';
import type { DrawContext } from './drawContext';
import { drawTriangles } from './drawTriangles';
import { fillMesh, meshHandle, flattenToleranceOf } from './mesh';
import { alignedRibbon } from './alignedRibbon';
import { drawClippedTrim, overlapShows } from './clippedTrim';
import { coversTwice } from './coversTwice';
import {
  atMeshOrigin, setColorMatrixUniforms, setProjAndModel, setSolidPaintUniforms,
} from './uniforms';
import {
  ALIGNED_FILL, ALIGNED_FILL_PARITY, alignedRibbon as alignedRibbonStencil, clipTest, drawParityMask, endParityMask,
  parityPaint, trimMark,
} from './stencil';
import { flushForOwnDraw } from './clip';
import { fitsARun, pushRect, pushRampRect, tryStageFill } from './batch';
import { batchPaint } from './gradient';
import { pushPatternRect } from './patternBatch';
import { bindPathFillByKind, drawnByKit } from './paintBind';
import {
  releaseVertexColors, tryStageVertexColors, vertexColorBase, withVertexColors,
} from './vertexColors';

/** Draw `cmd` as authored: its mesh and ribbon builders cut its path's shaped corners, and number what they build by
 *  the authored anchors its colors, widths, and trims name. */
export function drawPath(ctx: DrawContext, cmd: PathDrawCommand): void {
  // A fill or a stroke with no `paint` paints nothing, the way a node's
  // `fill: null` does. Commands arriving from a consumer painter or overlay
  // can carry one.
  if (cmd.fill?.paint) drawPathFill(ctx, cmd, cmd.fill.paint);
  if (cmd.stroke?.paint) drawPathStroke(ctx, cmd as StrokedPathCommand);
  // After the ribbon, so a head sits on top of the line it caps. SVG draws a stroke's heads whatever its line paints.
  if (cmd.stroke) drawCommandHeads(ctx, { ...cmd, stroke: cmd.stroke });
}

/** `rawCmd`'s marker heads, a mid head on each authored vertex. */
function drawCommandHeads(ctx: DrawContext, rawCmd: PathDrawCommand & { stroke: CommandStroke }): void {
  if (!hasMarker(rawCmd.stroke)) return;
  const { cmd, spaces } = resolveStrokeLengths(ctx.state.transform, rawCmd);
  const width = resolveScreenLength(cmd.stroke.width ?? 1, 1);
  if (widthHasInk(width)) drawHeads(ctx, rawCmd.path, rawCmd.stroke, cmd.stroke, width, spaces);
}

function drawPathFill(ctx: DrawContext, cmd: PathDrawCommand, fill: CommandPaint): void {
  // Batchable: see `batchPaint`. A rect skips tessellation entirely; anything
  // else stages its mesh. Both also keep animated demos that mint a fresh Path
  // every frame from allocating a GL buffer per frame.
  const hasVColors = !!(cmd.vertexColors && cmd.vertexColors.length > 0);
  const paint = batchPaint(ctx, fill, hasVColors);
  if (paint === null) return;

  if (paint !== undefined && cmd.path.kind === 'rect') {
    if (paint.kind === 'ramp') pushRampRect(ctx, cmd.path, paint);
    else if (paint.kind === 'pattern') pushPatternRect(ctx, cmd.path, paint);
    else pushRect(ctx, cmd.path, paint);
    return;
  }

  const mesh = fillMesh(ctx, cmd.path);
  const base = hasVColors ? vertexColorBase(fill) : undefined;
  const staged = base
    ? tryStageVertexColors(ctx, mesh, cmd.vertexColors!, base)
    : tryStageFill(ctx, mesh, paint);
  if (staged) return;

  const handle = meshHandle(ctx, mesh);
  atMeshOrigin(ctx, mesh.origin, () => {
    if (base) {
      drawPathFillVColor(ctx, cmd, base, handle);
    } else if (handle.requiresStencil) {
      drawPathFillStencil(ctx, fill, handle);
    } else {
      drawPathFillByKind(ctx, fill, handle);
    }
  });
}

function drawPathFillVColor(
  ctx: DrawContext,
  cmd: PathDrawCommand,
  fill: { color: string; opacity?: number },
  handle: GLMeshHandle,
): void {
  const prog = ctx.pathFillVColor;
  setProjAndModel(ctx, prog);
  setSolidPaintUniforms(ctx, prog, fill.color, fill.opacity);
  setColorMatrixUniforms(ctx, prog);

  const colored = withVertexColors(ctx, prog, cmd.vertexColors!, handle);
  if (handle.requiresStencil) {
    const stencil = drawParityMask(ctx, prog, colored.geometry, handle.indexCount);
    drawTriangles(ctx, prog, colored.geometry, handle.indexCount, { stencil });
    endParityMask(ctx);
  } else {
    drawTriangles(ctx, prog, colored.geometry, handle.indexCount, { stencil: clipTest(ctx.clipDepth) });
  }
  releaseVertexColors(ctx, colored);
}

export function drawPathFillByKind(ctx: DrawContext, fill: Paint, handle: GLMeshHandle): void {
  const prog = bindPathFillByKind(ctx, fill);
  if (!prog) return;
  drawTriangles(ctx, prog, meshGeometryFor(ctx.gpu, handle, prog), handle.indexCount, { stencil: clipTest(ctx.clipDepth) });
}

function drawPathFillStencil(ctx: DrawContext, fill: Paint, handle: GLMeshHandle): void {
  setProjAndModel(ctx, ctx.pathFill);
  const stencil = drawParityMask(ctx, ctx.pathFill, handle.geometry, handle.indexCount);
  // The paint binds here, not above: pass 1 writes no color, so a uniform
  // missed here renders black while the GL-recorder tests still pass. Not
  // `drawPathFillByKind` — it draws under the clip test, not this stencil.
  const prog = bindPathFillByKind(ctx, fill);
  if (prog) drawTriangles(ctx, prog, meshGeometryFor(ctx.gpu, handle, prog), handle.indexCount, { stencil });
  endParityMask(ctx);
}

function drawPathStroke(ctx: DrawContext, rawCmd: StrokedPathCommand): void {
  const { cmd, spaces } = resolveStrokeLengths(ctx.state.transform, rawCmd);
  const stroke = cmd.stroke;
  // No width draws nothing, per-vertex widths included; `drawCommandHeads` asks the same of the heads.
  const width = resolveScreenLength(stroke.width ?? 1, 1);
  if (!widthHasInk(width)) return;
  const align = stroke.align ?? 'center';
  const metric = spaces.ribbon?.metric;
  // A rect the metric turns is no longer a rect in the space its ribbon is
  // built in, and one an inner stroke overfills has no shifted rect, so each
  // is cut to its side like any polygon.
  const sided = align !== 'center' && !ribbonAligns(cmd.path, stroke, metric) ? align : null;
  if (sided) {
    if (drawCutRibbon(ctx, cmd, sided, spaces)) return;
    flushForOwnDraw(ctx);
    drawPathStrokeStenciled(ctx, cmd, sided, spaces);
  } else {
    drawPathStrokeUnclipped(ctx, cmd, spaces);
  }
}

/** `stroke`'s marker heads on `path`; `source` is the stroke before its lengths were resolved. */
function drawHeads(
  ctx: DrawContext, path: Path, source: CommandStroke, stroke: CommandStroke, width: number, spaces: StrokeSpaces,
): void {
  const heads = cachedMarkerHeads(path, source, stroke, width, flattenToleranceOf(ctx), spaces);
  for (const { draws, transform } of heads) {
    for (const { cmd: head, inLineFrame } of draws) {
      ctx.state.push({ transform, keepPaintFrame: inLineFrame });
      try {
        drawPath(ctx, head);
      } finally {
        ctx.state.pop();
      }
    }
  }
}

function drawPathStrokeUnclipped(ctx: DrawContext, cmd: StrokedPathCommand, spaces: StrokeSpaces): void {
  if (drawClippedTrim(ctx, cmd, spaces, (ends) => drawRibbon(ctx, cmd, ends))) return;
  drawRibbon(ctx, cmd, strokeMesh(cmd.path, cmd.stroke, flattenToleranceOf(ctx), spaces));
}

/** Draw an aligned stroke's ribbon cut to its side of the fill on the CPU, or return false where only the stencil can
 *  cut it (`alignedRibbon`), or with per-vertex colors, which the cut has no anchors to carry. */
function drawCutRibbon(
  ctx: DrawContext, cmd: StrokedPathCommand, align: 'inner' | 'outer', spaces: StrokeSpaces,
): boolean {
  if (hasVertexColors(cmd.stroke) || ctx.batchVariants?.cuts === false) return false;
  const ribbon = strokeMesh(cmd.path, alignedRibbonStroke(cmd.stroke), flattenToleranceOf(ctx), spaces);
  const cut = alignedRibbon(ribbon, fillMesh(ctx, cmd.path), align === 'inner');
  if (cut === null) return false;
  drawRibbon(ctx, cmd, cut, ribbon);
  return true;
}

/** Draw `mesh`, a stroke's ribbon or what was cut from `whole`. */
function drawRibbon(ctx: DrawContext, cmd: StrokedPathCommand, mesh: Mesh, whole?: Mesh): void {
  const { paint, vertexColors } = cmd.stroke;
  if (overlapShows(ctx, cmd.stroke) && mayCoverTwice(mesh, whole)) drawRibbonOnce(ctx, cmd.stroke, mesh);
  else drawStrokeRibbon(ctx, paint, vertexColors, mesh);
}

/** Draw a merged glyph ribbon with the same coverage rule as a path stroke. */
export function drawGlyphRibbon(ctx: DrawContext, stroke: RibbonPaint, mesh: Mesh, once: boolean): void {
  if (once && mayCoverTwice(mesh, undefined)) drawRibbonOnce(ctx, stroke, mesh, true);
  else drawStrokeRibbon(ctx, stroke.paint, stroke.vertexColors, mesh, true);
}

/** Whether to mark `mesh` before painting it. One too large for a run is drawn alone whatever it covers, and a mark
 *  costs less than asking, unless it was cut from `whole`: a cut's pieces never overlap each other, so the far smaller
 *  ribbon answers for them. */
function mayCoverTwice(mesh: Mesh, whole: Mesh | undefined): boolean {
  if (fitsARun(mesh)) return coversTwice(mesh);
  return whole === undefined || coversTwice(whole);
}

/** Mark what `mesh` covers on stencil bit 0 and paint it there once, however often it covers it. */
function drawRibbonOnce(ctx: DrawContext, stroke: RibbonPaint, mesh: Mesh, transient = false): void {
  if (mesh.indices.length === 0) return;
  flushForOwnDraw(ctx);
  const perAnchor = hasVertexColors(stroke) ? stroke.vertexColors : undefined;
  const marking = perAnchor ? ctx.pathFillVColor : ctx.pathFill;
  let cleared = false;
  atMeshOrigin(ctx, mesh.origin, () => {
    const handle = ribbonHandle(ctx, mesh, transient || perAnchor !== undefined);
    setProjAndModel(ctx, marking);
    drawTriangles(ctx, marking, handle.geometry, handle.indexCount, { stencil: trimMark(ctx.clipDepth), colorWrite: false });
    cleared = paintRibbon(ctx, stroke.paint, perAnchor, handle, parityPaint(ctx.clipDepth));
  });
  if (!cleared) endParityMask(ctx);
}

/** A ribbon's upload. The VAO records the per-draw color attribute, so a vertex-colored draw cannot share a
 *  persistent one with a draw that has no vertex colors. */
function ribbonHandle(ctx: DrawContext, mesh: Mesh, colored: boolean): GLMeshHandle {
  return colored ? ctx.meshCache.uploadTransient(mesh) : ctx.meshCache.uploadRecurring(mesh);
}

/** Draw a ribbon under `stencil` in `paint`, or in `perAnchor` colors over it. Returns whether that touched every pixel
 *  the ribbon covers: a paint with nothing to bind touches none, and a registered kind's program may discard. */
function paintRibbon(
  ctx: DrawContext, paint: Paint, perAnchor: number[] | undefined, handle: GLMeshHandle, stencil: GpuStencilState | null,
): boolean {
  if (!perAnchor) {
    const prog = bindPathFillByKind(ctx, paint);
    if (prog) drawTriangles(ctx, prog, meshGeometryFor(ctx.gpu, handle, prog), handle.indexCount, { stencil });
    return prog !== null && drawnByKit(paint.kind);
  }
  const prog = ctx.pathFillVColor;
  setProjAndModel(ctx, prog);
  const base = vertexColorBase(paint);
  setSolidPaintUniforms(ctx, prog, base.color, base.opacity);
  setColorMatrixUniforms(ctx, prog);
  const colored = withVertexColors(ctx, prog, perAnchor, handle);
  drawTriangles(ctx, prog, colored.geometry, handle.indexCount, { stencil });
  releaseVertexColors(ctx, colored);
  return true;
}

/**
 * Paint a stroke ribbon in `paint`, or with `vertexColors` (per anchor, RGBA)
 * over it when the stroke has any, read through the mesh's anchor data:
 * staged where it fits, else drawn on its own.
 */
export function drawStrokeRibbon(
  ctx: DrawContext, paint: Paint, vertexColors: number[] | undefined, mesh: Mesh, transient = false,
): void {
  if (mesh.indices.length === 0) return;

  // Staged, a ribbon allocates nothing and joins the fill it sits on.
  const perAnchor = vertexColors && vertexColors.length > 0 ? vertexColors : undefined;
  const batched = batchPaint(ctx, paint, perAnchor !== undefined);
  if (batched === null) return;
  const staged = perAnchor
    ? tryStageVertexColors(ctx, mesh, perAnchor, vertexColorBase(paint))
    : tryStageFill(ctx, mesh, batched);
  if (staged) return;
  atMeshOrigin(ctx, mesh.origin, () => {
    paintRibbon(ctx, paint, perAnchor, ribbonHandle(ctx, mesh, transient || perAnchor !== undefined), clipTest(ctx.clipDepth));
  });
}

function drawPathStrokeStenciled(
  ctx: DrawContext,
  cmd: StrokedPathCommand,
  align: 'inner' | 'outer',
  spaces: StrokeSpaces,
): void {
  const stroke = cmd.stroke;
  const fill = fillMesh(ctx, cmd.path);
  const ribbonMesh = strokeMesh(cmd.path, alignedRibbonStroke(stroke), flattenToleranceOf(ctx), spaces);
  if (ribbonMesh.indices.length === 0) return;
  drawRibbonOnSide(ctx, stroke, align, fill, meshHandle(ctx, fill), ribbonMesh, ribbonHandle(ctx, ribbonMesh, hasVertexColors(stroke)));
}

/** What paints a stroke ribbon: its paint, and the per-anchor colors over it where it has any. */
export interface RibbonPaint {
  readonly paint: Paint;
  readonly vertexColors?: number[];
}

function hasVertexColors(stroke: RibbonPaint): boolean {
  return !!(stroke.vertexColors && stroke.vertexColors.length > 0);
}

/**
 * Draw `ribbon`, a stroke's centered ribbon at twice its width, on `align`'s side of `fill` through the stencil:
 * how an aligned stroke draws where no CPU cut can, its per-anchor colors included. The caller flushes first.
 */
export function drawRibbonOnSide(
  ctx: DrawContext, stroke: RibbonPaint, align: 'inner' | 'outer',
  fill: Mesh, fillHandle: GLMeshHandle, ribbon: Mesh, ribbonHandle: GLMeshHandle,
): void {
  const prog = hasVertexColors(stroke) ? ctx.pathFillVColor : ctx.pathFill;
  // A rect's fill mesh carries an origin its ribbon does not.
  atMeshOrigin(ctx, fill.origin, () => {
    setProjAndModel(ctx, prog);
    // An even-odd fill is one fan per contour, and only parity cuts its holes.
    drawTriangles(ctx, prog, fillHandle.geometry, fillHandle.indexCount, {
      stencil: fillHandle.requiresStencil ? ALIGNED_FILL_PARITY : ALIGNED_FILL, colorWrite: false,
    });
  });
  atMeshOrigin(ctx, ribbon.origin, () => drawStenciledRibbon(ctx, stroke, align, prog, ribbonHandle));
  // Bit 0 only: the clips own bits 1-7.
  endParityMask(ctx);
}

function drawStenciledRibbon(
  ctx: DrawContext, stroke: RibbonPaint, align: 'inner' | 'outer',
  prog: ShaderProgram, ribbonHandle: GLMeshHandle,
): void {
  const paint = stroke.paint;
  const useVColor = hasVertexColors(stroke);
  setProjAndModel(ctx, prog);

  const stencil = alignedRibbonStencil(ctx.clipDepth, align === 'inner');
  // Bind the paint here rather than through `drawPathFillByKind`, which draws
  // under the clip test and not this ribbon's side of the silhouette.
  let ribbonProg: ShaderProgram | null = prog;
  if (useVColor) {
    const base = vertexColorBase(paint);
    setSolidPaintUniforms(ctx, prog, base.color, base.opacity);
    setColorMatrixUniforms(ctx, prog);
  } else {
    ribbonProg = bindPathFillByKind(ctx, paint);
  }
  if (ribbonProg) {
    const colored = useVColor ? withVertexColors(ctx, ribbonProg, stroke.vertexColors!, ribbonHandle) : null;
    drawTriangles(ctx, ribbonProg, colored?.geometry ?? meshGeometryFor(ctx.gpu, ribbonHandle, ribbonProg), ribbonHandle.indexCount, { stencil });
    if (colored) releaseVertexColors(ctx, colored);
  }
}
