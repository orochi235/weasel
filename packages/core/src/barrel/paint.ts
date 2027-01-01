/**
 * Part of the `@weasel-js/core` barrel. Fills, strokes, paint kinds, and color.
 *
 * @packageDocumentation
 */

// ─── Tile / pattern fills ───────────────────────────────────────────────────
export { createTilePattern } from '@weasel-js/renderer';
export type { TilePatternOptions } from '@weasel-js/renderer';

// Mesh gradients live on `@weasel-js/core/mesh`, off the root barrel.
export {
  resolvePatternSpec,
  resolvePaintPattern,
} from '@weasel-js/renderer';

// ─── Paint types: Paint, Stroke, gradients ──────────────────────────────
export {
  alignedStrokeRect,
  alignedStrokeRectHolds,
  composePatternTransform,
  contrastLineColor,
  contrastRatio,
  dashForStrokeStyle,
  dashPattern,
  dashPhase,
  scaledDash,
  decomposePatternTransform,
  hasMarker,
  hexToRgbBytes,
  INHERIT,
  lerpFill,
  lerpPaint,
  lerpStroke,
  luminanceContrast,
  isPaint,
  parseHexBytes,
  relativeLuminance,
  resolveFill,
  resolveScreenLength,
  resolveStroke,
  scaleVertexWidth,
  strokeDashStyleOf,
  STROKE_DASH_RATIOS,
  vertexHalfWidths,
  vertexWidthFromSides,
  wcagLevels,
  widestHalfWidth,
} from '@weasel-js/paint';
export type {
  Inherit,
  DrawnStroke,
  PaintedFill,
  PaintedStroke,
  ColorSpace,
  CommandPaint,
  CommandPaintUnits,
  CommandFill,
  CommandStroke,
  Paint,
  PosedPaint,
  SolidPaint,
  GradStop,
  GradientPaint,
  GradientKind,
  PaintUnits,
  ImagePatternPaint,
  PatternPaint,
  PatternPlacement,
  TexturePaint,
  TileExtent,
  TileKind,
  TilePaint,
  TilePatternSpec,
  PatternTransform,
  PatternTransformParts,
  Fill,
  Stroke,
  StrokeAlign,
  StrokeDashStyle,
  ScaledDash,
  StrokeNib,
  StrokeTrim,
  TrimAt,
  TrimPace,
  HalfWidths,
  VertexWidth,
  VertexWidthSides,
  Region,
  KitMarkerKey,
  MarkerDrawing,
  MarkerKey,
  MarkerRef,
  ScreenLength,
} from '@weasel-js/paint';
export {
  TILE_KINDS,
  isImagePatternPaint,
  isPatternPaint,
  isSolidPaint,
  isTileKind,
  isTilePaint,
  patternPlacementOf,
  tileSpecOf,
  isGradientPaint,
  withGradientKind,
  gradientGeometry,
  gradientForBounds,
} from '@weasel-js/paint';
export { paintToLocalUnits, paintToBoundsUnits, placedPaintThrough } from '@weasel-js/renderer';
// A node's paint resolved into what a draw command takes.
export { commandFill, commandPaint, commandStroke } from '@weasel-js/renderer';
// How far past its path a stroke can paint, for a painter's or a rung's `bounds`.
export { strokeReachAt } from '@weasel-js/renderer';

// ─── Paint kinds: the renderer's draw half (the registry is @weasel-js/paint-kinds) ──
export { warmPaintKinds, isPaintKindKnown } from '@weasel-js/renderer';
export type {
  PaintDrawKind,
  PaintDrawSlots,
  PaintProgramSource,
  PaintBindContext,
  PaintBinding,
  PaintResources,
  PaintTexture,
  PaintUniform,
  PaintUnitConversions,
} from '@weasel-js/renderer';
export type { ProgramSource } from '@weasel-js/renderer';
export type { ShaderProgram } from '@weasel-js/renderer';

export { registerMarker, getMarker, listMarkers, markerOf, markerRegistry } from '@weasel-js/stroke';
export type { MarkerEntry, MarkerCtx, MarkerPaint } from '@weasel-js/stroke';
export { markerInset, markerKeyOf, resolveMarkerSize, strokeInsets } from '@weasel-js/stroke';
export { markerSites } from '@weasel-js/stroke';
export type { MarkerSite, MarkerSiteInsets, MarkerSiteRequest } from '@weasel-js/stroke';
export { BUILTIN_MARKERS } from '@weasel-js/stroke';
export { trimPolyline } from '@weasel-js/geom/tessellate';
export type { Polyline } from '@weasel-js/geom/tessellate';

export type { Palette, PaletteEntry } from '@weasel-js/paint';
export { pathPaintOf, hasStroke } from '../canvas/nodeShapes/nodePaint';
export type { PathPaint } from '../canvas/nodeShapes/nodePaint';
export { strokedBounds, type ScreenMap } from '../canvas/nodeShapes/strokedBounds';

// ─── Color helpers (parse / normalize / convert) ────────────────────────────
export {
  parseColor,
  parseColorBytes,
  tryParseColor,
  normalizeHex,
  hexToRgba,
  rgbaToHex,
} from '@weasel-js/paint';

// Types the signatures above name from sibling packages, so a consumer names them from core too.
export type {
  ColorFn, ColorFnContext, ColorLiteral, ColorRamp, ColorRef, ColorSeqFn, ColorSource, HexForm, InCommandUnits,
  ResolvablePatternKind,
} from '@weasel-js/paint';
export type { GpuProgram, GpuTexture, GpuUniformArray, GpuUniformData, GpuUniformType } from '@weasel-js/renderer';
