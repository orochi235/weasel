/**
 * What the WebGL backend believes the context holds, so a draw sends only the
 * state that differs from the last. `undefined` is unknown: `reset` forgets it
 * all at the start of a frame, because another user of a shared context may
 * have changed anything between frames.
 */
import type { BlendFactor, BlendFactors } from '../../effects/compositeOp';
import type { GpuRect, GpuStencilState } from '../types';

type DrawBuffers = 'both' | 'color' | 'ids';

export class GlCache {
  program: WebGLProgram | null | undefined;
  private vao: WebGLVertexArrayObject | null | undefined;
  framebuffer: WebGLFramebuffer | null | undefined;
  private blendOn: boolean | undefined;
  private blendSrc: BlendFactor | undefined;
  private blendDst: BlendFactor | undefined;
  private colorMask: boolean | undefined;
  private stencilOn: boolean | undefined;
  private stencilCompare: string | undefined;
  private stencilRef: number | undefined;
  private stencilRead: number | undefined;
  private stencilWrite: number | undefined;
  private stencilPass: string | undefined;
  private viewport: GpuRect | undefined;
  private scissorOn: boolean | undefined;
  private scissor: GpuRect | undefined;
  private activeUnit: number | undefined;
  private readonly units: (WebGLTexture | null | undefined)[] = [];
  /** Units whose sampler object has been unbound this frame: one another user of the context leaves
   *  bound overrides the texture's own filter and wrap. */
  private readonly samplerFree: boolean[] = [];
  private drawBuffers = new WeakMap<WebGLFramebuffer, DrawBuffers | 'single'>();
  private canvasDrawBufferKnown = false;

  /** `MAX_TEXTURE_SIZE`, read at the first upload: `undefined` where it is unread, `null` where the context reports
   *  nothing usable. */
  private attributeLimit: number | undefined;
  private textureLimit: number | null | undefined;
  private anisotropyInfo: { parameter: number; max: number } | null | undefined;

  get anisotropy(): { parameter: number; max: number } | null {
    if (this.anisotropyInfo === undefined) {
      const ext = this.gl.getExtension('EXT_texture_filter_anisotropic');
      const max: unknown = ext && this.gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
      this.anisotropyInfo = ext && typeof max === 'number' && max > 1
        ? { parameter: ext.TEXTURE_MAX_ANISOTROPY_EXT, max } : null;
    }
    return this.anisotropyInfo;
  }

  constructor(private readonly gl: WebGL2RenderingContext) {}

