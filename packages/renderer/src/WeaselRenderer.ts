import type { ShaderProgram } from './shaders/ShaderProgram';
import type { GpuDevice } from './gpu/types';
import { openWebGL } from './gpu/webgl/openWebGL';
import { openWebGPU } from './gpu/webgpu/openWebGPU';
import { onDeviceLost } from './gpu/webgpu/deviceLoss';
import { resetBakeBudget, DEFAULT_BAKE_BUDGET } from '@weasel-js/font';
import { PaintScratch } from './paintScratch';
import type { ImageMinification } from './cache/GLImageCache';
import { GroupState } from './state/GroupState';
import type { DrawCommand } from './DrawCommand';
import { inCssPixels, toleranceStamp, type FlattenTolerance } from './draw/flattenTolerance';
import type { GlMat3, Rect } from '@weasel-js/geom';
import { OUTLINE_MIN_SCREEN_PX, type DrawContext } from './draw';
import { drawInPass, drawStream, now } from './drawStream';
import { drawIdFrame } from './draw/idRender';
import { readPixels, readPixelsSync } from './readPixels';
import { createIdComposite } from './draw/idComposite';
import type { ShaderProgramHandle } from './shaders/registerProgram';
import { CustomPrograms, type FramePrograms } from './shaders/CustomPrograms';
import { bindablePrograms, type ProgramKey } from './shaders/kindPrograms';
import { paintDrawKindRegistry } from './paintKinds';
import { EffectTargets } from './effects/EffectTargets';
import { RetainedSurfaces } from './retain/RetainedSurfaces';
import { TileTextures } from './retain/TileTextures';
import { BakedTiles, type RendererTiles } from './retain/bakeTile';
import { ContextResources, startFrame } from './contextResources';
import { deviceScaleFor, finestScale } from './deviceScale';
import { watchContextLoss, type ContextLossWatch } from './contextLoss';
import { canvasPassFor, deviceRectFor, sizeCanvas, type CanvasPass } from './targetRect';
import { beginPatternFrame, endPatternFrame } from './patterns/resolveSpec';
import { windowProjection } from './draw/effects';
import { retainStampFor } from './retain/retainStamp';
import {
  DEFAULT_RETAIN_BUDGET, type IdBuffer, type RenderIdsOptions, type RenderOptions, type RenderSpanStats,
  type RenderStats, type RenderTarget, type RendererBackend, type WeaselRendererOptions,
} from './rendererTypes';

const NO_RETAINED = { composited: 0, redrawn: 0, declined: 0, bytes: 0 } as const;

/**
 * The renderer: takes a list of draw commands and paints them, through the
 * GPU layer (`gpu/`) over WebGL 2 or WebGPU.
 *
 * It knows nothing about the scene — commands are the whole interface, which
 * is what lets layers, HUD widgets and overlays all draw through the same
 * pipeline. GPU resources (meshes, textures, gradient ramps) are cached across
 * frames and keyed by identity, so re-issuing the same command is cheap.
 */
export class WeaselRenderer {
  private readonly gpu: GpuDevice;
  private stats: RenderStats = { drawCalls: 0, ms: 0, spans: [], retained: NO_RETAINED };
  private readonly res: ContextResources;
  private readonly programs: CustomPrograms;
  private readonly groupState = new GroupState();
  private widthCss: number;
  private heightCss: number;
  /** The density asked for, which `density` is less than where the device cannot draw a canvas that large. */
  private askedDpr: number;
  private density: number;
  private canvas: HTMLCanvasElement | OffscreenCanvas | null = null;
  /** Null on WebGPU, whose device is asked instead. */
  private loss: ContextLossWatch | null = null;
  private target: RenderTarget | null = null;
  /** Offscreen buffers for group effects. Allocates nothing until a group
   *  with effects asks, so a canvas without them pays no memory. */
  private readonly effectTargets: EffectTargets;
  private readonly retained: RetainedSurfaces;
  private readonly tileTextures: TileTextures;
  private readonly paintScratch: PaintScratch;
  private imageMinification: ImageMinification;
  private flattenTolerance?: FlattenTolerance;
  private readonly bakeBudget: number;
  private readonly textOutlineMinScreenSize: number;
  /** True after `dispose()`. A disposed renderer ignores further `render()`
   *  calls and `registerProgram()` calls. */
  private disposed = false;
  /** Stops hearing a WebGPU device's loss; null on WebGL, whose loss `loss` hears. */
  private unwatchDevice: (() => void) | null = null;

