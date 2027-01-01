import type { Path, GlMat3, Rect } from '@weasel-js/geom';
import type { PaintResources } from '../paintKinds';
import type { GroupState } from '../state/GroupState';
import type { GLMeshCache } from '../cache/GLMeshCache';
import type { GLTextureCache } from '../cache/GLTextureCache';
import type { GLImageCache } from '../cache/GLImageCache';
import type { GradientRampAtlas } from '../cache/GradientRampAtlas';
import type { ShaderProgram } from '../shaders/ShaderProgram';
import type { BatchVariants } from '../shaders/builtinPrograms';
import type { Hull, HullSet } from '../batchHull';
import { DrawBatch } from '../drawBatch';
import type { ClipBox } from '../batchClip';
import type { EffectTargets } from '../effects/EffectTargets';
import type { RetainedSources } from '../retain/RetainedSources';
import type { RetainedSurfaces } from '../retain/RetainedSurfaces';
import type { TileTexture } from '../retain/TileTextures';
import type { PaintScratch } from '../paintScratch';
import type { StagedBatchState } from './batchRun';
import type { FlattenTolerance } from './flattenTolerance';
import type { IdFrame } from './idFrame';
import type { TextLayers } from './textLayer';
import type { GpuBuffer, GpuDevice, GpuPassDesc, GpuTexture } from '../gpu/types';
import type { ProgramKey } from '../shaders/kindPrograms';
import type { ProgramSourceLookup } from '../shaders/programSources';

/** The custom programs a renderer draws with. Each member is absent without a renderer behind the caller. */
export interface DrawnPrograms {
  /** The source behind the program drawn for a key, which trails the registered one while a new source compiles. */
  drawnProgramSource?: ProgramSourceLookup;
  /** Moves whenever `drawnProgramSource` may answer differently. */
  drawnProgramEpoch?: number;
  /** The program `key` names, compiled on first use; null where there is none. */
  ensureProgram?(key: ProgramKey): ShaderProgram | null;
}

