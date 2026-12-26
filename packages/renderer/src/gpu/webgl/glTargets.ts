/** Render targets on a WebGL2 context: framebuffers, the resolve out of a
 *  multisampled one, and reading ids back. */
import type { ResolveExtent } from '../resolveTarget';
import { mipChainTexels } from '../textureSize';
import type { GpuFilter, GpuRect, GpuTarget, GpuTargetDesc } from '../types';
import type { GlCache } from './glCache';
import { createTexture, deleteTexture, dropTextureMips, type GlTexture } from './glResources';

export interface GlTarget extends GpuTarget {
  readonly fbo: WebGLFramebuffer;
  readonly color: GlTexture | null;
  readonly ids: GlTexture | null;
  /** The color of a multisampled target, and the stencil of any. */
  readonly renderbuffers: readonly WebGLRenderbuffer[];
  /** A single-sampled copy a multisampled target resolves through: a blit out
   *  of one may not move what it copies. Made the first time one is needed. */
  resolved: { fbo: WebGLFramebuffer; color: WebGLRenderbuffer } | null;
}

/** An attachment of a `width × height` target, allocated `storageWidth × storageHeight` (at least 1 each) and
 *  reporting the target's own size. */
function emptyTexture(
  gl: WebGL2RenderingContext, cache: GlCache, width: number, height: number, storageWidth: number, storageHeight: number,
  filter: GpuFilter, opaque = false,
): GlTexture {
  // Clamped, so a kernel reaching past the edge repeats the border instead of
  // wrapping the opposite side of the buffer into frame.
  const texture = createTexture(gl, cache, 'rgba8', { min: filter, mag: filter, wrapS: 'clamp', wrapT: 'clamp' },
    { width: storageWidth, height: storageHeight, data: null });
  // RGB8: blending reads its destination alpha as 1, and sampling its alpha as 1, after any draw, a `copy` or a
  // zero factor included, as an opaque canvas's. An attachment takes no upload, so its RGBA8 `format` misleads no one.
  if (opaque) {
    cache.withTexture(texture.handle, () => gl.texImage2D(
      gl.TEXTURE_2D, 0, gl.RGB8, storageWidth, storageHeight, 0, gl.RGB, gl.UNSIGNED_BYTE, null));
  }
  texture.attachment = true;
  texture.width = width;
  texture.height = height;
  return texture;
}

function renderbuffer(gl: WebGL2RenderingContext, format: number, samples: number, width: number, height: number): WebGLRenderbuffer {
  const rb = gl.createRenderbuffer()!;
  gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
  if (samples > 0) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, width, height);
  else gl.renderbufferStorage(gl.RENDERBUFFER, format, width, height);
  gl.bindRenderbuffer(gl.RENDERBUFFER, null);
  return rb;
}

function supportedSamples(gl: WebGL2RenderingContext, requested: number, stencil: boolean): number {
  if (!requested) return 0;
  const color: Int32Array | null | undefined = gl.getInternalformatParameter?.(gl.RENDERBUFFER, gl.RGBA8, gl.SAMPLES);
  const depth: Int32Array | null | undefined = stencil
    ? gl.getInternalformatParameter?.(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, gl.SAMPLES)
    : undefined;
  if (!color || (stencil && !depth)) return requested;
  let largest = 0;
  let closest = Infinity;
  for (const count of color) {
    if (depth && !depth.includes(count)) continue;
    largest = Math.max(largest, count);
    if (count >= requested) closest = Math.min(closest, count);
  }
  return closest === Infinity ? largest : closest;
}

/** The samples `buffer` was given for `requested`, which GL may round up; `requested` where it does not say, as on a
 *  lost context. */
function allocatedSamples(gl: WebGL2RenderingContext, buffer: WebGLRenderbuffer, requested: number): number {
  gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
  const count: unknown = gl.getRenderbufferParameter?.(gl.RENDERBUFFER, gl.RENDERBUFFER_SAMPLES);
  gl.bindRenderbuffer(gl.RENDERBUFFER, null);
  return typeof count === 'number' && count > 0 ? count : requested;
}

/** The bytes an RGBA8 texture's levels take. */
function mipChainBytes(texture: GlTexture | null): number {
  return texture ? mipChainTexels(texture.storageWidth, texture.storageHeight, texture.mipLevels) * 4 : 0;
}

/**
 * An FBO does not inherit the default framebuffer's stencil: one without its
 * own renders even-odd paths with their holes filled and clips that do not
 * clip, with no GL error. So a target asked for one gets a DEPTH24_STENCIL8
 * attachment.
 */