  constructor(opts: WeaselRendererOptions) {
    const { device, lossTarget } = opts.gpu ? { ...openWebGPU(opts.gpu), lossTarget: null } : openWebGL(opts);
    this.gpu = device;
    try {
      this.effectTargets = new EffectTargets(this.gpu);
      this.programs = new CustomPrograms(this.gpu, () => this.isContextLost());
      this.retained = new RetainedSurfaces(this.gpu, opts.retainBudget ?? DEFAULT_RETAIN_BUDGET,
        (id) => this.res.textureCache.shownUnder(id));
      this.tileTextures = new TileTextures(this.gpu);
      this.tiles = new BakedTiles(this.tileTextures, this.gpu, () => !this.disposed && !this.isContextLost(),
        () => {
          this.beginFrame();
          this.res.beginBake();
          this.effectTargets.beginBake();
        },
        (renderTarget, view, dpr) => ({ ...this.frameContext(this.programs.current(), view, undefined, undefined, { renderTarget, fragOrigin: [0, 0] }),
          flattenTolerance: inCssPixels(this.flattenTolerance, dpr) }),
        () => {
          this.res.endBake();
          this.effectTargets.endBake();
        },
        () => this.gpu.restoreCanvasBinding?.(this.canvasPass()), () => this.programs.current());
      this.paintScratch = new PaintScratch(this.gpu);

      // Bits 0-7 are load-bearing: bit 0 for even-odd fills and stenciled
      // strokes, bits 1-7 for clip depth (`renderer/draw.ts`). Without a stencil
      // buffer both render wrong rather than not at all, so refuse the context
      // instead of painting a plausible lie. A stub that cannot answer is not a
      // stencil-less context — only an explicit `false` is.
      if (this.gpu.limits.stencil === false) {
        throw new Error(
          'WeaselRenderer: the supplied WebGL2 context has no stencil buffer. '
          + 'Create it with { stencil: true } — clips and even-odd fills need one.',
        );
      }

      this.widthCss = opts.width;
      this.heightCss = opts.height;
      this.askedDpr = this.density = opts.dpr;
      this.imageMinification = opts.imageMinification ?? 'auto';
      this.flattenTolerance = opts.flattenTolerance;
      this.bakeBudget = opts.bakeBudget ?? DEFAULT_BAKE_BUDGET;
      this.textOutlineMinScreenSize = opts.textOutlineMinScreenSize ?? OUTLINE_MIN_SCREEN_PX;

      this.canvas = opts.gpu?.canvas ?? opts.canvas ?? null;
      this.fitCanvas();
      this.gpu.beginFrame();

      const res = new ContextResources(this.gpu, this.imageMinification);
      this.res = res;
      res.registerParts(this, this.groupState);
      // Last: a constructor that throws (a lost context fails the compile above) must leave no listener to rebuild it.
      // A context lost before this was built sent its loss event to no one.
      const onLost = () => this.onContextLost();
      this.loss = watchContextLoss(opts.gpu ? null : this.canvas ?? lossTarget, () => this.onContextRestored(), !opts.gpu && this.gpu.isContextLost(), onLost);
      this.unwatchDevice = opts.gpu ? onDeviceLost(opts.gpu.device, onLost) : null;
    } catch (error) {
      device.dispose?.();
      throw error;
    }
  }

  /**
   * Start compiling a consumer-registered shader program on this renderer.
   *
   * Optional: a program compiles on the first frame that draws with it. Call
   * this after the module-level `registerProgram()` to pay for the compile
   * before that frame. Missing registrations or source for the active backend throw
   * immediately. On WebGL a compilation failure throws `ShaderCompileError`. On
   * WebGPU this call only starts the compile, and a failure is logged when the
   * GPU reports it; use {@link registerProgramAsync} to catch it on either backend.
   *
   * During WebGL context loss, compilation waits for restoration. A lost WebGPU device rejects registration.
   * A source replaced in the module-level registry (`replace: true`) recompiles on the next frame.
   */
  registerProgram(handle: ShaderProgramHandle): void {
    // A disposed renderer must not compile programs into the cleared registry.
    if (this.disposed) return;
    this.programs.register(handle.id);
  }

