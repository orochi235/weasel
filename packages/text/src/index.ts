/**
 * @weasel-js/text — typography: styled runs, style resolution, kerned glyph
 * layout, wrap and measurement. Glyphs come from `@weasel-js/font`; nothing
 * here knows about a scene graph, a renderer or React.
 *
 * @packageDocumentation
 */

export {
  toRuns,
  runsToPlainText,
  runsToMarkdown,
  markdownToRuns,
  MARKDOWN_RUN_GRAMMAR,
} from './runs';
export type { StyledRun, RunGrammar, RunMarker, RunFlag } from './runs';

export {
  DEFAULT_TEXT_STYLE,
  DEFAULT_TEXT_FILL,
  resolveTextStyle,
  resolveTextStyleInto,
  resolveAlign,
  fontString,
} from './textStyle';
export type {
  TextStyle, TextPaint, ResolvedTextStyle, TextAlign, TextDirection,
} from './textStyle';

export {
  resolveRuns, resolveRunsInto, resolveRunFace, runFontSize, SCRIPT_METRICS, scriptMetrics, scriptMetricsFor, halfLeadingFor, numericWeight, isBoldWeight,
} from './runs/resolveRuns';
export type { ResolvedRun, RunSizeStyle, ScriptPreset } from './runs/resolveRuns';
export { DEFAULT_DECORATION_METRICS, decorationMetrics } from './layout/painting/decorationMetrics';
export type { DecorationKind } from './layout/painting/decorationMetrics';
export { transformRunTexts } from './runs/textTransform';
export type { TextTransform, RunSourceMap, TransformedRunText } from './runs/textTransform';
export {
  SMALL_CAPS_SCALE, hasOwnSmallCaps, smallCapsScale, smallCapsScaleFor, smallCapsText, isSmallCapsLetter,
} from './runs/smallCaps';
export type { FontVariantCaps, SmallCapsText } from './runs/smallCaps';

export { layoutRuns } from './layout/measure/layoutRuns';
export {
  lineBreakOpportunities, isHardLineBreak, NO_BREAK, BREAK_ALLOWED, BREAK_MANDATORY,
} from './layout/lineBreak/lineBreaks';
export { hangs } from './layout/lineBreak/wrapLines';
export { separatesWords } from './layout/measure/layoutLines';
export {
  cachedLayoutRuns,
  evictRuns,
  evictRunsForRefill,
  LAYOUT_CACHE_VARIANT_LIMIT,
  LAYOUT_CACHE_STRUCTURAL_LIMIT,
} from './layout/caching/layoutCache';
export { layoutTextPose, laidOutSource, textPoseLayoutInput, textFitScale } from './layout/fitting/textPoseLayout';
export { TEXT_FIT_TOLERANCE, type TextFit } from './layout/fitting/textFit';
export { bakeTextFit } from './bakeTextFit';
export type { TextPoseLayout, TextPoseLayoutInput } from './layout/fitting/textPoseLayout';
export type { BidiEngine, BidiReordering, BidiAnalysis } from './layout/bidi/bidiSeam';
export { registerBidi, registeredBidi, paragraphDirection, warnRtlWithoutEngine, holdsRtl } from './layout/bidi/bidiRegistry';
export type { TextShaper, ShapedGlyph, ShapedCluster, ShapingContext } from './layout/shaping/shaperSeam';
export { registerShaper, registeredShaper, warnShapingWithoutEngine } from './layout/shaping/shaperRegistry';
export type { RegisterEngineOptions } from './layout/shaping/engineSlot';
export { textEngineGeneration } from './layout/shaping/engineGeneration';
export type { LayoutRunsOptions } from './layout/measure/layoutOpts';
export type {
  LaidOutRuns,
  LaidOutLineBox,
  LaidOutCell,
  PlacedGlyph,
} from './layout/measure/layoutRuns';
export { glyphOutlineD, paintRuns } from './layout/painting/paintRuns';
export { inkCellsOf, inkedUnits, inksCell, type InkCells } from './layout/ink/inkCells';
export { outlineReach, ruleReaches, type InkReach } from './layout/ink/inkReach';
export { QUAD_STRIDE } from './layout/painting/glyphQuads';
export type { LaidOutQuad } from './layout/painting/glyphQuads';
export type {
  PaintRunsOptions,
  PaintedRuns,
  LaidOutGroup,
  LaidOutOutlineGlyph,
  LaidOutDecoration,
} from './layout/painting/paintRuns';
export type { CacheUse } from './layout/caching/layoutCache';
export { cachedPaintRuns } from './layout/painting/paintCache';