export interface DrawContext extends DrawnPrograms {
  /** The GPU layer every draw goes through. */
  gpu: GpuDevice;
  pathFill: ShaderProgram;
  pathFillVColor: ShaderProgram;
  /** The program a batch flush draws a run under one color matrix with —
   *  `shaders/batchFill.ts`. */
  batchFill: ShaderProgram;
  /** The builds for a run under more than one, or holding a hull clip.
   *  Absent where a caller drives the draw functions without a renderer behind
   *  them, which then draws every run with `batchFill` and puts every clip
   *  that is not an axis-aligned rect on the stencil. */
  readonly batchVariants?: BatchVariants;
  gradFill: ShaderProgram;
  patternFill: ShaderProgram;
  meshCache: GLMeshCache;
  textureCache: GLTextureCache;
  imageCache: GLImageCache;
  gradRamps: GradientRampAtlas;
  programRegistry: Map<ProgramKey, ShaderProgram>;
  /** The program atlas glyphs under a texture paint draw with, compiled on
   *  first use. Absent without a renderer behind the context, and then such
   *  glyphs draw nothing. */
  glyphPaintProgram?(kind: GlyphPaintKind): ShaderProgram;
  /** The text layer's program, built with the glyph taps for area coverage or without (`shaders/glyphLayer.ts`). */
  glyphLayerProgram?(area: boolean): ShaderProgram;
  /** The text layers this context keeps uploaded. Absent, a text layer draws text by text. */
  textLayers?: TextLayers;
  /** The kit quad a shader command and an effect pass draw: `QUAD_VERTICES`
   *  and `QUAD_INDICES`. */
  quad: { readonly vertices: GpuBuffer<'vertex'>; readonly indices: GpuBuffer<'index'> } | null;
  /** Staging for the batch. Draws are deferred into it, so a caller driving
   *  `dispatch` itself must `flushBatch` when the stream ends. */
  drawBatch: DrawBatch;
  /** What the staged run draws under, and what it samples;
   *  `undefined` while nothing is staged. Written only by the push helpers
   *  and `flushBatch`. */
  batchState?: StagedBatchState;
  /** 1x1 white texture, bound for a flush that samples no image so a solid
   *  vertex's `texture() * color` is its color. */
  whiteTexture: GpuTexture | null;
  state: GroupState;
  widthCss: number;
  heightCss: number;
  /**
   * Current clip nesting depth. Tracked as a flat scalar on DrawContext (not
   * part of GroupState's per-frame stack) because it must survive pop() during
   * drawGroup teardown — we decrement it manually after popClip. Starts at 0;
   * incremented/decremented symmetrically by drawGroup around cmd.clip pushes.
   */
  clipDepth: number;
  /** The clips of the groups drawing now, outermost first. See `enterClip`. */
  clipStack: ClipEntry[];
  /** Set while `enterUncut` stages an item the rect clips could not cut. */
  uncut?: boolean;
  /** Set instead of `uncut` while that item is clipped in the shader: the
   *  set it is tested against, rect clips included. */
  uncutHulls?: HullSet;
  /** Set while a path drawn by its own draw call has a `PolygonPath.origin`:
   *  `setProjAndModel` then places its vertices from there. See
   *  `atMeshOrigin`. */
  meshOrigin?: { readonly x: number; readonly y: number };
  /** Flatness tolerance for curve tessellation, a `{ px }` one in CSS pixels;
   *  `flattenToleranceOf` resolves it per path. Unset is half a pixel. See
   *  `WeaselRendererOptions.flattenTolerance`. */
  flattenTolerance?: FlattenTolerance;
  /** On-screen glyph size (CSS px) at which text switches to tessellated
   *  outlines. See `WeaselRendererOptions.textOutlineMinScreenSize`. */
  textOutlineMinScreenSize?: number;
  /** World→screen transform for the frame, when the caller supplied one.
   *  Only `units: 'world'` gradients read it; absent, they fall back to
   *  screen space. See `WeaselRenderer.render`. */
  viewMatrix?: GlMat3;
  /** The frame's screen space → CSS pixels, when the caller named one; absent,
   *  screen space is CSS pixels. See `RenderOptions.screen`. */
  screenMatrix?: GlMat3;
  /** Offscreen buffers for group effects. Absent when a caller drives
   *  `dispatch` without a renderer behind it, in which case a group's
   *  `effects` are skipped and its children draw straight through — the same
   *  answer an unregistered effect program gets, and the one that keeps a
   *  frame on screen. */
  effectTargets?: EffectTargets;
  /** Where this renderer is currently drawing. `null` is the canvas.
   *  Tracked here because a group's effects nest, and each has to resume its
   *  parent's pass. `pass` is how to resume it, `fragOrigin` where that target
   *  puts the drawing buffer's bottom-left corner, `[0, 0]` absent, and
   *  `window` the rect of the drawing buffer it holds, the whole buffer
   *  absent. */
  renderTarget?: {
    readonly pass: GpuPassDesc; readonly fragOrigin?: readonly [number, number];
    readonly window?: Rect;
  } | null;
  /** Where the default framebuffer puts this renderer's bottom-left corner,
   *  in device pixels: a custom shader's `u_fragOrigin` while
   *  `renderTarget` is `null`. Absent, `[0, 0]`. */
  fragOrigin?: readonly [number, number];
  /** Screen→clip for a target covering a window other than the drawing
   *  buffer, as `mat3.toUniform` makes it; absent, the frame's own. Set while
   *  a retained surface or a group's effects buffer reaching past the buffer
   *  is drawn. */
  projection?: GlMat3;
  /** Where groups carrying `retain` keep their pixels between frames. Absent
   *  without a renderer behind the context, and then they draw straight
   *  through. */
  retained?: RetainedSurfaces;
  /** While a retained surface draws: the image sources it samples. */
  retainedSources?: RetainedSources;
  /** The renderer's baked tiles, which a `TileDrawCommand` samples. */
  tiles?: { textureOf(tile: TileTexture): GpuTexture | null };
  /** Device-pixel size of the drawing buffer. */
  deviceWidth?: number;
  deviceHeight?: number;
  /** The canvas pass the renderer draws in, without its clear: what a draw
   *  back on the canvas resumes after an offscreen pass. The renderer owns its
   *  rect — see `WeaselRenderer.canvasPass`. */
  canvasPass?: GpuPassDesc;
  /** The visible part of a logical frame that extends outside the canvas. */
  canvasWindow?: Rect;
  /** Where a registered paint kind renders for atlas glyphs to sample. Absent
   *  without a renderer behind the context, and then such glyphs draw
   *  nothing. */
  paintScratch?: PaintScratch;
  /** The lifetime a registered paint kind's GPU state belongs to. Absent
   *  when a caller drives `dispatch` without a renderer behind it, in which
   *  case one per context stands in and is never released. */
  paintResources?: PaintResources;
  /** Set while an id frame draws (`WeaselRenderer.renderIds`): every draw
   *  then writes the id `state.pickId` names beside its color. */
  ids?: IdFrame;
  /** Per-frame counters the renderer reads back after the stream ends.
   *  Absent, nothing is counted. */
  stats?: { drawCalls: number };
}