  /**
   * {@link registerProgram}, resolving once the program has compiled: rejects with the `ShaderCompileError` of a
   * failed compile on either backend, and with the error `registerProgram` throws for a missing registration or
   * source. A replacement for a program already drawn resolves only once the GPU has accepted it in every state the
   * program it replaces draws in, and rejects with the GPU's refusal of any, the replaced program still drawing; on
   * WebGPU that wait needs no frame drawn, and a first registration resolves on the shader module alone, as its
   * pipelines are made by the draws that need them. A replacement superseded or released while waiting resolves. A
   * disposed renderer resolves at once and compiles nothing. During WebGL context loss the promise stays pending
   * until restoration compiles the shader, its source is released or superseded, or the renderer is disposed.
   */
  async registerProgramAsync(handle: ShaderProgramHandle): Promise<void> {
    if (this.disposed) return;
    this.programs.register(handle.id);
    await this.programs.settled(handle.id);
  }

  /**
   * Compile every program the paint kind `kind` draws with, those in its `programs` and those its `registeredPrograms`
   * lists, resolving and rejecting as {@link registerProgramAsync} does. Optional, as `registerProgram` is. Rejects for a
   * kind that is not registered: await `warmPaintKinds` first for one that loads on first use.
   */
  async registerPaintKindPrograms(kind: string): Promise<void> {
    if (this.disposed) return;
    const entry = paintDrawKindRegistry.get(kind);
    if (!entry) throw new Error(`WeaselRenderer.registerPaintKindPrograms: paint kind "${kind}" is not registered.`);
    const keys = bindablePrograms(entry);
    for (const key of keys) this.programs.register(key);
    await Promise.all(keys.map((key) => this.programs.settled(key)));
  }

  /** Size the canvas this renderer owns, and take the density it got. */
  private fitCanvas(): void {
    this.density = this.canvas
      ? sizeCanvas(this.canvas, this.gpu, this.widthCss, this.heightCss, this.askedDpr) : this.askedDpr;
  }

  /** Device pixels to the CSS pixel, as this renderer draws: the `dpr` it was given, or less where its canvas would
   *  pass the largest size the device can draw, so that the whole picture shows. Build what depends on the density,
   *  such as a layer's `dims.dpr`, from this. */
  get dpr(): number { return this.density; }

  private deviceRect(): Rect {
    return deviceRectFor(this.target, this.widthCss, this.heightCss, this.density);
  }

  private canvasPass(): CanvasPass {
    return canvasPassFor(this.deviceRect(), this.target, this.gpu);
  }

  /** Confine this renderer to a rect of its drawing buffer. `null` removes the offset and the scissor: it draws at its
   *  own `width` and `height`, which only `resize()` changes, from the buffer's bottom left (the canvas's top left too
   *  where the two are one size), and its clear covers the whole buffer. Takes effect from the next `render()`.
   *
   *  What this renderer drew outside the rect before stays, on WebGPU as on a preserved WebGL buffer, until a resize.
   *  On WebGPU it presents its whole buffer each frame, so what anything else drew on the canvas, outside the rect as
   *  well, is replaced: share a canvas only on WebGL. */
  setTarget(target: RenderTarget | null): void {
    this.target = target;
  }

  getTarget(): RenderTarget | null { return this.target; }

  /** Whether the backend reports a loss or WebGL restoration is still pending. */
  isContextLost(): boolean { return this.loss?.lost === true || this.res.isLost || this.gpu.isContextLost(); }

  /** The GPU API this renderer draws with. */
  get backend(): RendererBackend { return this.gpu.language === 'wgsl' ? 'webgpu' : 'webgl2'; }

  /** At a loss, on either backend: every texture and target the pools hold died with it, so they are forgotten
   *  now, and a tile holder sees `tiles.generation` move without waiting for a restore WebGPU never sends. */
  private onContextLost(): void {
    this.res.contextLost();
    this.programs.contextLost();
    this.releasePools();
  }

  private onContextRestored(): void {
    // A size set while the context was lost was fitted to no limit.
    if (!this.disposed) this.fitCanvas();
    this.gpu.beginFrame();
    // Every target and texture the pool held died with the context. `releaseAll` deletes handles that are already gone, which is a
    // no-op, and drops the bookkeeping that would otherwise hand a dead FBO to
    // the next group with effects.
    this.releasePools();
    try {
      this.res.restore();
    } finally {
      if (!this.res.isLost && !this.disposed) this.programs.restore();
    }
  }

