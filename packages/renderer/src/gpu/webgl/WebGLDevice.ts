import { checkResolveTarget, clipResolve } from '../resolveTarget';
import { normalizeScissor, scissorIsEmpty } from '../scissor';
import { drawIsEmpty, normalizeViewport } from '../viewport';
/** The GPU layer over a WebGL2 context. */
import { PREMULTIPLIED } from '../blend';
import { createPart } from '@weasel-js/registry';
import type {
  GpuBuffer, GpuBufferUsage, GpuDevice, GpuDrawState, GpuGeometry, GpuGeometryDesc, GpuLimits, GpuPassDesc,
  GpuProgram, GpuProgramOptions, GpuProgramSource, GpuRect, GpuSampling, GpuTarget, GpuTargetDesc, GpuTexture,
  GpuTextureData, GpuTextureFormat,
} from '../types';
import { warnOnce } from '../../warnOnce';
import { GlCache } from './glCache';
import { GlProgram, type GlProgramHost } from './GlProgram';
import * as res from './glResources';
import { createTarget, deleteTarget, readIds, readRgba, resolve, type GlTarget } from './glTargets';

export class WebGLDevice implements GpuDevice, GlProgramHost {
  readonly language = 'glsl' as const;
  readonly cache: GlCache;
  /** The target the open pass draws into; `null` the canvas. */
  private target: GlTarget | null = null;
  /** The scissor the pass draws under, as last set and as GL applies it (`normalizeScissor`). */
  private scissor: GpuRect | null = null;
  /** The viewport the pass draws under, as last set and as GL applies it (`normalizeViewport`); `null` before any pass
   *  set one. */
  private viewport: GpuRect | null = null;
  private drawnInto: readonly (res.GlTexture | null)[] = [];
  /** One transparent texel, sampled where a program has no texture it can sample, as WebGPU's dummy is. */
  private unset: res.GlTexture | null = null;
  private renderers = 0;
  private watchingRestore = false;
  private readonly onRestore = () => {
    this.parallel = completionStatusOf(this.gl);
    this.cache.forgetLimits();
  };

  readonly limits: GpuLimits;
  private parallel: number | null;