/** One clipped group's clip, while its children draw. */
export interface ClipEntry {
  path: Path;
  /** The group's transform, which `path` is in. */
  transform: GlMat3;
  /** Where staged geometry is cut, for a clip that is an axis-aligned rect;
   *  `null` otherwise. */
  rect: ClipBox | null;
  /** The clip as half-planes the batch shader tests, for a convex one it can
   *  decide; `null` otherwise. A clip with none of this, `rect` and `planes`
   *  is one only the stencil can express. A rect clip has one too where it is snapped to
   *  the hull grid, but the CPU cut applies it, so it is not in `hulls`. */
  hull: Hull | null;
  /** The clip as half-planes staged geometry is cut to on the CPU, for a
   *  convex one on a target where the shader decides no hulls; `null`
   *  otherwise. */
  planes: Float64Array | null;
  /** Every hull on the stack up to and including this entry, as the one set
   *  a vertex staged now is tested against; `null` under none. */
  hulls: HullSet | null;
  /** `hulls` with every rect clip's hull added, for an item the CPU cut
   *  refuses; `false` where a rect clip has none or they do not fit in one
   *  set. */
  uncutHulls: HullSet | null | false;
  /** The stencil bit this clip holds, or 0 while it holds none. */
  depth: number;
}

/** The paints atlas glyphs draw through a program of their own: `texture` is
 *  a registered kind, which renders into `paintScratch` for the glyphs to
 *  sample. */
export type GlyphPaintKind = 'pattern' | 'gradient' | 'texture';

/** Device pixels per CSS pixel on the target `ctx` draws to, along x: 1 where it names no device size. A measure
 *  along y wants `deviceScaleOf`, as the buffer rounds each side on its own. */
function devicePerCss(ctx: Pick<DrawContext, 'deviceWidth' | 'widthCss'>): number {
  return ctx.deviceWidth && ctx.widthCss > 0 ? ctx.deviceWidth / ctx.widthCss : 1;
}

/** Device pixels per CSS pixel on the target `ctx` draws to, along each axis: 1 where it names no device size. */
export function deviceScaleOf(
  ctx: Pick<DrawContext, 'deviceWidth' | 'deviceHeight' | 'widthCss' | 'heightCss'>,
): { x: number; y: number } {
  return {
    x: devicePerCss(ctx),
    y: ctx.deviceHeight && ctx.heightCss > 0 ? ctx.deviceHeight / ctx.heightCss : 1,
  };
}