  /** Free every GPU resource this renderer created and detach its
   *  context-loss listeners. Idempotent. A WebGL context is left alone, so a
   *  caller-owned context can host renderer after renderer without
   *  accumulating anything. A WebGPU canvas context is unconfigured, even one
   *  passed in `gpu.context`, and must be configured again before any other
   *  use; a new renderer on it does that itself.
   *
   *  A disposed renderer ignores further `render()`, `registerProgram()` and `setImageMinification()`
   *  calls. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.loss?.detach();
    this.unwatchDevice?.();
    try {
      this.res.dispose();
    } finally {
      this.programs.dispose();
      this.releasePools();
      this.gpu.dispose?.();
    }
  }

  private releasePools(): void {
    this.effectTargets.releaseAll();
    this.retained.releaseAll();
    this.tileTextures.releaseAll();
    this.paintScratch.release();
  }

  /** Build and render a frame in one callback so its image reads belong to this renderer's frame. */
  withImageReads<T>(buildAndRender: () => T): T {
    return this.res.imageCache.withImageReads(buildAndRender);
  }

  /**
   * Draw one frame.
   *
   * `viewMatrix` is the frame's world→screen transform. Pass it whenever the
   * frame has a view, even though every command carries its own transform in
   * the stream. Without it, paint in `units: 'world'` of any kind is measured
   * in screen space, and a retained group holding such paint cannot follow a
   * pan and is drawn again each frame the view moves. Only a caller with no
   * view at all calls `render(commands)` alone.
   */
  render(commands: DrawCommand[], viewMatrix?: GlMat3, opts?: RenderOptions): void {
    if (this.disposed || this.isContextLost()) return;
    this.res.imageCache.beginFrame();
    const previousFrame = beginPatternFrame();
    try {
      this.res.imageCache.withFrameReads(() => this.renderFrame(commands, viewMatrix, opts));
    } finally {
      endPatternFrame(previousFrame);
    }
  }

  private renderFrame(commands: DrawCommand[], viewMatrix?: GlMat3, opts?: RenderOptions): void {
    const t0 = now();
    const counters = { drawCalls: 0 };
    const spanStats: RenderSpanStats[] = [];
    const gpu = this.gpu;
    this.beginFrame();
    this.retained.beginFrame(retainStampFor([this.programs.epoch, this.tileTextures.released, ...toleranceStamp(this.flattenTolerance),
      this.widthCss, this.heightCss, this.density, this.imageMinification]));
    // The effect buffer a frame that threw was drawing into, and whichever
    // offscreen buffer it had bound, are still out on loan.
    this.effectTargets.reclaim();
    gpu.beginFrame();
    const canvas = this.canvasPass();
    // Every stencil bit cleared, whatever the previous frame's clips left.
    gpu.beginPass(this.target?.clear !== false ? { ...canvas, clear: { color: true, stencil: true } } : canvas);
    const own = canvas.viewport;
    const ctx = this.frameContext(this.programs.forRender(), viewMatrix, opts?.screen, counters, {
      retained: this.retained, renderTarget: null, fragOrigin: canvas.fragOrigin ?? [own.x, own.y], canvasPass: canvas,
    });
    if (canvas.window && own.width > 0 && own.height > 0) {
      const device = this.deviceRect();
      ctx.canvasWindow = canvas.window;
      ctx.projection = windowProjection(canvas.window, deviceScaleFor(device.width, device.height, this.widthCss, this.heightCss));
    }
    const onProgramUnavailable = opts?.onProgramUnavailable;
    const failed = onProgramUnavailable ? new Set<ProgramKey>() : undefined;
    if (failed) {
      const ensure = ctx.ensureProgram!;
      ctx.ensureProgram = (key) => {
        const program = ensure(key);
        if (!program) failed.add(key);
        return program;
      };
    }
    const retained = this.retained;
    try {
      drawInPass(gpu, canvas, () => {
        if (own.width > 0 && own.height > 0) drawStream(ctx, commands, opts?.spans ?? [], spanStats, counters);
      });
    } finally {
      this.res.meshCache.freeTransient();
      this.res.textLayers.endFrame();
      retained.endFrame();
    }
    this.stats = {
      spans: spanStats, drawCalls: counters.drawCalls, ms: now() - t0,
      retained: {
        composited: retained.composited, redrawn: retained.redrawn,
        declined: retained.declined, bytes: retained.bytes,
      },
    };
    if (failed && onProgramUnavailable) {
      for (const key of failed) {
        if (typeof key === 'string') onProgramUnavailable(key);
        else onProgramUnavailable(key.id, key.kind);
      }
    }
  }

