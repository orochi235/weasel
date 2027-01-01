/**
 * A stroke too large to batch, drawn from one cached ribbon whatever its trim,
 * the trim clipping it in the shader (`@weasel-js/stroke`'s `clipRibbon`), so a
 * trim that animates rebuilds nothing. An untrimmed stroke draws the same
 * ribbon through a window that covers it whole, so a tween that ends at the
 * full stroke looks as the stroke does with no trim at all.
 *
 * The ribbon keeps each segment's whole quad at a turn, and its cut ends are
 * drawn over it as geometry (`clipWindow`), so in places it covers ground
 * twice. An opaque solid stroke cannot show that and draws straight. Any
 * other (`overlapShows`: translucent, vertex-colored, or in a paint but a solid) marks what
 * it covers in the stencil and then paints there once: its untrimmed ribbon,
 * or with vertex colors, which differ by segment, the clipped one again;
 * where a turn's quads overlap, the earlier segment paints, so vertex colors
 * there are that segment's rather than split at the bisector. A stroke built
 * in a stretched view's metric is clipped in that metric's measure.
 *
 * The tessellator builds a stroke instead, trimmed or not, where the batch
 * takes it, being small enough for the run it sits in, and where its heads are
 * built in a space its ribbon is not. Which of the two draws may turn on what
 * was drawn before only where both paint the same pixels: so a stroke whose
 * overlap would show, and that runs over itself, is clipped whatever its size,
 * and one with vertex colors, which the two split differently at a turn, is
 * tessellated wherever some run could take it.
 */
import type { Mesh } from '@weasel-js/geom/tessellate';
import { isSolidPaint, parseColor, type CommandPaint, type Paint } from '@weasel-js/paint';
import { clipWindow, type ClipRibbon, type ClipWindow, type StrokeSpaces } from '@weasel-js/stroke';
import { meshGeometryFor, type GLMeshHandle } from '../cache/GLMeshCache';
import { strokeClipRibbon, strokeMesh } from '../cache/strokeMeshCache';
import type { ShaderProgram } from '../shaders/ShaderProgram';
import type { StrokedPathCommand } from '../strokeLengths';
import { canBatchMesh, fitsARun } from './batch';
import { flushForOwnDraw } from './clip';
import { coversTwice } from './coversTwice';
import { deviceScaleOf, type DrawContext } from './drawContext';
import { drawTriangles, type DrawOptions } from './drawTriangles';
import { flattenToleranceOf } from './mesh';
import { stretchOf } from './modelScale';
import { bindPathFillByKind, drawnByKit } from './paintBind';
import { clipTest, endParityMask, parityPaint, trimMark } from './stencil';
import { atMeshOrigin, setColorMatrixUniforms, setProjAndModel, setSolidPaintUniforms } from './uniforms';
import { releaseVertexColors, vertexColorBase, withVertexColors } from './vertexColors';
import { createPart } from '@weasel-js/registry';

/**
 * Draw `cmd`'s stroke clipped from its cached ribbon to its trim, or whole
 * with none, handing the geometry its cut ends are drawn with to `drawEnds`
 * where it draws straight. Returns `false`, having drawn nothing, where the
 * tessellator is to build the stroke instead.
 */
