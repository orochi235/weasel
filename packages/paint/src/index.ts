/**
 * @weasel-js/paint — the kit's paint vocabulary. Plain data, no renderer.
 *
 * @packageDocumentation
 */
export type { TextureHandle } from './texture';
export type {
  CommandFill, CommandPaint, CommandPaintUnits, CommandStroke, InCommandUnits, PosedPaint, SolidPaint,
} from './commandPaint';
export { isSolidPaint } from './commandPaint';
export { isPaint } from './isPaint';
export { paintsEqual } from './paintsEqual';
export type { StrokeTrim, TrimAt, TrimPace } from './strokeTrim';
export { strokeTrimKey } from './strokeTrim';
export { paintKey, strokeKey, fillHasInk, strokeHasInk } from './paintKey';
export { hasMarker, INHERIT, resolveFill, resolveStroke } from './resolvePaint';
export type { DrawnStroke, Inherit, PaintedFill, PaintedStroke } from './resolvePaint';
export type { KitMarkerKey, MarkerDrawing, MarkerKey, MarkerPaint, MarkerRef } from './markerRef';
export { DEFAULT_MITER_LIMIT } from './paint';
export type {
  Paint,
  PaintUnits,
  GradStop,
  GradientPaint,
  GradientKind,
  StrokeAlign,
  Fill,
  Stroke,
  StrokeDashStyle,
  StrokeNib,
  Region,
  ScreenLength,
} from './paint';
export { alignedStrokeRect, alignedStrokeRectHolds } from './alignedStrokeRect';
export {
  TILE_KINDS,
  TILE_SPEC_FIELDS,
  isImagePatternPaint,
  isPatternPaint,
  isTileKind,
  isTilePaint,
  patternPlacementOf,
  tileSpecOf,
  type ImagePatternPaint,
  type PatternPaint,
  type PatternPlacement,
  type ResolvablePatternKind,
  type TexturePaint,
  type TileExtent,
  type TileKind,
  type TilePaint,
  type TilePatternSpec,
} from './patternPaint';
export {
  composePatternTransform,
  decomposePatternTransform,
  type PatternTransform,
  type PatternTransformParts,
} from './patternTransform';
export { blendVertexWidths, scaleVertexWidth, vertexHalfWidths, vertexWidthFallbackOf, vertexWidthFromSides, widestHalfWidth } from './vertexWidth';
export type { HalfWidths, VertexWidth, VertexWidthSides } from './vertexWidth';
export {
  resolveScreenLength,
  STROKE_DASH_RATIOS,
  dashForStrokeStyle,
  dashPattern,
  dashPhase,
  scaledDash,
  type ScaledDash,
  MAX_DASH_RUNS,
  strokeDashStyleOf,
} from './paint';
export {
  COLOR_SPACES,
  isColorSpace,
  isPolar,
  srgbU8ToOklab,
  srgbFloatToOklab,
  oklabToSrgbU8,
  lerpOklab,
  oklabToOklch,
  oklchToOklab,
  lerpOklch,
  lerpColorArray,
  oklchDegToHex,
  hexToOklchDeg,
  srgbToLinear,
  linearToSrgb,
  linearSrgbToOklab,
  oklabToLinearSrgb,
  interpolateSrgb,
  perceptualColumnBlender,
  type ColorSpace,
  type OklchDeg,
} from './colorSpaces';
export { hslToSrgb, srgbToHsl } from './hsl';
export { lerpHueDeg, wrapDeg, type HueInterpolation } from './hue';
export { mixOklab, mixRgba, mixRgbaWeighted } from './mix';
export { contrastLineColor, contrastRatio, luminanceContrast, relativeLuminance, wcagLevels } from './contrast';
export { lerpFill, lerpPaint, lerpStroke } from './lerpPaint';
export { byteHex, parseHexBytes, hexToRgbBytes, opaqueHexOfBytes } from './hex';
export {
  parseColor,
  parseColorBytes,
  tryParseColor,
  tryParseColorAlpha,
  normalizeHex,
  tryNormalizeHex,
  hexToRgba,
  rgbaToHex,
} from './color';
export type { HexForm } from './color';
export { parsesAsColor } from './cssColor';
export { chromaAt, type ChromaCurve, type ChromaCurvePoint } from './chromaCurve';
export { colorRamp, colorRampKey, colorSampler, placedStopOffsets, placedStops, rampBlend, rampColor, sampleColorRamp, type ColorRamp, type ColorRampOptions } from './ramp';
export { isEase, plainEase } from './ease';
export { colorRampCss } from './rampCss';
export { rampBreaks, rampSamples, type RampSample } from './rampSamples';
export { rampSpans, type RampSpan } from './rampSpans';
export { hexBlend, lendColor, plainSamples, straightBlend, straightSamples } from './plainStops';
export type { StopBlend } from './strays';
export { solidColorOf, strokeColorOf, type PaintSlot } from './paintValue';
export { paintChipColor, paintPreviewCss, sampledCssStops } from './paintPreview';
export {
  isGradientPaint,
  lerpPremultiplied,
  withGradientKind,
  gradientGeometry,
  gradientForBounds,
} from './gradient';
export {
  resolvePaletteColor,
  resolvePaletteColors,
  colorLiteralToCss,
  cssColorNotation,
  colorLiteralToHex,
  cssColorLiteral,
  hexToColorLiteral,
  sequenceItemAt,
  type ColorLiteral,
  type ColorRef,
  type ColorFn,
  type ColorFnContext,
  type ColorSeqFn,
  type ColorSource,
  type ExternalColors,
  type Palette,
  type PaletteEntry,
} from './palette';
export { toHex8, hexAlpha, withAlpha01, mergeAlphaFromPrev } from './hexAlpha';
export {
  DEFAULT_FILL_COLOR,
  DEFAULT_STROKE_COLOR,
  DEFAULT_PALETTE,
  paletteColorAt,
  GHOST_STROKE_COLOR,
  solid,
  solidFill,
  solidStroke,
  strokeWith,
  paintAlpha,
  paintWithAlpha,
  paintWithColor,
} from './paintDefaults';