  /**
   * Draw `commands` as `render` would, into a buffer of the renderer's own
   * rather than the canvas, and read back which `GroupDrawCommand.pickId`
   * each device pixel ends up carrying. The canvas, `lastFrameStats` and
   * retained surfaces are left as they were: a retained group is drawn
   * straight through.
   *
   * The canvas's own frame cannot carry the ids beside its color: the default
   * framebuffer takes one color attachment, and the canvas's is multisampled,
   * which averages an id at every edge. So this is a second frame, culled to
   * `rect`, and asking about one pixel draws only what can reach it.
   *
   * An empty buffer where the context is lost or the renderer disposed.
   * Throws on WebGPU, which reads ids back only through `renderIdsAsync`.
   */
  renderIds(commands: DrawCommand[], viewMatrix?: GlMat3, opts: RenderIdsOptions = {}): IdBuffer {
    return this.idFrame(commands, viewMatrix, opts, true) as IdBuffer;
  }

  /** `renderIds`, its buffer read back asynchronously: on WebGL as well as
   *  WebGPU, where it is the only form. */
  renderIdsAsync(commands: DrawCommand[], viewMatrix?: GlMat3, opts: RenderIdsOptions = {}): Promise<IdBuffer> {
    try {
      return Promise.resolve(this.idFrame(commands, viewMatrix, opts, false));
    } catch (err) {
      return Promise.reject(err);
    }
  }

  /** The canvas's pixels in `rect`, device px from its top-left, as the last
   *  frame left them: RGBA, premultiplied, rows top-down. On a WebGL context the
   *  caller made without `preserveDrawingBuffer: true` that holds only until the
   *  browser presents the frame, and a later read can answer transparent black;
   *  core's `CANVAS_CONTEXT_ATTRIBUTES` preserves it, as a context the renderer
   *  opens itself does. */
  readPixels(rect: Rect): Promise<Uint8Array> { return readPixels(this.gpu, rect); }

  /** `readPixels` answered at once. Throws on WebGPU, which reads back only through `readPixels`. */
  readPixelsSync(rect: Rect): Uint8Array { return readPixelsSync(this.gpu, rect); }

  private idFrame(commands: DrawCommand[], viewMatrix: GlMat3 | undefined, opts: RenderIdsOptions, sync: boolean): IdBuffer | Promise<IdBuffer> {
    if (this.disposed || this.isContextLost()) return { x: 0, y: 0, width: 0, height: 0, data: new Uint32Array(0) };
    const device = this.deviceRect();
    this.beginFrame(opts.drawnPrograms !== true);
    const gpu = this.gpu;
    gpu.beginFrame();
    const res = this.res;
    res.idComposite ??= createIdComposite(gpu);
    const programs = opts.drawnPrograms === true ? this.programs.lastRendered() : this.programs.current();
    const spec = {
      ...opts, drawnProgramSource: programs.drawnProgramSource, width: device.width, height: device.height, dpr: this.density,
      scaleX: device.width / this.widthCss, scaleY: device.height / this.heightCss,
    };
    this.effectTargets.reclaim('id');
    res.imageCache.beginOffscreen();
    try {
      return drawIdFrame(gpu, this.effectTargets, res.idComposite, spec, commands, (renderTarget, ids, culled) => drawStream(
        this.frameContext(programs, viewMatrix, opts.screen, undefined, { renderTarget, fragOrigin: [0, 0], ids }), culled, [], [], { drawCalls: 0 }), sync);
    } finally {
      res.imageCache.endOffscreen();
      // A throw must not leave a shared context bound to a target back in the pool.
      res.meshCache.freeTransient();
      res.textLayers.endIdFrame();
      gpu.restoreCanvasBinding?.(this.canvasPass());
    }
  }