export function drawClippedTrim(
  ctx: DrawContext, cmd: StrokedPathCommand, spaces: StrokeSpaces, drawEnds: (ends: Mesh) => void,
): boolean {
  const { stroke } = cmd;
  const variants = ctx.batchVariants;
  if (variants?.trimClip !== true) return false;
  const metric = spaces.ribbon?.metric;
  if (spaces.start?.metric !== metric || spaces.end?.metric !== metric) return false;

  const ribbon = strokeClipRibbon(cmd.path, stroke, flattenToleranceOf(ctx), spaces);
  if (ribbon.mesh.indices.length === 0) return true;
  if (tessellates(ctx, cmd, spaces, ribbon.mesh)) return false;
  const window = clipWindow(ribbon, cmd.path, stroke.trim, trimSeam(ctx.state.transform, metric !== undefined, deviceScaleOf(ctx)));
  if (window === null) return true;

  flushForOwnDraw(ctx);
  const colors = colorsOf(stroke);
  const prog = variants.trimmedRibbon(colors !== undefined);
  const location = prog.attribute('a_trim');
  if (location === undefined) return true;
  const handle = ctx.meshCache.uploadRecurring(ribbon.mesh, { location, size: 3, data: ribbon.trim });
  const paint = stroke.paint;
  if (colors !== undefined) {
    atMeshOrigin(ctx, ribbon.mesh.origin, () => markAndCoverColored(ctx, prog, handle, window, paint, colors));
    return true;
  }
  if (!overlapShows(ctx, stroke) && isSolidPaint(paint)) {
    atMeshOrigin(ctx, ribbon.mesh.origin, () => {
      setProjAndModel(ctx, prog);
      setSolidPaintUniforms(ctx, prog, paint.color, paint.opacity);
      setColorMatrixUniforms(ctx, prog);
      drawRanges(ctx, prog, handle, window, { stencil: clipTest(ctx.clipDepth) });
    });
    if (window.ends) drawEnds(window.ends);
    return true;
  }
  atMeshOrigin(ctx, ribbon.mesh.origin, () => markAndCover(ctx, prog, ribbon, handle, window, paint));
  return true;
}

/** The untrimmed tessellation answers for every trim, so a trim that animates asks once. */
function tessellates(ctx: DrawContext, cmd: StrokedPathCommand, spaces: StrokeSpaces, ribbon: Mesh): boolean {
  const { path, stroke } = cmd;
  if (colorsOf(stroke) !== undefined) {
    const mesh = strokeMesh(path, { ...stroke, trim: undefined }, flattenToleranceOf(ctx), spaces);
    return fitsARun(mesh) && !coversTwice(mesh);
  }
  if (!fitsARun(ribbon) || !canBatchMesh(ctx, ribbon)) return false;
  return !overlapShows(ctx, stroke)
    || !coversTwice(strokeMesh(path, { ...stroke, trim: undefined }, flattenToleranceOf(ctx), spaces));
}

/** Draw what `window` shows of the ribbon, each range clipped to its own lengths. */
function drawRanges(
  ctx: DrawContext, prog: ShaderProgram, { geometry }: Pick<GLMeshHandle, 'geometry'>, window: ClipWindow, options: DrawOptions,
): void {
  for (const { firstIndex, indexCount, from, to } of window.ranges) {
    prog.set2f('u_trim', from, to);
    drawTriangles(ctx, prog, geometry, indexCount, { ...options, firstIndex });
  }
}

/** Mark on stencil bit 0 what the clipped ribbon and its ends cover. Returns the ends, uploaded. */
function markTrim(
  ctx: DrawContext, prog: ShaderProgram, body: Pick<GLMeshHandle, 'geometry'>, window: ClipWindow,
): GLMeshHandle | null {
  const mark = { stencil: trimMark(ctx.clipDepth), colorWrite: false };
  setProjAndModel(ctx, prog);
  drawRanges(ctx, prog, body, window, mark);
  if (!window.ends) return null;
  const ends = ctx.meshCache.uploadTransient(window.ends);
  setProjAndModel(ctx, ctx.pathFill);
  drawTriangles(ctx, ctx.pathFill, ends.geometry, ends.indexCount, mark);
  return ends;
}

/**
 * Mark on stencil bit 0 what the clipped ribbon and its ends cover, then
 * paint the untrimmed ribbon and the ends where it is marked, so a pixel
 * covered twice paints once. A kit program clears the mark as it paints; a
 * registered kind's may discard or leave marked pixels alone, so the mark is
 * cleared after it.
 */