  get maxTextureSize(): number | null {
    if (this.textureLimit === undefined) {
      const reported: unknown = this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE);
      this.textureLimit = typeof reported === 'number' && reported > 0 ? reported : null;
    }
    return this.textureLimit;
  }

  resetAttributeConstants(): void {
    const gl = this.gl;
    if (this.attributeLimit === undefined) {
      const limit: unknown = gl.getParameter(gl.MAX_VERTEX_ATTRIBS);
      this.attributeLimit = typeof limit === 'number' ? limit : 0;
    }
    for (let i = 0; i < this.attributeLimit; i++) gl.vertexAttrib4f(i, 0, 0, 0, 1);
  }

  /** Forget the context's limits, which a restored context may report differently. */
  forgetLimits(): void {
    this.attributeLimit = undefined;
    this.textureLimit = undefined;
    this.anisotropyInfo = undefined;
  }

  reset(): void {
    this.drawBuffers = new WeakMap();
    this.canvasDrawBufferKnown = false;
    this.program = undefined;
    this.vao = undefined;
    this.framebuffer = undefined;
    this.blendOn = this.blendSrc = this.blendDst = undefined;
    this.colorMask = undefined;
    this.stencilOn = this.stencilCompare = this.stencilRef = this.stencilRead = undefined;
    this.stencilWrite = this.stencilPass = undefined;
    this.viewport = this.scissor = this.scissorOn = undefined;
    this.activeUnit = undefined;
    this.units.length = 0;
    this.samplerFree.length = 0;
  }

  /** What the device's frame-start state has just set. */
  assume(state: { blend: BlendFactors; colorMask: boolean; vao: null }): void {
    this.blendOn = true;
    this.blendSrc = state.blend.source;
    this.blendDst = state.blend.destination;
    this.colorMask = state.colorMask;
    this.vao = state.vao;
  }

  useProgram(program: WebGLProgram | null): void {
    if (this.program === program) return;
    this.gl.useProgram(program);
    this.program = program;
  }

  releaseProgram(program: WebGLProgram | null): void {
    if (this.program === program) this.program = undefined;
    if (program && this.gl.getParameter(this.gl.CURRENT_PROGRAM) === program) {
      this.gl.useProgram(null);
      this.program = null;
    }
  }

  bindVertexArray(vao: WebGLVertexArrayObject | null): void {
    if (this.vao === vao) return;
    this.gl.bindVertexArray(vao);
    this.vao = vao;
  }

  forgetVertexArray(vao: WebGLVertexArrayObject): void {
    if (this.vao === vao) this.vao = undefined;
  }

  bindFramebuffer(fbo: WebGLFramebuffer | null): void {
    if (this.framebuffer === fbo) return;
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, fbo);
    this.framebuffer = fbo;
  }

  /** Run `read` with `fbo` bound for reading, then put back the read binding it found. It may come between frames,
   *  so it trusts nothing the cache holds, and it leaves the draw binding, which may be another user's, alone. */
  readingFrom(fbo: WebGLFramebuffer | null, read: () => void): void {
    const gl = this.gl;
    const bound = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null | undefined;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbo);
    try {
      read();
    } finally {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, bound ?? null);
    }
  }

  setBlend(blend: BlendFactors | null): void {
    const gl = this.gl;
    if (blend === null) {
      if (this.blendOn !== false) gl.disable(gl.BLEND);
      this.blendOn = false;
      return;
    }
    if (this.blendOn !== true) gl.enable(gl.BLEND);
    this.blendOn = true;
    if (this.blendSrc !== blend.source || this.blendDst !== blend.destination) {
      gl.blendFunc(glFactor(gl, blend.source), glFactor(gl, blend.destination));
      this.blendSrc = blend.source;
      this.blendDst = blend.destination;
    }
  }

  setColorMask(on: boolean): void {
    if (this.colorMask === on) return;
    this.gl.colorMask(on, on, on, on);
    this.colorMask = on;
  }

  setDrawBuffers(fbo: WebGLFramebuffer | null, want: DrawBuffers | 'single'): void {
    const gl = this.gl;
    if (fbo === null) {
      if (!this.canvasDrawBufferKnown) gl.drawBuffers([gl.BACK]);
      this.canvasDrawBufferKnown = true;
      return;
    }
    if (this.drawBuffers.get(fbo) === want) return;
    this.drawBuffers.set(fbo, want);
    if (want === 'single') {
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      return;
    }
    const color = want === 'ids' ? gl.NONE : gl.COLOR_ATTACHMENT0;
    const ids = want === 'color' ? gl.NONE : gl.COLOR_ATTACHMENT1;
    gl.drawBuffers([color, ids]);
  }

  /** Record what a framebuffer was made with. */
  madeDrawBuffers(fbo: WebGLFramebuffer, have: DrawBuffers): void {
    this.drawBuffers.set(fbo, have);
  }

  setStencil(stencil: GpuStencilState | null): void {
    const gl = this.gl;
    if (stencil === null) {
      if (this.stencilOn !== false) gl.disable(gl.STENCIL_TEST);
      this.stencilOn = false;
      return;
    }
    if (this.stencilOn !== true) gl.enable(gl.STENCIL_TEST);
    this.stencilOn = true;
    const { compare, ref, readMask, writeMask, pass } = stencil;
    if (this.stencilCompare !== compare || this.stencilRef !== ref || this.stencilRead !== readMask) {
      gl.stencilFunc(compare === 'always' ? gl.ALWAYS : gl.EQUAL, ref, readMask);
      this.stencilCompare = compare;
      this.stencilRef = ref;
      this.stencilRead = readMask;
    }
    if (this.stencilPass !== pass) {
      gl.stencilOp(gl.KEEP, gl.KEEP, glStencilOp(gl, pass));
      this.stencilPass = pass;
    }
    this.setStencilMask(writeMask);
  }

  setStencilMask(mask: number): void {
    if (this.stencilWrite === mask) return;
    this.gl.stencilMask(mask);
    this.stencilWrite = mask;
  }

  setViewport(rect: GpuRect): void {
    const v = this.viewport;
    if (v && v.x === rect.x && v.y === rect.y && v.width === rect.width && v.height === rect.height) return;
    this.gl.viewport(rect.x, rect.y, rect.width, rect.height);
    this.viewport = { ...rect };
  }

  setScissor(rect: GpuRect | null): void {
    const gl = this.gl;
    if (rect === null) {
      if (this.scissorOn !== false) gl.disable(gl.SCISSOR_TEST);
      this.scissorOn = false;
      return;
    }
    const s = this.scissor;
    if (!(s && s.x === rect.x && s.y === rect.y && s.width === rect.width && s.height === rect.height)) {
      gl.scissor(rect.x, rect.y, rect.width, rect.height);
      this.scissor = { ...rect };
    }
    if (this.scissorOn !== true) gl.enable(gl.SCISSOR_TEST);
    this.scissorOn = true;
  }

  withoutScissor(blit: () => void): void {
    const gl = this.gl;
    const enabled = gl.isEnabled(gl.SCISSOR_TEST) === true;
    gl.disable(gl.SCISSOR_TEST);
    try {
      blit();
    } finally {
      if (enabled) gl.enable(gl.SCISSOR_TEST);
      this.scissorOn = enabled;
      this.scissor = undefined;
    }
  }

  withIndexBuffer(buffer: WebGLBuffer, write: () => void): void {
    const gl = this.gl;
    const vao = gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null;
    gl.bindVertexArray(null);
    const bound = gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING) as WebGLBuffer | null;
    try {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
      write();
    } finally {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bound ?? null);
      gl.bindVertexArray(vao ?? null);
      this.vao = undefined;
    }
  }

  preservingProgram(configure: () => void): void {
    const gl = this.gl;
    const current = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram | null;
    this.program = undefined;
    try {
      configure();
    } finally {
      gl.useProgram(current ?? null);
      this.program = undefined;
    }
  }

  withCpuPixelPack(read: () => void): void {
    const gl = this.gl;
    const buffer = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING) as WebGLBuffer | null;
    const stores = [[gl.PACK_ALIGNMENT, 4], [gl.PACK_ROW_LENGTH, 0], [gl.PACK_SKIP_ROWS, 0], [gl.PACK_SKIP_PIXELS, 0]] as const;
    const previous = stores.map(([name, fallback]) => {
      const value: unknown = gl.getParameter(name);
      return [name, typeof value === 'number' ? value : fallback] as const;
    });
    try {
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      for (const [name, value] of stores) gl.pixelStorei(name, value);
      read();
    } finally {
      for (const [name, value] of previous) gl.pixelStorei(name, value);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer ?? null);
    }
  }

  /** Bind `textures` to units 0.., each only where the unit holds another. A unit with no texture, a deleted
   *  one, or one of `drawnInto` gets `unset()`, made before any unit is bound. */
  bindTextures(
    textures: readonly ({ readonly handle: WebGLTexture; readonly deleted: boolean } | null)[],
    drawnInto: readonly ({ readonly handle: WebGLTexture } | null)[],
    unset: () => WebGLTexture,
  ): void {
    const gl = this.gl;
    const sampleable = (t: (typeof textures)[number]) => t !== null && !t.deleted && !drawnInto.includes(t);
    const placeholder = textures.every(sampleable) ? null : unset();
    for (let unit = 0; unit < textures.length; unit++) {
      const t = textures[unit];
      const tex = sampleable(t) ? t!.handle : placeholder;
      if (!this.samplerFree[unit]) {
        gl.bindSampler(unit, null);
        this.samplerFree[unit] = true;
      }
      if (this.units[unit] === tex) continue;
      this.activate(unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      this.units[unit] = tex;
    }
  }

  /** Run `fn` with `tex` bound to the active unit, and leave that unit empty. */
  withTexture(tex: WebGLTexture, fn: () => void): void {
    const gl = this.gl;
    if (this.activeUnit === undefined) this.activate(0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    try {
      fn();
    } finally {
      gl.bindTexture(gl.TEXTURE_2D, null);
      this.units[this.activeUnit!] = null;
    }
  }

  /** Empty every unit holding `tex`: a texture a pass draws into must not be
   *  sampled by it. */
  unbindTexture(tex: WebGLTexture): void {
    for (let unit = 0; unit < this.units.length; unit++) {
      if (this.units[unit] !== tex) continue;
      this.activate(unit);
      this.gl.bindTexture(this.gl.TEXTURE_2D, null);
      this.units[unit] = null;
    }
  }

  forgetTexture(tex: WebGLTexture): void {
    for (let unit = 0; unit < this.units.length; unit++) if (this.units[unit] === tex) this.units[unit] = undefined;
  }

  private activate(unit: number): void {
    if (this.activeUnit === unit) return;
    this.gl.activeTexture(this.gl.TEXTURE0 + unit);
    this.activeUnit = unit;
  }
}

function glFactor(gl: WebGL2RenderingContext, factor: BlendFactor): number {
  switch (factor) {
    case 'zero': return gl.ZERO;
    case 'one': return gl.ONE;
    case 'source-alpha': return gl.SRC_ALPHA;
    case 'one-minus-source-alpha': return gl.ONE_MINUS_SRC_ALPHA;
    case 'destination-alpha': return gl.DST_ALPHA;
    case 'one-minus-destination-alpha': return gl.ONE_MINUS_DST_ALPHA;
  }
}

function glStencilOp(gl: WebGL2RenderingContext, op: GpuStencilState['pass']): number {
  switch (op) {
    case 'keep': return gl.KEEP;
    case 'replace': return gl.REPLACE;
    case 'invert': return gl.INVERT;
    case 'zero': return gl.ZERO;
  }
}
