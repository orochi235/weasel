import { textureRegistry } from './textures/registerTexture';
import type { CustomPrograms } from './shaders/CustomPrograms';
import type { GroupState } from './state/GroupState';
import { createPaintResources, type OwnedPaintResources } from './paintResources';
import type { ShaderProgram } from './shaders/ShaderProgram';
import type { GpuBuffer, GpuDevice, GpuTexture } from './gpu/types';
import {
  LazyProgram, PATH_FILL_SPEC, PATH_FILL_VCOLOR_SPEC, GRAD_FILL_SPEC, PATTERN_FILL_SPEC, GLYPH_PAINT_SPECS,
  BatchVariantPrograms, createBatchFill, GLYPH_LAYER_SPECS, FIRST_FRAME_SPECS,
} from './shaders/builtinPrograms';
import { TextLayers } from './draw/textLayer';
import { GLMeshCache } from './cache/GLMeshCache';
import { GLTextureCache } from './cache/GLTextureCache';
import { GLImageCache, type ImageMinification } from './cache/GLImageCache';
import { GradientRampAtlas } from './cache/GradientRampAtlas';
import type { DrawContext, GlyphPaintKind } from './draw';
import { registerRendererParts } from './rendererParts';
import { DrawBatch } from './drawBatch';
import { QUAD_VERTICES, QUAD_INDICES } from './shaders/customPrelude';
import { createWhiteTexture } from './cache/whiteTexture';
import { deleteQuadGeometry } from './draw/quad';

/**
 * The GPU state a renderer draws with that dies with its context: the
 * built-in programs, the mesh, texture, image and gradient caches, the batch,
 * and the shared quad and white texel. A restored context rebuilds all of it
 * (`restore`); `dispose` frees all of it.
 */
export class ContextResources {
  private readonly gpu: GpuDevice;
  /** Built on the first frame that draws with each, so a one-shot render of
   *  plain shapes builds the batch program alone. */
  readonly pathFill: LazyProgram;
  readonly pathFillVColor: LazyProgram;
  /** Null while the context is lost, as `batch` is. */
  private batchProgram: ShaderProgram | null = null;
  readonly batchVariants: BatchVariantPrograms;
  readonly gradFill: LazyProgram;
  readonly patternFill: LazyProgram;
  /** Compiled on first use: only atlas text under a texture paint needs one. */
  readonly glyphPaintPrograms: Record<GlyphPaintKind, LazyProgram>;
  /** The text layer's point build and area build, compiled on first use. */
  readonly glyphLayerPrograms: readonly [LazyProgram, LazyProgram];
  textLayers: TextLayers;
  /** The program an id frame hands a group's ids back with; built by the first. */
  idComposite: ShaderProgram | null = null;
  meshCache: GLMeshCache;
  textureCache: GLTextureCache;
  imageCache: GLImageCache;
  gradRamps: GradientRampAtlas;
  quad: { vertices: GpuBuffer<'vertex'>; indices: GpuBuffer<'index'> } | null = null;
  private batch: DrawBatch | null = null;
  /** 1x1 white, so a batch flush sampling no image still samples something —
   *  see `shaders/batchFill.ts`. */
  whiteTexture: GpuTexture | null = null;
  /** What registered paint kinds hang their GPU state on. One per context
   *  generation: a restore releases it and opens the next. */
  paintResources: OwnedPaintResources = createPaintResources();
  /** From a context loss until its restore. */
  private lost = false;
  private disposed = false;
  private imageMinification: ImageMinification;

  get batchFill(): ShaderProgram { return held(this.batchProgram); }
  get drawBatch(): DrawBatch { return held(this.batch); }

  registerParts(renderer: object, groupState: GroupState): void {
    const res = this;
    registerRendererParts(renderer, () => ({
      get drawBatch() { return res.drawBatch; }, batchVariants: this.batchVariants, meshCache: this.meshCache,
      textureCache: this.textureCache, imageCache: this.imageCache, gradRamps: this.gradRamps,
      drawContext: (frame) => this.drawContext(frame),
      groupState,
    }));
  }

  drawContext(frame: Omit<DrawContext, keyof ReturnType<ContextResources['drawResources']>>): DrawContext {
    return Object.assign(this.drawResources(), frame);
  }