function markAndCover(
  ctx: DrawContext, prog: ShaderProgram, ribbon: ClipRibbon, handle: GLMeshHandle, window: ClipWindow,
  paint: CommandPaint,
): void {
  const ends = markTrim(ctx, prog, handle, window);
  const cover = parityPaint(ctx.clipDepth);
  const painted = bindPathFillByKind(ctx, paint);
  if (painted === null) {
    endParityMask(ctx);
    return;
  }
  // A registered paint kind's program may read attributes the trim's slot would answer.
  const kit = drawnByKit(paint.kind);
  const body = kit ? handle : ctx.meshCache.uploadRecurring(coverMesh(ribbon));
  drawTriangles(ctx, painted, meshGeometryFor(ctx.gpu, body, painted), body.indexCount, { stencil: cover });
  if (ends) drawTriangles(ctx, painted, meshGeometryFor(ctx.gpu, ends, painted), ends.indexCount, { stencil: cover });
  if (!kit) endParityMask(ctx);
}

/**
 * `markAndCover` with a color per vertex. Only what the trim shows may color
 * a pixel, so the cover is the clipped ribbon again, by the program and the
 * geometry that marked it.
 */
function markAndCoverColored(
  ctx: DrawContext, prog: ShaderProgram, handle: GLMeshHandle, window: ClipWindow, paint: CommandPaint, colors: number[],
): void {
  const trim = prog.attribute('a_trim')!;
  const body = withVertexColors(ctx, prog, colors, handle, { location: trim, components: 3 });
  const ends = markTrim(ctx, prog, body, window);
  const stencil = parityPaint(ctx.clipDepth);
  const base = vertexColorBase(paint);
  const bind = (program: ShaderProgram): void => {
    setProjAndModel(ctx, program);
    setSolidPaintUniforms(ctx, program, base.color, base.opacity);
    setColorMatrixUniforms(ctx, program);
  };
  const vc = ctx.pathFillVColor;
  const colored = ends && withVertexColors(ctx, vc, colors, ends);
  const start = window.startIndexCount ?? 0;
  if (colored && start > 0) {
    bind(vc);
    drawTriangles(ctx, vc, colored.geometry, start, { stencil });
  }
  if (window.ranges.length > 0) {
    bind(prog);
    drawRanges(ctx, prog, body, window, { stencil });
  }
  releaseVertexColors(ctx, body);
  if (!colored || !ends) return;
  if (start < ends.indexCount) {
    bind(vc);
    drawTriangles(ctx, vc, colored.geometry, ends.indexCount - start, { stencil, firstIndex: start });
  }
  releaseVertexColors(ctx, colored);
}

/** The ribbon's mesh as an object of its own, uploaded without the trim's attribute. */
const coverMesh = createPart((ribbon: ClipRibbon): Mesh => ({ ...ribbon.mesh }));

const colorsOf = ({ vertexColors }: { vertexColors?: number[] }): number[] | undefined =>
  (vertexColors && vertexColors.length > 0 ? vertexColors : undefined);

/** Whether ground a stroke's ribbon covers twice could look other than ground it covers once: in any paint but a
 *  solid that reaches the target with alpha 1 under the group drawing now. */
export function overlapShows(ctx: DrawContext, stroke: { paint: Paint; vertexColors?: number[] }): boolean {
  const { paint } = stroke;
  if (colorsOf(stroke) || !isSolidPaint(paint)) return true;
  if (parseColor(paint.color)[3] * (paint.opacity ?? 1) < 1 || ctx.state.alpha < 1) return true;
  // Row-major 4x5: the alpha row must pass alpha through untouched.
  const m = ctx.state.colorMatrix;
  return !(m[15] === 0 && m[16] === 0 && m[17] === 0 && m[18] === 1 && m[19] === 0);
}

/** The length along the stroke's ribbon that covers a device pixel whichever way it runs, `device` being the device
 *  pixels to a CSS one along each axis. In a metric the ribbon is measured in CSS pixels but for its scale. */
export function trimSeam(m: ArrayLike<number>, inMetric: boolean, device: { readonly x: number; readonly y: number }): number {
  const det = Math.abs(m[0] * m[4] - m[1] * m[3]);
  const perPixel = inMetric ? Math.sqrt(det) * Math.min(device.x, device.y) : stretchOf(m, device.x, device.y).least;
  return perPixel > 0 ? 1 / perPixel : 0;
}
