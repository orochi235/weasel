/**
 * Renderer barrel. WeaselRenderer + DrawCommand types for
 * solid/pattern/gradient-fill paths, groups (with optional color matrix
 * and per-vertex color), strokes, MSDF text, images, plus a
 * custom shader API (registerProgram, registerTexture, kind:'shader'), and
 * full-screen effect passes (registerEffect, blur/vignette/dilate, group `effects`).
 *
 * @packageDocumentation
 */

export { WeaselRenderer } from './WeaselRenderer';
export { warmPrograms } from './warmPrograms';
export {
  type RendererSettings, type WeaselRendererOptions, type RenderTarget,
  type RenderOptions, type RenderSpan, type RenderSpanStats, type RenderStats, type RetainedStats,
  type IdBuffer, type RenderIdsOptions, type RendererBackend,
  DEFAULT_RETAIN_BUDGET,
} from './rendererTypes';
export { idMask } from './draw/idRender';
export { requestRendererDevice } from './gpu/webgpu/requestRendererDevice';
export type { WebGPUSurface } from './gpu/webgpu/openWebGPU';
export type * from './gpu/types';
export { MAX_PICK_ID } from './shaders/idOutput';
export type { BatchStage } from './batchStage';
export type { BatchCut, ClipBox } from './batchClip';
export { releaseImageSource, type ImageMinification } from './cache/GLImageCache';
export { DEFAULT_FLATTEN_TOLERANCE_PX, worldFlattenTolerance, type FlattenTolerance } from './draw/flattenTolerance';
export type {
  DrawCommand,
  GroupDrawCommand,
  PathDrawCommand,
  TextDrawCommand,
  TextLayerDrawCommand,
  ImageDrawCommand,
  SpritesDrawCommand,
  TileDrawCommand,
  ShaderDrawCommand,
} from './DrawCommand';
export type { TileTexture } from './retain/TileTextures';
export type { RendererTiles, TileBake } from './retain/bakeTile';
export type { CommandFill, CommandPaint, CommandStroke, CommandPaintUnits, PosedPaint, SolidPaint } from '@weasel-js/paint';
export { SPRITE_STRIDE } from './DrawCommand';
export { frameRect, type SpriteSheet } from './spriteSheet';
export { mat3, viewToMat3, type GlMat3, type View } from '@weasel-js/geom';
export { cullDrawCommands } from './cullDrawCommands';
export { commandsBounds } from './retain/contentBounds';
export { tessellate, type TessellateOptions } from '@weasel-js/geom/tessellate';
export { tessellateStroke, type StrokeOptions } from '@weasel-js/stroke';
export {
  registerFont,
  registerCanvasFont,
  isCanvasFont,
  unregisterCanvasFont,
  subscribeGlyphReady,
  cssFontFamily,
  cssFontFamilyLoading,
  registerFontOutlines,
  unregisterFontOutlines,
  hasFontOutlines,
  outlineStatus,
  loadFontOutlines,
  listFontOutlines,
  fontRegistry,
  fontOutlineRegistry,
  enableLocalFontOutlines,
  canQueryLocalFonts,
} from '@weasel-js/font';
export type { RegisterFontOptions } from '@weasel-js/font';
export { OUTLINE_MIN_SCREEN_PX } from './draw';
export { RAMP_COLOR_GLSL, RAMP_COLOR_WGSL } from './cache/rampRow';
export { IDENTITY_COLOR_MATRIX } from './state/identityColorMatrix';
export { applyColorMatrix, composeColorMatrix } from './state/colorMatrix';
export type { Mesh } from '@weasel-js/geom/tessellate';
export {
  registerProgram,
  programSourceRegistry,
  type ProgramSource,
  type ProgramSourceRegistry,
  type ShaderLanguage,
  type ShaderSource,
  type ShaderProgramHandle,
  type ShaderUniform,
} from './shaders/registerProgram';
export {
  getTexture, registerTexture, unregisterTexture, textureRegistry, type TextureEntry, type TextureHandle,
} from './textures/registerTexture';
export { tileExtent } from './draw/patternBatch';
export type { DrawnSize } from './cache/GLImageCache';
export { registerEffect, effectsReach, type Effect, type EffectProgramSource, type EffectProgramHandle } from './effects/types';
export { blur, dilate, DILATE_MAX_RADIUS, vignette } from './effects/builtins';
export type { CompositeOp, BlendFactor, BlendFactors } from './effects/compositeOp';
export { isOwnComposite, leavesUncovered, readsBackdrop } from './effects/compositeOp';
export { EFFECT_VERT_SRC, EFFECT_KIT_UNIFORMS } from './effects/effectPrelude';
export { ShaderCompileError } from './shaders/ShaderProgram';
export { getProgramSource } from './shaders/registerProgram';
export type { ShaderProgram, ShaderStage, UniformArray } from './shaders/ShaderProgram';
export { boundsMissRect } from './cullDrawCommands';
export { commandsBox, strokeReachAt, type ProgramLookup } from './paintedBounds';
export { markerDrawCommands, placedMarkerCommands } from './markerCommands';
export { resolveStrokeLengths, type ResolvedCommandStroke, type ResolvedMarkerRef, type ResolvedStrokeCommand, type StrokeCommand, type StrokedPathCommand } from './strokeLengths';
export {
  registerPaintDrawKind,
  registerPaintDrawKindLoader,
  getPaintDrawKind,
  paintDrawKindRegistry,
  isPaintKindKnown,
  warmPaintKinds,
  type PaintBindContext,
  type PaintBinding,
  type PaintDrawKind,
  type PaintDrawKindLoader,
  type PaintDrawKindLoaderOptions,
  type PaintDrawSlots,
  type PaintProgramSource,
  type PaintResources,
  type PaintTexture,
  type PaintUniform,
  type PaintUnitConversions,
} from './paintKinds';
export { paintToLocalUnits, paintToBoundsUnits } from './paintToLocalUnits';
export { placedPaintThrough } from './placedPaintThrough';
export { commandFill, commandPaint, commandStroke } from './patterns/commandPaint';
export { dropShadowCommand, dropShadowLayers, shadowReaches, shadowStackCommand, spreadRadius, type DropShadow, type DropShadowLayers } from './dropShadow';
export { createTilePattern, type TilePatternOptions } from './patterns';
export { resolvePaintPattern, resolvePatternSpec, subscribeTileReady } from './patterns/resolveSpec';
export { laidOutText, type LaidOutText } from './textLayout';
export { textCommand, textCommandFromPose, textCommandFromRuns, textCommandFromRunsInto } from './textCommand';
export {
  adoptBitmapSrc,
  bitmapSrc,
  getImageBitmap,
  holdImageBitmaps,
  isBitmapSrc,
  imageLoadsSettled,
  imageLoader,
  imagePending,
  imageStatus,
  isVectorImageSrc,
  releaseImage,
  setImageLoader,
  setImageCacheBudget,
  retryImage,
  subscribeImageReady,
  type ImageNodeData,
  type ImageRasterSize,
  type ImageStatus,
} from './images/imageCache';
export { imageReadsDuring } from './images/imageReads';
export { loadImageBitmap, type ImageLoader, type LoadedImage } from './images/imageLoader';

/** @internal */
export { bitmapNameGeneration } from './images/bitmapNames';
/** @internal */
export { clampedPieces, type SampledQuad } from './images/clampedPieces';
export type { DeviceScale } from './deviceScale';

export { canBakeTiles } from './retain/bakeTile';
export { canDrawTileOverlay } from './draw';
export type { DrawnPrograms } from './draw/drawContext';
export type { KindProgram, ProgramKey } from './shaders/kindPrograms';
export type { ProgramSourceLookup } from './shaders/programSources';

export { readRgba as readWebGlRgba } from './gpu/webgl/glTargets';