  private drawResources() {
    const res = this;
    const { pathFill, pathFillVColor, gradFill, patternFill, glyphPaintPrograms, glyphLayerPrograms } = res;
    return {
      gpu: this.gpu,
      get pathFill() { return pathFill.get(); },
      get pathFillVColor() { return pathFillVColor.get(); },
      batchFill: res.batchFill,
      batchVariants: res.batchVariants,
      get gradFill() { return gradFill.get(); },
      get patternFill() { return patternFill.get(); },
      meshCache: res.meshCache,
      textureCache: res.textureCache,
      imageCache: res.imageCache,
      gradRamps: res.gradRamps,
      glyphPaintProgram: (kind: GlyphPaintKind) => glyphPaintPrograms[kind].get(),
      glyphLayerProgram: (area: boolean) => glyphLayerPrograms[Number(area)].get(),
      textLayers: res.textLayers,
      quad: res.quad,
      drawBatch: res.drawBatch,
      whiteTexture: res.whiteTexture,
      paintResources: res.paintResources,
    };
  }

  constructor(gpu: GpuDevice, imageMinification: ImageMinification) {
    this.gpu = gpu;
    this.imageMinification = imageMinification;
    try {
      this.pathFill = new LazyProgram(gpu, PATH_FILL_SPEC);
      this.pathFillVColor = new LazyProgram(gpu, PATH_FILL_VCOLOR_SPEC);
      this.gradFill = new LazyProgram(gpu, GRAD_FILL_SPEC);
      this.patternFill = new LazyProgram(gpu, PATTERN_FILL_SPEC);
      this.batchVariants = new BatchVariantPrograms(gpu);
      this.batchProgram = createBatchFill(gpu);
      const glyph = (kind: GlyphPaintKind) => new LazyProgram(gpu, GLYPH_PAINT_SPECS[kind]);
      this.glyphPaintPrograms = { pattern: glyph('pattern'), gradient: glyph('gradient'), texture: glyph('texture') };
      this.glyphLayerPrograms = [new LazyProgram(gpu, GLYPH_LAYER_SPECS[0]), new LazyProgram(gpu, GLYPH_LAYER_SPECS[1])];
      this.textLayers = new TextLayers(gpu);

      this.meshCache = new GLMeshCache(gpu);
      this.textureCache = new GLTextureCache(gpu, (source, size) => this.imageCache.noteDrawn(source, size));
      this.imageCache = new GLImageCache(gpu, imageMinification);
      this.gradRamps = new GradientRampAtlas(gpu);
      this.uploadQuadGeometry();
      this.batch = new DrawBatch(gpu, this.batchFill);
      this.whiteTexture = createWhiteTexture(gpu);
      this.startFirstFrame();
    } catch (err) {
      // The device may outlive this failure, so free what was built; a part never built throws, ignored here.
      for (const free of this.frees()) settle(free);
      throw err;
    }
  }

  /** Where programs compile in the background, start the rest of `FIRST_FRAME_SPECS` beside the batch's own,
   *  so they compile at once and before the first frame asks for them. */
  private startFirstFrame(): void {
    if (!this.gpu.compilesInBackground) return;
    for (const lazy of this.lazyPrograms()) if (FIRST_FRAME_SPECS.includes(lazy.spec)) lazy.get();
  }

  /** Whether every program started so far has finished compiling, asked without waiting. */
  programsReady(): boolean {
    return (this.batchProgram?.ready() ?? true) && (this.idComposite?.ready() ?? true) && this.lazyPrograms().every((lazy) => lazy.ready());
  }

  private lazyPrograms(): LazyProgram[] {
    return [
      this.pathFill, this.pathFillVColor, this.gradFill, this.patternFill, ...Object.values(this.glyphPaintPrograms),
      ...this.glyphLayerPrograms,
      ...this.batchVariants.lazy(),
    ];
  }

  private uploadQuadGeometry(): void {
    const vertices = this.gpu.createBuffer('vertex', QUAD_VERTICES, 'static');
    try {
      this.quad = { vertices, indices: this.gpu.createBuffer('index', QUAD_INDICES, 'static') };
    } catch (err) {
      this.gpu.deleteBuffer(vertices);
      throw err;
    }
  }

  /** Bracket a tile bake, which draws between frames. */
  beginBake(): void {
    this.textLayers.beginBake();
    this.imageCache.beginOffscreen();
  }

  endBake(): void {
    this.imageCache.endOffscreen();
    this.meshCache.freeTransient();
    this.textLayers.endBake();
  }

  /** Rebuild everything after the context comes back, rethrowing after the last what a paint kind's release threw.
   *  A rebuild that fails frees what it had made, stays lost, and throws. A release that disposes this leaves it
   *  disposed: nothing is rebuilt. */
  restore(): void {
    this.lost = true;
    // A context lost before the renderer was built never reported its loss.
    this.dropLost();
    const released = settle(() => this.paintResources.release());
    if (!this.disposed) {
      try {
        this.rebuild();
      } catch (err) {
        for (const free of this.frees()) settle(free);
        throw err;
      }
      this.lost = false;
    }
    released();
  }