export { graphemeEnds } from './measure/graphemes';
export { joiningRuns } from './joiningRuns';
export { visualGraphemes } from './visualGraphemes';
export { measureText, measuredWidth } from './measure/measureText';
export type { MeasuredText, MeasuredSpan } from './measure/measureText';
export { measureTextBounds } from './measure/measureTextBounds';
export type { MeasureTextBoundsOptions } from './measure/measureTextBounds';
export { textLineBoxes } from './measure/lineBoxes';
export type { TextLineBoxesOptions } from './measure/lineBoxes';
export { textLineBounds } from './measure/lineBounds';
export type { TextBoundsPose } from './measure/lineBounds';
export { verticalAlignOffset } from './measure/verticalAlign';
export type { TextVerticalAlign } from './measure/verticalAlign';

export type { TextPose } from './pose';
export { textPoseContainsPoint, caretIndexAt } from './hitTest';
export type { CaretIndexAtOptions, PointInTextPoseOptions } from './hitTest';
export { fitBoxToText } from './fitBoxToText';
export type { FitBoxToTextOptions } from './fitBoxToText';
export { renderLabel, defaultLabelTextRenderer } from './renderLabel';
export type { SizedTextRenderer } from './renderLabel';
export type { LabelOptions } from './renderLabel';
export { isTextData } from './isTextData';

export { layoutCanvasRuns } from './markdownText';
export { createMarkdownRenderer } from './markdownRenderer';
export type {
  MarkdownFontOptions,
  LayoutCanvasRunsOptions,
  MarkdownFont,
  CanvasMeasureFn,
  FaceMetricsFn,
  CanvasPositionedRun,
  RunCluster,
  CanvasRunsLine,
  CanvasRunsLayout,
} from './markdownText';
export type { TextRenderer } from './markdownRenderer';

export { MIXED, styleAtRange, applyStyleToRange, patchRangeStyle, hasStyledRun, supersededKeys } from './runs/rangeStyle';
export type { Mixed, RangeStyle, RunStylePatch, StyleKey } from './runs/rangeStyle';
export { effectiveRangeStyle, rangeRendersBold, rangeWeight } from './runs/effectiveRangeStyle';
export type { RangeRuns } from './runs/effectiveRangeStyle';
export type { InheritedStyle } from './runs/inheritedStyle';
export { clearScriptOverRange, setFlagOverRange, styleHasFlag, unboldOverRange, unboldPatch } from './runs/flagRange';
export type { FlagKey, SetFlagResult } from './runs/flagRange';

export { SYNTHETIC_ITALIC_RADIANS } from './syntheticItalic';
export { glyphTurn } from './glyphTurn';
export { syntheticBoldOffset, emboldenGlyphD } from './syntheticBold';
export { glyphOutlineAt } from './glyphOutlines';
export { textToPath, textToPathsByPaint, loadTextOutlines, TextOutlinesError } from './textToPath';
export { textClusters } from './textClusters';
export type { TextCluster, TextClusterRule, TextClustersOptions } from './textClusters';
export type {
  TextOutlineSource, TextNodeSource, TextPaintPath, TextPaintLayer, TextToPathOptions, TextOutlinesFailure,
} from './textToPath';

export { rejoinSplitPairs, snapToCodePoints, type PairRun } from './runs/codePointCuts';