export function createTarget(gl: WebGL2RenderingContext, cache: GlCache, desc: GpuTargetDesc): GlTarget {
  const { width, height } = desc;
  const storageWidth = width === 0 ? 1 : width;
  const storageHeight = height === 0 ? 1 : height;
  const requested = (desc.samples ?? 0) > 1 ? desc.samples! : 0;
  if (requested > 0 && desc.ids) throw new Error('weasel: a multisampled target cannot have ids: its two color attachments would differ in sample count');
  if (requested > 0 && desc.opaque) throw new Error('weasel: an opaque target is single-sampled');
  const chosen = supportedSamples(gl, requested, desc.stencil === true);
  const color = chosen > 0 ? null : emptyTexture(gl, cache, width, height, storageWidth, storageHeight, desc.filter ?? 'nearest', desc.opaque);
  // Ids are not samples to blend between.
  const ids = desc.ids ? emptyTexture(gl, cache, width, height, storageWidth, storageHeight, 'nearest') : null;
  const renderbuffers: WebGLRenderbuffer[] = [];
  const colorRb = chosen > 0 ? renderbuffer(gl, gl.RGBA8, chosen, storageWidth, storageHeight) : null;
  if (colorRb) renderbuffers.push(colorRb);
  const stencil = desc.stencil ? renderbuffer(gl, gl.DEPTH24_STENCIL8, chosen, storageWidth, storageHeight) : null;
  if (stencil) renderbuffers.push(stencil);
  const samples = colorRb ? allocatedSamples(gl, colorRb, chosen) : 0;
  const stencilSamples = stencil && chosen > 0 ? allocatedSamples(gl, stencil, chosen) : 1;

  const fbo = gl.createFramebuffer()!;
  cache.bindFramebuffer(fbo);
  if (color) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color.handle, 0);
  else gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, colorRb);
  if (stencil) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, stencil);
  if (ids) {
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, ids.handle, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    cache.madeDrawBuffers(fbo, 'both');
  }
  const status: number | undefined = gl.checkFramebufferStatus?.(gl.FRAMEBUFFER);
  cache.bindFramebuffer(null);
  // The color and ids textures are counted with every mip level they hold.
  const perPixel = samples * 4 + (stencil ? stencilSamples * 4 : 0);
  const target: GlTarget = {
    kind: 'target', width, height, samples, fbo, color, ids, renderbuffers, resolved: null,
    get bytes() { return storageWidth * storageHeight * (perPixel + (this.resolved ? 4 : 0)) + mipChainBytes(color) + mipChainBytes(ids); },
  };
  if (typeof status === 'number' && status !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost?.()) {
    deleteTarget(gl, cache, target);
    throw new Error('weasel: incomplete framebuffer (0x' + status.toString(16) + ')');
  }
  return target;
}

export function deleteTarget(gl: WebGL2RenderingContext, cache: GlCache, target: GlTarget): void {
  if (cache.framebuffer === target.fbo) cache.framebuffer = undefined;
  gl.deleteFramebuffer(target.fbo);
  if (target.color) deleteTexture(gl, cache, target.color);
  if (target.ids) deleteTexture(gl, cache, target.ids);
  for (const rb of target.renderbuffers) gl.deleteRenderbuffer(rb);
  if (target.resolved) {
    gl.deleteFramebuffer(target.resolved.fbo);
    gl.deleteRenderbuffer(target.resolved.color);
  }
}

function ensureResolved(gl: WebGL2RenderingContext, target: GlTarget): WebGLFramebuffer {
  if (target.resolved) return target.resolved.fbo;
  const color = renderbuffer(gl, gl.RGBA8, 0, Math.max(1, target.width), Math.max(1, target.height));
  const fbo = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo);
  gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
  target.resolved = { fbo, color };
  return fbo;
}

/** Copy what `extent` names (`clipResolve`, never empty) of `source` into `dest`. A multisampled source's color is
 *  undefined afterwards. */
export function resolve(gl: WebGL2RenderingContext, cache: GlCache, source: GlTarget, dest: GlTarget, extent: ResolveExtent): void {
  const { sx, sy, dx, dy, width, height } = extent;
  const scissor = cache.scissorRect();
  cache.setScissor(null);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, source.fbo);
  gl.readBuffer(gl.COLOR_ATTACHMENT0);
  // ANGLE's Metal backend resolves more of a multisampled buffer than the
  // rect asked for, over a neighboring tile: only a whole-buffer resolve
  // lands straight in the surface.
  if (source.samples > 0 && (dx !== 0 || dy !== 0 || sx !== 0 || sy !== 0 || width !== source.width || height !== source.height)) {
    const via = ensureResolved(gl, source);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, via);
    gl.blitFramebuffer(sx, sy, sx + width, sy + height, sx, sy, sx + width, sy + height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, via);
  }
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dest.fbo);
  // A blit writes every enabled draw buffer, so an id target's ids too.
  cache.setDrawBuffers(dest.fbo, dest.ids ? 'color' : 'single');
  gl.blitFramebuffer(sx, sy, sx + width, sy + height, dx, dy, dx + width, dy + height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  // Says the source is done with, as a tile-based GPU wants to hear. SwiftShader needs it: resolving one buffer again
  // and again into textures drawn before, it leaves some of them transparent.
  if (source.samples > 0) {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, source.fbo);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]);
  }
  if (dest.color) dropTextureMips(gl, cache, dest.color);
  // Both bindings changed under the cache's single one.
  cache.framebuffer = undefined;
  if (scissor) cache.setScissor(scissor);
}

export function readIds(gl: WebGL2RenderingContext, cache: GlCache, target: GlTarget, rect: GpuRect): Uint8Array {
  const bytes = new Uint8Array(rect.width * rect.height * 4);
  if (!target.ids) return bytes;
  cache.bindFramebuffer(target.fbo, true);
  gl.readBuffer(gl.COLOR_ATTACHMENT1);
  readRgba(gl, rect, bytes);
  gl.readBuffer(gl.COLOR_ATTACHMENT0);
  return bytes;
}

/** Read `rect` of the bound read buffer into `bytes`, under pack state another
 *  user of the context may have left set. */
export function readRgba(gl: WebGL2RenderingContext, rect: GpuRect, bytes: Uint8Array): void {
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  gl.pixelStorei(gl.PACK_ALIGNMENT, 4);
  gl.pixelStorei(gl.PACK_ROW_LENGTH, 0);
  gl.pixelStorei(gl.PACK_SKIP_ROWS, 0);
  gl.pixelStorei(gl.PACK_SKIP_PIXELS, 0);
  gl.readPixels(rect.x, rect.y, rect.width, rect.height, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
}
