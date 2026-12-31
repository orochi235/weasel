import { mat3, type Rect } from '@weasel-js/geom';
import type { ShaderUniform } from '../shaders/registerProgram';
import type { ShaderProgram } from '../shaders/ShaderProgram';
import type { GpuTexture } from '../gpu/types';
import type { DrawContext } from './drawContext';
import { drawTriangles, type DrawOptions } from './drawTriangles';
import { quadGeometry } from './quad';
import { setColorMatrixUniforms } from './uniforms';
import { resetOmittedUniforms, setUniforms } from './customShader';
import { scaleXOf, scaleYOf, type DeviceScale } from '../deviceScale';
import { setKitColor } from '../shaders/kitColor';
import { IDENTITY_COLOR_MATRIX } from '../state/GroupState';

/** End an offscreen pass and resume the one `ctx.renderTarget` names, or
 *  the canvas's. */
export function returnToRenderTarget(ctx: DrawContext): void {
  const gpu = ctx.gpu;
  gpu.endPass();
  const pass = ctx.renderTarget ? ctx.renderTarget.pass : ctx.canvasPass;
  if (pass) gpu.beginPass(pass);
}

/** How a full-screen pass is drawn beyond its source. */
export interface QuadPass {
  readonly uniforms?: Record<string, ShaderUniform>;
  readonly composite?: { alpha: number; colorMatrix: Float32Array };
  readonly programId?: string;
  readonly windowOrigin?: readonly [number, number];
  readonly draw?: DrawOptions;
  readonly sourceUv?: readonly [number, number, number, number];
}

/** One pass: the kit quad, `u_source` sampling `texture`, and whatever else
 *  the caller supplies. */
export function drawFullscreenQuad(
  ctx: DrawContext, program: ShaderProgram, texture: GpuTexture, width: number, height: number,
  pass: QuadPass = {},
): boolean {
  const geometry = quadGeometry(ctx, program);
  if (!geometry) return false;
  resetOmittedUniforms(ctx, program, pass.uniforms, pass.composite ? 'composite' : 'effect');
  program.setTexture('u_source', texture);
  program.set2f('u_resolution', width, height);
  program.set2f('u_texel', 1 / width, 1 / height);
  program.set2f('u_windowOrigin', pass.windowOrigin?.[0] ?? 0, pass.windowOrigin?.[1] ?? 0);
  if (pass.windowOrigin) program.set2f('u_canvasSize', ctx.deviceWidth ?? width, ctx.deviceHeight ?? height);
  // A pass maps its own colors: the wrap a custom program drawn as a shader command was given stays at identity.
  setKitColor(program, 1, IDENTITY_COLOR_MATRIX);

  const { composite } = pass;
  if (composite) {
    program.set4f('u_sourceUv', ...(pass.sourceUv ?? IDENTITY_UV));
    program.set1f('u_alpha', composite.alpha);
    setColorMatrixUniforms(ctx, program, composite.colorMatrix);
  }

  if (pass.uniforms) setUniforms(ctx, program, pass.programId ?? 'effect', pass.uniforms);

  return drawTriangles(ctx, program, geometry, 6, pass.draw);
}

const IDENTITY_UV = [1, 1, 0, 0] as const;

/** Draw `texture` over `rect` of the drawing buffer, device pixels, into the
 *  target `ctx.renderTarget` names, then put that target's viewport back. */
export function compositeOver(
  ctx: DrawContext, program: ShaderProgram, texture: GpuTexture, rect: Rect,
  composite: { alpha: number; colorMatrix: Float32Array }, draw?: DrawOptions, source: Rect = rect,
): void {
  const height = ctx.deviceHeight!;
  const target = ctx.renderTarget ?? null;
  const [ox, oy] = (target ? target.fragOrigin : ctx.fragOrigin) ?? [0, 0];
  const gpu = ctx.gpu;
  const viewport = { x: ox + rect.x, y: oy + height - rect.y - rect.height, width: rect.width, height: rect.height };
  const sourceUv = source === rect ? undefined : [
    rect.width / source.width, rect.height / source.height,
    (rect.x - source.x) / source.width, (rect.y - source.y) / source.height,
  ] as const;
  const pass = target ? target.pass : ctx.canvasPass;
  const bounds = pass?.viewport;
  const clip = bounds && !pass?.scissor && (viewport.x < bounds.x || viewport.y < bounds.y
    || viewport.x + viewport.width > bounds.x + bounds.width || viewport.y + viewport.height > bounds.y + bounds.height);
  if (clip) gpu.setScissor(bounds);
  try {
    gpu.setViewport(viewport);
    drawFullscreenQuad(ctx, program, texture, source.width, source.height, { composite, draw, sourceUv });
  } finally {
    if (bounds) gpu.setViewport(bounds);
    if (clip) gpu.setScissor(null);
  }
}

/** Screen→clip aimed at `rect`, device pixels, of a buffer `scale` device
 *  pixels to the CSS pixel. */
export function windowProjection(rect: Rect, scale: DeviceScale): Float32Array {
  const sx = scaleXOf(scale), sy = scaleYOf(scale);
  const toClip = mat3.screenToClip(rect.width / sx, rect.height / sy);
  return mat3.toUniform(mat3.translated(toClip, -rect.x / sx, -rect.y / sy));
}

/** Whether `rect` lies inside a `width × height` drawing buffer. */
export function insideBuffer(rect: Rect, width: number, height: number): boolean {
  return rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= width && rect.y + rect.height <= height;
}