  constructor(readonly gl: WebGL2RenderingContext) {
    this.cache = new GlCache(gl);
    this.parallel = completionStatusOf(gl);
    // A restored context keeps this object but has every extension disabled again.
    this.watchRestore();
    const cache = this.cache;
    this.limits = {
      get maxAnisotropy(): number { return cache.anisotropy?.max ?? 1; },
      get maxTextureSize(): number | undefined {
        const reported: unknown = gl.getParameter(gl.MAX_TEXTURE_SIZE);
        return typeof reported === 'number' && reported > 0 ? reported : undefined;
      },
      get maxRenderTargetSize(): number | undefined {
        const texture = this.maxTextureSize;
        const stencil: unknown = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
        if (typeof stencil !== 'number' || stencil <= 0) return texture;
        return Math.min(texture ?? stencil, stencil);
      },
      // SAMPLES answers for the bound draw framebuffer: read the default one's, and put back whatever was bound.
      get samples(): number | undefined {
        const bound = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null | undefined;
        if (bound) gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
        const reported: unknown = gl.getParameter(gl.SAMPLES);
        if (bound) gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, bound);
        return typeof reported === 'number' ? reported : undefined;
      },
      get stencil(): boolean | undefined {
        // A stub that cannot answer is not a stencil-less context.
        const attrs = typeof gl.getContextAttributes === 'function' ? gl.getContextAttributes() : null;
        return attrs ? attrs.stencil : undefined;
      },
      get opaqueCanvas(): boolean {
        const attrs = typeof gl.getContextAttributes === 'function' ? gl.getContextAttributes() : null;
        return attrs?.alpha === false;
      },
    };
  }

  get completionStatus(): number | null {
    return this.parallel;
  }

  get compilesInBackground(): boolean {
    return this.parallel !== null;
  }

  isContextLost(): boolean {
    return this.gl.isContextLost() === true;
  }

  canvasResized(): void {}

  canvasSize(): { width: number; height: number } {
    return { width: this.gl.drawingBufferWidth, height: this.gl.drawingBufferHeight };
  }

  beginFrame(): void {
    const gl = this.gl;
    this.cache.reset();
    // A restored context keeps this object but not the texture.
    if (this.unset && !gl.isTexture(this.unset.handle)) this.unset = null;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.RASTERIZER_DISCARD);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.disable(gl.SAMPLE_COVERAGE);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.clearColor(0, 0, 0, 0);
    gl.clearStencil(0);
    gl.colorMask(true, true, true, true);
    gl.bindVertexArray(null);
    this.cache.resetAttributeConstants();
    this.cache.assume({ blend: PREMULTIPLIED, colorMask: true, vao: null });
  }

  use(program: GlProgram): void {
    this.cache.useProgram(program.handle);
  }

  preservingProgram(configure: () => void): void {
    this.cache.preservingProgram(configure);
  }

  createProgram(source: GpuProgramSource, options?: GpuProgramOptions): GpuProgram {
    if (!source.glsl) throw new Error('weasel: the WebGL renderer draws a program only from GLSL source');
    return new GlProgram(this, source.glsl.vert, source.glsl.frag, options);
  }

  deleteProgram(program: GpuProgram): void {
    const gl = program as GlProgram;
    this.cache.releaseProgram(gl.handle);
    gl.delete();
  }

  createBuffer<K extends GpuBuffer['kind']>(kind: K, init: number | ArrayBufferView, usage: GpuBufferUsage): GpuBuffer<K> {
    return res.createBuffer(this.gl, this.cache, kind, init, usage);
  }

  resizeBuffer(buffer: GpuBuffer, init: number | ArrayBufferView, usage: GpuBufferUsage): void {
    res.resizeBuffer(this.gl, this.cache, buffer as res.GlBuffer, init, usage);
  }

  writeBuffer(buffer: GpuBuffer, dstByteOffset: number, data: ArrayBufferView, srcOffset?: number, length?: number): void {
    res.writeBuffer(this.gl, this.cache, buffer as res.GlBuffer, dstByteOffset, data, srcOffset, length);
  }

  deleteBuffer(buffer: GpuBuffer): void {
    this.gl.deleteBuffer((buffer as res.GlBuffer).handle);
  }

  createGeometry(desc: GpuGeometryDesc): GpuGeometry {
    return res.createGeometry(this.gl, this.cache, desc);
  }

  deleteGeometry(geometry: GpuGeometry): void {
    res.deleteGeometry(this.gl, this.cache, geometry as res.GlGeometry);
  }

  createTexture(format: GpuTextureFormat, sampling: GpuSampling, data: GpuTextureData): GpuTexture {
    return res.createTexture(this.gl, this.cache, format, sampling, data);
  }

  writeTexture(texture: GpuTexture, data: GpuTextureData): void {
    res.writeTexture(this.gl, this.cache, texture as res.GlTexture, data);
  }

  writeSubTexture(texture: GpuTexture, x: number, y: number, width: number, height: number, data: ArrayBufferView): void {
    res.writeSubTexture(this.gl, this.cache, texture as res.GlTexture, x, y, width, height, data);
  }

  generateMipmaps(texture: GpuTexture): void {
    res.generateMipmaps(this.gl, this.cache, texture as res.GlTexture);
  }

  setSampling(texture: GpuTexture, sampling: Partial<GpuSampling>): void {
    res.setSampling(this.gl, this.cache, texture as res.GlTexture, sampling);
  }

  deleteTexture(texture: GpuTexture): void {
    res.deleteTexture(this.gl, this.cache, texture as res.GlTexture);
  }

  createTarget(desc: GpuTargetDesc): GpuTarget {
    return createTarget(this.gl, this.cache, desc);
  }

  deleteTarget(target: GpuTarget): void {
    deleteTarget(this.gl, this.cache, target as GlTarget);
  }

  restoreCanvasBinding({ viewport, scissor }: Pick<GpuPassDesc, 'viewport' | 'scissor'>): void {
    this.beginFrame();
    this.cache.bindFramebuffer(null);
    this.cache.setDrawBuffers(null, 'single');
    this.setViewport(viewport);
    this.scissor = normalizeScissor(scissor);
    this.cache.setScissor(this.scissor);
  }

  beginPass(desc: GpuPassDesc): void {
    const gl = this.gl;
    const cache = this.cache;
    const target = desc.target as GlTarget | null;
    this.target = target;
    this.drawnInto = target ? [target.color, target.ids] : [];
    if (target?.fbo === null) return;
    cache.bindFramebuffer(target ? target.fbo : null);
    if (target?.color) cache.unbindTexture(target.color.handle);
    if (target?.ids) cache.unbindTexture(target.ids.handle);
    this.setViewport(desc.viewport);
    this.scissor = normalizeScissor(desc.scissor);
    cache.setScissor(this.scissor);
    const clear = desc.clear;
    if (!clear || (!clear.color && !clear.stencil)) return;
    let bits = 0;
    if (clear.color) {
      const size = target ?? this.canvasSize();
      if (!scissorIsEmpty(this.scissor, size.width, size.height)) this.dropPassMips(true, true);
      cache.setColorMask(true);
      cache.setDrawBuffers(target?.fbo ?? null, target?.ids ? 'both' : 'single');
      bits |= gl.COLOR_BUFFER_BIT;
    }
    if (clear.stencil) {
      cache.setStencilMask(0xFF);
      bits |= gl.STENCIL_BUFFER_BIT;
    }
    gl.clear(bits);
  }

  /** Mark what the pass writes as holding a new level 0. */
  private dropPassMips(color: boolean, ids: boolean): void {
    const target = this.target;
    if (color && target?.color) res.dropTextureMips(this.gl, this.cache, target.color);
    if (ids && target?.ids) res.dropTextureMips(this.gl, this.cache, target.ids);
  }

  endPass(): void {
    this.target = null;
    this.drawnInto = [];
  }

  setViewport(rect: GpuRect): void {
    this.viewport = normalizeViewport(rect);
    this.cache.setViewport(this.viewport);
  }

  setScissor(rect: GpuRect | null): void {
    this.scissor = normalizeScissor(rect);
    this.cache.setScissor(this.scissor);
  }

  clearStencilBits(mask: number): void {
    if (this.target?.fbo === null) return;
    this.cache.bindFramebuffer(this.target ? this.target.fbo : null);
    this.cache.setStencilMask(mask);
    this.gl.clear(this.gl.STENCIL_BUFFER_BIT);
  }

  draw(state: GpuDrawState, geometry: GpuGeometry, count: number, firstIndex = 0, instances?: number): boolean {
    // A draw that can write no pixel changes nothing, its target's mipmaps included, as on WebGPU.
    if (count === 0 || instances === 0 || this.target?.fbo === null) return false;
    const size = this.target ?? this.canvasSize();
    if (this.viewport && drawIsEmpty(this.viewport, this.scissor, size.width, size.height)) return false;
    const gl = this.gl;
    const cache = this.cache;
    const program = state.program as GlProgram;
    const writes = program.drawWrites(state);
    cache.useProgram(program.handle);
    cache.setBlend(state.blend);
    const target = this.target;
    // A new target inside the pass binds another framebuffer.
    cache.bindFramebuffer(target ? target.fbo : null);
    // Only what the program outputs is left enabled: GL refuses or leaves undefined a buffer it has no output for.
    if (target?.ids && (writes.color || writes.ids)) {
      cache.setColorMask(true);
      cache.setDrawBuffers(target.fbo, !writes.ids ? 'color' : writes.color ? 'both' : 'ids');
    } else {
      cache.setColorMask(writes.color);
      if (writes.color) cache.setDrawBuffers(target?.fbo ?? null, 'single');
    }
    this.dropPassMips(writes.color, writes.ids);
    cache.setStencil(state.stencil);
    const geom = geometry as res.GlGeometry;
    cache.bindVertexArray(geom.vao);
    // A texture the pass draws into reads as unset, rather than a feedback loop GL drops the draw for.
    cache.bindTextures(program.textures as readonly (res.GlTexture | null)[], this.drawnInto, this.unsetTexture);
    const type = res.indexType(gl, geom.indexFormat);
    const offset = firstIndex * (geom.indexFormat === 'uint16' ? 2 : 4);
    if (instances === undefined) gl.drawElements(gl.TRIANGLES, count, type, offset);
    else gl.drawElementsInstanced(gl.TRIANGLES, count, type, offset, instances);
    return true;
  }

  /** One more renderer draws through this device; its `dispose` is the release. */
  retain(): void {
    if (!this.watchingRestore) {
      this.onRestore();
      this.watchRestore();
    }
    this.renderers++;
  }

  private watchRestore(): void {
    const canvas = this.gl.canvas as Partial<EventTarget> | undefined;
    canvas?.addEventListener?.('webglcontextrestored', this.onRestore);
    this.watchingRestore = true;
  }

  dispose(): void {
    if (--this.renderers > 0) return;
    this.renderers = 0;
    const canvas = this.gl.canvas as Partial<EventTarget> | undefined;
    canvas?.removeEventListener?.('webglcontextrestored', this.onRestore);
    this.watchingRestore = false;
    if (this.unset) res.deleteTexture(this.gl, this.cache, this.unset);
    this.unset = null;
  }

  private readonly unsetTexture = (): WebGLTexture => {
    this.unset ??= res.createTexture(this.gl, this.cache, 'rgba8',
      { min: 'nearest', mag: 'nearest', wrapS: 'clamp', wrapT: 'clamp' }, { width: 1, height: 1, data: new Uint8Array(4) });
    return this.unset.handle;
  };

  resolve(source: GpuTarget, dest: GpuTarget, width: number, height: number, x: number, y: number): void {
    checkResolveTarget(source, dest);
    const extent = clipResolve(source, dest, width, height, x, y);
    // A copy of no pixel touches nothing, and so leaves the destination's mipmaps valid.
    if (!extent) return;
    resolve(this.gl, this.cache, source as GlTarget, dest as GlTarget, extent);
  }

  readIds(target: GpuTarget, rect: GpuRect): Promise<Uint8Array> {
    return Promise.resolve(this.readIdsSync(target, rect));
  }

  readonly readIdsSync = (target: GpuTarget, rect: GpuRect): Uint8Array =>
    readIds(this.gl, this.cache, target as GlTarget, rect);

  readCanvas(rect: GpuRect): Promise<Uint8Array> {
    return Promise.resolve(this.readCanvasSync(rect));
  }

  readonly readCanvasSync = (rect: GpuRect): Uint8Array => {
    const gl = this.gl;
    // A stub that cannot answer is taken to preserve its buffer.
    if (typeof gl.getContextAttributes === 'function' && gl.getContextAttributes()?.preserveDrawingBuffer === false) {
      warnOnce('webgl-read-unpreserved', 'weasel: this WebGL context was made without `preserveDrawingBuffer`, so reading '
        + 'the canvas once the browser has shown the frame answers transparent black; make it with '
        + '`CANVAS_CONTEXT_ATTRIBUTES` from `@weasel-js/core`.');
    }
    const bytes = new Uint8Array(rect.width * rect.height * 4);
    this.cache.readingFrom(null, () => {
      gl.readBuffer(gl.BACK);
      readRgba(gl, this.cache, rect, bytes);
    });
    return bytes;
  };
}

/** `KHR_parallel_shader_compile`'s `COMPLETION_STATUS_KHR`, enabling the extension, or `null` where `gl` lacks it. */
function completionStatusOf(gl: WebGL2RenderingContext): number | null {
  // A stub that cannot answer compiles in the foreground.
  const parallel = typeof gl.getExtension === 'function'
    ? gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null
    : null;
  return typeof parallel?.COMPLETION_STATUS_KHR === 'number' ? parallel.COMPLETION_STATUS_KHR : null;
}

/** The one device over `gl`: renderers sharing a context share what it
 *  believes the context holds. */
export const webglDevice = createPart((gl: WebGL2RenderingContext): WebGLDevice => new WebGLDevice(gl));
