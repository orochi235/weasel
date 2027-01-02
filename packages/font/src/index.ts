// The published surface of this package. Deliberately narrower than the sum of
// its modules' exports: adding an export later is free, removing one is
// breaking. Internal tuning constants and implementation entry points stay
// internal even though their modules export them for in-package use.

export { parseBmFont, FIXTURE_FONT } from './FontAtlas';
export type { BmFont, BmFontChar, BmFontInfo, BmFontCommon, BmFontKerning } from './FontAtlas';

export { faceMetricsFromTables, faceMetricsOf, verticalMetricsFromTables } from './faceMetrics';
export type { FaceMetrics, FaceRuleMetrics, FaceScriptMetrics, FaceMetricTables } from './faceMetrics';

export {
  registerFont,
  getAtlasFont,
  faceMetricsFor,
  ensureFontTexture,
  textureCacheKey,
  fontRegistry,
  isFontPending,
} from './registerFont';
export { resolveFontVariant, cachedFontVariant } from './resolveFontVariant';
export { resolveCanvasFallback } from './canvasFallback';
export { warmFonts } from './warmFonts';
export { atlasUrlsOf } from './heldFontUrls';
export { listAtlasFonts, listFontWeights } from './fontCatalog';
export type {
  AtlasResolveResult, CanvasResolveResult, FaceIdentity, FontEntry, FontFamilyFaces, MissedResolveResult,
  OutlineResolveResult, ResolveResult, ResolveResultBase, RegisterFontOptions,
} from './registerFont';
export type { FontRequest } from './warmFonts';
export type { RegisteredFont } from './fontCatalog';

export {
  setFontFallbackPolicy,
  getFontFallbackPolicy,
  setDefaultFontFamily,
  getDefaultFontFamily,
} from './fallback';
export type { FontFallbackPolicy } from './fallback';

export { subscribeGlyphReady, glyphGeneration, faceGeneration } from './glyphReady';

export { cssFontFamily, cssFontFamilyLoading, cssOutlineFaceOutcome } from './domFace';
export { cssFamilyName, cssString, cssUnescape, familyNamesOf, fontFamilies, isGenericFamily, serializeFontFamilies } from './cssFamily';

export {
  registerCanvasFont,
  unregisterCanvasFont,
  refreshCanvasFont,
  isCanvasFont,
  listCanvasFonts,
  syncDynamicPageTexture,
  dynamicPageTextureId,
  syncColorPageTexture,
  colorPageTextureId,
  syncSharpColorPageTexture,
  sharpColorPageTextureId,
  sharperColorGlyph,
  MAX_SHARP_LEVEL,
  PAGE_SIZE as DYNAMIC_PAGE_SIZE,
  resetBakeBudget,
  DEFAULT_BAKE_BUDGET,
} from './dynamic/dynamicAtlas';

export type { CanvasFontEntry, DynamicFace, SharperColorGlyph } from './dynamic/dynamicAtlas';

export {
  registerFontOutlines,
  unregisterFontOutlines,
  hasFontOutlines,
  outlineStatus,
  listFontOutlines,
  fontOutlineRegistry,
  glyphOutline,
  outlineFace,
  loadFontOutlines,
} from './outline/registering/outlineRegistry';
export type {
  OutlineSource,
  RegisterFontOutlinesOptions,
  OutlineStatus,
  OutlineFaceInfo,
} from './outline/registering/outlineRegistry';
export type { OutlineFace, OutlineParser, FaceEmbedding } from './outline/parsing/OutlineFace';
export { fontEmbedding } from './outline/parsing/fontEmbedding';
export { isFontCollection, isDataForkFont, sfntFromCollection, collectionNamesOf } from './outline/container/sfnt';
export { openTypeModuleOf } from './outline/parsing/opentypeParser';
export { glyphMetricsOf } from './glyphMetrics';
export { isDefaultIgnorable } from './defaultIgnorable';
export type { GlyphMetrics } from './glyphMetrics';
export { glyphIn, resolveGlyph, resolveColorCluster } from './resolveGlyph';
export type { ResolvedGlyph } from './resolveGlyph';
export { warnNoMetrics } from './glyphWarnings';
export type { FontStyle, FontVariant } from './fontStyle';
export {
  enableLocalFontOutlines,
  canQueryLocalFonts,
  parseFontStyle,
} from './outline/registering/localFonts';
export type {
  HeldLocalFontOutlines,
  LocalFontOutlinesOptions,
  LocalFontOutlinesResult,
} from './outline/registering/localFonts';
export {
  MACHINE_FONT_CANDIDATES,
  disableMachineFontOutlines,
  enableMachineFontOutlines,
  holdMachineFontOutlines,
  installedFamiliesIn,
  registerAvailableFonts,
} from './machineFonts';
export type { AvailableFonts, FontCandidate } from './machineFonts';

export type { GlyphTextureSink, TexSource } from './textureSink';
export {
  GLYPH_COVERAGE_GLSL,
  GLYPH_POINT_COVERAGE_GLSL,
  GLYPH_AREA_FROM,
  GLYPH_AREA_MARGIN,
  GLYPH_MODE_MSDF,
  GLYPH_MODE_R8,
  glyphFieldScale,
  glyphNeedsArea,
  glyphQuadMargin,
  SYNTH_BOLD_AMOUNT,
  syntheticBoldGrowth,
} from './textSdf';
export type { GlyphPxPerUv } from './textSdf';
export { GLYPH_COVERAGE_WGSL, GLYPH_POINT_COVERAGE_WGSL } from './textSdfWgsl';
