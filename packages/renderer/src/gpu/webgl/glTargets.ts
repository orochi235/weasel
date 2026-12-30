/** Render targets on a WebGL2 context: framebuffers, the resolve out of a
 *  multisampled one, and reading ids back. */
import type { ResolveExtent } from '../resolveTarget';
import { mipChainTexels } from '../textureSize';
import type { GpuFilter, GpuRect, GpuTarget, GpuTargetDesc } from '../types';
import type { GlCache } from './glCache';
import { createTexture, deleteTexture, dropTextureMips, type GlTexture } from './glResources';

export interface GlTarget extends GpuTarget {
  /** `null` for a target made on a lost context, which draws nothing. */
  readonly fbo: WebGLFramebuffer | null;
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
): GlTexture | null {
  // Clamped, so a kernel reaching past the edge repeats the border instead of
  // wrapping the opposite side of the buffer into frame.
  // RGB8: blending reads its destination alpha as 1, and sampling its alpha as 1, after any draw, a `copy` or a
  // zero factor included, as an opaque canvas's, and after a write to it, which drops the alpha given.
  const texture = createTexture(gl, cache, 'rgba8', { min: filter, mag: filter, wrapS: 'clamp', wrapT: 'clamp' },
    { width: storageWidth, height: storageHeight, data: null }, opaque ? 'rgb8' : 'rgba8', true);
  if (!texture) return null;
  texture.width = width;
  texture.height = height;
  return texture;
}

/** What GL objects an allocation has made so far, so one that fails partway frees them all. */
interface Allocation {
  readonly textures: GlTexture[];
  readonly renderbuffers: WebGLRenderbuffer[];
  fbo: WebGLFramebuffer | null;
}

/** Run `allocate`, and where it throws free everything it recorded. */
function allocating<T>(gl: WebGL2RenderingContext, cache: GlCache, allocate: (made: Allocation) => T): T {
  const made: Allocation = { textures: [], renderbuffers: [], fbo: null };
  try {
    return allocate(made);
  } catch (err) {
    free(gl, cache, made);
    throw err;
  }
}

function free(gl: WebGL2RenderingContext, cache: GlCache, { textures, renderbuffers, fbo }: Allocation): void {
  if (fbo) {
    if (cache.framebuffer === fbo) cache.framebuffer = undefined;
    gl.deleteFramebuffer(fbo);
  }
  for (const texture of textures) deleteTexture(gl, cache, texture);
  for (const rb of renderbuffers) gl.deleteRenderbuffer(rb);
}

/** `handle`, recorded by `record`; `null` only on a lost context, whose target draws nothing. */
function created<T>(gl: WebGL2RenderingContext, name: string, handle: T | null, record: (handle: T) => void): T | null {
  if (handle) record(handle);
  else if (!gl.isContextLost?.()) throw new Error(`weasel: ${name} returned null`);
  return handle;
}

function framebuffer(gl: WebGL2RenderingContext, made: Allocation): WebGLFramebuffer | null {
  return created(gl, 'createFramebuffer', gl.createFramebuffer(), (fbo) => { made.fbo = fbo; });
}

/** Throw unless the framebuffer bound to `target` is complete, where the context can say. */
function checkComplete(gl: WebGL2RenderingContext, target: number): void {
  const status: number | undefined = gl.checkFramebufferStatus?.(target);
  if (typeof status === 'number' && status !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost?.()) {
    throw new Error('weasel: incomplete framebuffer (0x' + status.toString(16) + ')');
  }
}

function renderbuffer(
  gl: WebGL2RenderingContext, made: Allocation, format: number, samples: number, width: number, height: number,
): WebGLRenderbuffer | null {
  const rb = created(gl, 'createRenderbuffer', gl.createRenderbuffer(), (handle) => { made.renderbuffers.push(handle); });
  if (!rb) return null;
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
  return allocating(gl, cache, (made) => {
    const texture = (filter: GpuFilter, opaque?: boolean): GlTexture | null => {
      const t = emptyTexture(gl, cache, width, height, storageWidth, storageHeight, filter, opaque);
      if (t) made.textures.push(t);
      return t;
    };
    const color = chosen > 0 ? null : texture(desc.filter ?? 'nearest', desc.opaque);
    // Ids are not samples to blend between.
    const ids = desc.ids ? texture('nearest') : null;
    const colorRb = chosen > 0 ? renderbuffer(gl, made, gl.RGBA8, chosen, storageWidth, storageHeight) : null;
    const stencil = desc.stencil ? renderbuffer(gl, made, gl.DEPTH24_STENCIL8, chosen, storageWidth, storageHeight) : null;
    const samples = colorRb ? allocatedSamples(gl, colorRb, chosen) : chosen;
    const stencilSamples = stencil && chosen > 0 ? allocatedSamples(gl, stencil, chosen) : 1;
    const fbo = framebuffer(gl, made);
    const complete = fbo !== null && (color ?? colorRb) !== null && (!desc.ids || ids !== null) && (!desc.stencil || stencil !== null);
    if (complete) attach(gl, cache, fbo, { color: color ?? colorRb, stencil, ids });
    if (!complete || gl.isContextLost()) {
      free(gl, cache, made);
      return { kind: 'target', width, height, samples, fbo: null, color: null, ids: null,
        renderbuffers: [], resolved: null, bytes: 0 };
    }
    // The color and ids textures are counted with every mip level they hold.
    const perPixel = samples * 4 + (stencil ? stencilSamples * 4 : 0);
    return {
      kind: 'target', width, height, samples, fbo, color, ids, renderbuffers: made.renderbuffers, resolved: null,
      get bytes(): number { return storageWidth * storageHeight * (perPixel + (this.resolved ? 4 : 0)) + mipChainBytes(color) + mipChainBytes(ids); },
    };
  });
}