  get isLost(): boolean { return this.lost; }

  private rebuild(): void {
    const gpu = this.gpu;
    this.paintResources = createPaintResources();
    this.imageCache = new GLImageCache(gpu, this.imageMinification, this.imageCache);
    this.batchProgram = createBatchFill(gpu);
    this.uploadQuadGeometry();
    this.batch = new DrawBatch(gpu, this.batchFill);
    this.whiteTexture = createWhiteTexture(gpu);
    this.startFirstFrame();
  }

  /**
   * Forget all a lost context held, not deleting it: its handles died with it, and what they were made from is
   * pinned by nothing here. Every field `frees` frees is dropped here but `paintResources`, whose releases run at the
   * restore or the dispose. Safe to run twice.
   */
  private dropLost(): void {
    const gpu = this.gpu;
    for (const lazy of this.lazyPrograms()) lazy.abandon();
    this.batchProgram = null;
    this.batch = null;
    this.idComposite = null;
    this.quad = null;
    this.whiteTexture = null;
    this.textLayers.abandon();
    this.meshCache = new GLMeshCache(gpu);
    this.textureCache = new GLTextureCache(gpu, (source, size) => this.imageCache.noteDrawn(source, size));
    this.imageCache.abandon();
    this.gradRamps = new GradientRampAtlas(gpu);
  }

  /** Let go of what the lost context held, so one that never comes back pins no image and limits no other
   *  renderer's size. */
  contextLost(): void {
    this.lost = true;
    this.dropLost();
  }

  /** Free every image texture and sample images under `mode` from here on. */
  setImageMinification(mode: ImageMinification): void {
    this.imageMinification = mode;
    this.imageCache.dispose();
    this.imageCache = new GLImageCache(this.gpu, mode, this.imageCache);
    if (this.lost) this.imageCache.abandon();
  }

  /** Free every GPU resource held here. Every part is freed whatever another threw (a paint kind's release
   *  included), and the first error is rethrown after the last. */
  dispose(): void {
    this.disposed = true;
    const outcomes = this.frees().map(settle);
    for (const rethrow of outcomes) rethrow();
  }

  /** How to free each part, in order. */
  private frees(): Array<() => void> {
    const gpu = this.gpu;
    return [
      () => this.meshCache.dispose(),
      () => this.textLayers.dispose(),
      () => this.paintResources.release(),
      () => { for (const lazy of this.lazyPrograms()) lazy.release(); },
      () => {
        if (this.batchProgram) gpu.deleteProgram(this.batchProgram);
        this.batchProgram = null;
      },
      () => {
        if (this.idComposite) gpu.deleteProgram(this.idComposite);
        this.idComposite = null;
      },
      () => this.textureCache.free(),
      () => this.imageCache.dispose(),
      () => this.gradRamps.free(),
      () => {
        const quad = this.quad;
        this.quad = null;
        if (quad) {
          deleteQuadGeometry(gpu, quad);
          gpu.deleteBuffer(quad.vertices);
          gpu.deleteBuffer(quad.indices);
        }
      },
      () => {
        this.batch?.dispose();
        this.batch = null;
      },
      () => {
        if (this.whiteTexture) gpu.deleteTexture(this.whiteTexture);
        this.whiteTexture = null;
      },
    ];
  }
}

/** `part`, which only a live context holds: every draw is refused while it is lost. */
function held<T>(part: T | null): T {
  if (part === null) throw new Error('weasel: the renderer\'s context is lost');
  return part;
}

/** Run `step` now, and return what rethrows its error, so a teardown can finish before reporting it. */
function settle(step: () => void): () => void {
  try {
    step();
    return () => {};
  } catch (err) {
    return () => { throw err; };
  }
}

/** What every frame does before it draws. A frame that threw part-way never unwound: its group stack, transient meshes,
 *  and staged vertices are still here. */
export function startFrame(res: ContextResources, programs: CustomPrograms, groupState: GroupState, refreshPrograms = true): void {
  // Free GPU resources whose Mesh was GC'd since the last frame. Done here, before any draws:
  // deleting from the FinalizationRegistry callback directly races a draw in flight.
  res.meshCache.drainPendingDeletes();
  res.meshCache.freeTransient();
  // A renderer that only bakes tiles never opens an image-cache frame, which is what drains it otherwise.
  res.imageCache.drainPendingDeletes();
  res.textureCache.sweep(textureRegistry);
  if (refreshPrograms) programs.refresh();
  groupState.reset();
  res.drawBatch.reset();
  // A frame that threw part-way left its clip here.
  res.drawBatch.clip = null;
}