  /** What every frame does before it draws: see `startFrame`. `refreshPrograms` false leaves the compiled
   *  programs as they are. */
  private beginFrame(refreshPrograms = true): void {
    this.paintScratch.beginFrame();
    resetBakeBudget(this.bakeBudget);
    startFrame(this.res, this.programs, this.groupState, refreshPrograms);
  }

  /** The draw context of one frame; `target` says where it draws. */
  private frameContext(
    programs: FramePrograms, viewMatrix: GlMat3 | undefined, screenMatrix: GlMat3 | undefined,
    stats: { drawCalls: number } | undefined,
    target: Pick<DrawContext, 'renderTarget' | 'fragOrigin' | 'retained' | 'ids' | 'canvasPass'>,
  ): DrawContext {
    const device = this.deviceRect();
    return this.res.drawContext({
      ...programs,
      ensureProgram: (key) => (this.disposed ? null : programs.ensureProgram(key)),
      state: this.groupState,
      widthCss: this.widthCss,
      heightCss: this.heightCss,
      clipDepth: 0,
      clipStack: [],
      flattenTolerance: inCssPixels(this.flattenTolerance,
        finestScale(deviceScaleFor(device.width, device.height, this.widthCss, this.heightCss), this.density)),
      textOutlineMinScreenSize: this.textOutlineMinScreenSize,
      viewMatrix, screenMatrix,
      effectTargets: this.effectTargets,
      paintScratch: this.paintScratch,
      deviceWidth: device.width,
      deviceHeight: device.height,
      tiles: this.tileTextures,
      stats,
      ...target,
    });
  }

  /** Tiles baked for `TileDrawCommand`s: see `RendererTiles`. */
  readonly tiles: RendererTiles;

  /** What the last `render()` cost: GPU draw calls issued and CPU milliseconds
   *  spent issuing them, in total and per requested span. GPU time is not
   *  measured; the GPU runs asynchronously. */
  lastFrameStats(): RenderStats {
    return this.stats;
  }

  /**
   * Whether every program started compiling has finished, asked without
   * waiting: on WebGL, whether every program has compiled and linked; on
   * WebGPU, whether the GPU has answered for every shader module and pipeline
   * started. A frame drawn sooner waits for the compile only on WebGL. On
   * WebGPU it does not wait: a draw whose pipeline is still unsettled goes in a
   * submit of its own, and one the GPU then refuses is missing from the frame.
   * Await {@link registerProgramAsync} to know a program draws.
   */
  programsReady(): boolean { return this.res.programsReady() && this.programs.programsReady(); }

  /** Change `flattenTolerance` after construction; `undefined` restores the default. */
  setFlattenTolerance(tolerance: FlattenTolerance | undefined): void {
    this.flattenTolerance = tolerance;
  }

  /** Change `retainBudget` after construction; `undefined` restores the default. */
  setRetainBudget(bytes: number | undefined): void {
    this.retained.setBudget(bytes ?? DEFAULT_RETAIN_BUDGET);
  }

  /** Change `imageMinification` after construction; `undefined` restores the
   *  default. A change frees every image texture, and each re-uploads when next drawn. */
  setImageMinification(mode: ImageMinification | undefined): void {
    const next = mode ?? 'auto';
    if (this.disposed || next === this.imageMinification) return;
    this.imageMinification = next;
    this.res.setImageMinification(next);
  }

  resize(dims: { width: number; height: number; dpr: number }): void {
    if (this.disposed) return;
    this.widthCss = dims.width;
    this.heightCss = dims.height;
    this.askedDpr = dims.dpr;
    this.fitCanvas();
  }

  /** @internal */ _gpu(): GpuDevice { return this.gpu; }
  /** @internal */ _pathFill(): ShaderProgram { return this.res.pathFill.get(); }
  /** @internal */ _pathFillVColor(): ShaderProgram { return this.res.pathFillVColor.get(); }
  /** @internal */ _batchFill(): ShaderProgram { return this.res.batchFill; }
  /** @internal */ _gradFill(): ShaderProgram { return this.res.gradFill.get(); }
  /** @internal */ _patternFill(): ShaderProgram { return this.res.patternFill.get(); }
  /** @internal */ _widthCss(): number { return this.widthCss; }
  /** @internal */ _heightCss(): number { return this.heightCss; }
  /** @internal */ _dpr(): number { return this.density; }
}