/** Give a new target's framebuffer its attachments, throwing where they leave it incomplete. */
function attach(
  gl: WebGL2RenderingContext, cache: GlCache, fbo: WebGLFramebuffer,
  { color, stencil, ids }: { color: GlTexture | WebGLRenderbuffer | null; stencil: WebGLRenderbuffer | null; ids: GlTexture | null },
): void {
  cache.bindFramebuffer(fbo);
  if (color && 'handle' in color) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color.handle, 0);
  else gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
  if (stencil) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, stencil);
  if (ids) {
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, ids.handle, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    cache.madeDrawBuffers(fbo, 'both');
  }
  try {
    checkComplete(gl, gl.FRAMEBUFFER);
  } finally {
    cache.bindFramebuffer(null);
  }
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

/** `target.resolved`, made and found complete where there is none yet; `null` on a lost context. */
function ensureResolved(gl: WebGL2RenderingContext, cache: GlCache, target: GlTarget): WebGLFramebuffer | null {
  if (target.resolved) return target.resolved.fbo;
  return allocating(gl, cache, (made) => {
    const color = renderbuffer(gl, made, gl.RGBA8, 0, Math.max(1, target.width), Math.max(1, target.height));
    const fbo = framebuffer(gl, made);
    if (!color || !fbo) return null;
    // Only the draw binding moves, which the cache's one belief cannot say.
    cache.framebuffer = undefined;
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo);
    gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    checkComplete(gl, gl.DRAW_FRAMEBUFFER);
    target.resolved = { fbo, color };
    return fbo;
  });
}

/** Whether `source`'s samples may resolve straight into `dest`. ANGLE's Metal backend resolves past the rect it is
 *  given, over a neighboring tile, so the whole source has to land where `dest`'s own edge clips the excess; and GL
 *  resolves samples only into storage of their own format, RGBA8. */
function resolvesDirectly(source: GlTarget, dest: GlTarget, { sx, sy, dx, dy, width, height }: ResolveExtent): boolean {
  return sx === 0 && sy === 0 && dx === 0 && dy === 0 && width === source.width && height === source.height
    && dest.width <= width && dest.height <= height && dest.color?.storage === 'rgba8';
}

/** Copy what `extent` names (`clipResolve`, never empty) of `source` into `dest`. A multisampled source's color is
 *  undefined afterwards. */
export function resolve(gl: WebGL2RenderingContext, cache: GlCache, source: GlTarget, dest: GlTarget, extent: ResolveExtent): void {
  if (!source.fbo || !dest.fbo) return;
  const { sx, sy, dx, dy, width, height } = extent;
  const indirect = source.samples > 0 && !resolvesDirectly(source, dest, extent);
  // Before anything else changes: it throws where the copy cannot be allocated, leaving the source's samples whole.
  const via = indirect ? ensureResolved(gl, cache, source) : null;
  if (indirect && !via) return;
  cache.withoutScissor(() => {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, source.fbo);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    if (via) {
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
  });
}

export function readIds(gl: WebGL2RenderingContext, cache: GlCache, target: GlTarget, rect: GpuRect): Uint8Array {
  const bytes = new Uint8Array(rect.width * rect.height * 4);
  if (!target.fbo || !target.ids) return bytes;
  cache.readingFrom(target.fbo, () => {
    gl.readBuffer(gl.COLOR_ATTACHMENT1);
    readRgba(gl, cache, rect, bytes);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
  });
  return bytes;
}

/** Read `rect` of the bound read buffer into `bytes`, under pack state another
 *  user of the context may have left set. */
export function readRgba(gl: WebGL2RenderingContext, cache: GlCache, rect: GpuRect, bytes: Uint8Array): void {
  cache.withCpuPixelPack(() => gl.readPixels(rect.x, rect.y, rect.width, rect.height, gl.RGBA, gl.UNSIGNED_BYTE, bytes));
}
