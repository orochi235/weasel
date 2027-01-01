/**
 * `@weasel-js/svg` — SVG ↔ weasel interop.
 *
 * - `parseSvg(svg)` lowers an SVG document to a `SvgNode[]` tree. Unsupported
 *   elements and attributes produce `warnings[]` entries instead of throwing.
 * - `serializeSvg(nodes, opts?)` emits an SVG document string. It is
 *   synchronous: `await warmSvg(nodes)` first to load the paint kinds and
 *   faces it reads on demand.
 * - `svgNodesToKitDrafts` lowers a parsed tree to scene nodes, and
 *   `svgNodesFromKit` walks a scene back to `SvgNode`s.
 * - `exportDocumentSvg(scene)` writes a whole document, pages and all, in the
 *   scene vocabulary (`wzs`) that `svgNodesToKitDrafts` and `addSvgDrafts`
 *   read back into the scene it was.
 * - `unpackSvgFiles` plugs into core's ingestion pipeline:
 *   `<SceneCanvas ingestion={{ svg: { unpack: unpackSvgFiles } }}>`.
 *
 * See README for the supported element / attribute matrix.
 *
 * @packageDocumentation
 */

export { parseSvg } from './read/parse';
export { serializeSvg } from './write/serialize';
export { svgBoundsOf } from './write/serializeBounds';
export { framedContentOf, type PathContent } from './geometry/framedPath';
export { settledPaint } from './geometry/paintThroughMatrix';
export type { TextLayoutOf } from './text/textBounds';
export { escapeAttr, escapeText } from '@weasel-js/registry';
export { svgNeeds, warmSvg } from './write/warm';
export { svgTextOutlines } from './text/textOutlines';
export { specificity, compareSpecificity, type Specificity } from './stylesheets/specificity';
export { splitTopLevel, stripComments } from './stylesheets/cssScan';
export { closeOf, closerOf, cssTokens, isDelim, tokenAt, type CssToken, type CssTokenKind } from './stylesheets/cssTokens';
export { CascadeLayers } from './stylesheets/stylesheet';
export { readLinkedSources, writtenBlock } from './stylesheets/written';
export { evaluateMediaQuery, DEFAULT_MEDIA_ENVIRONMENT, type SvgMediaEnvironment } from './stylesheets/media';
export { evaluateSupports, type SupportsOptions } from './stylesheets/supports';
export { unpackSvgFiles } from './unpack/unpackFiles';
export {
  svgNodesToKitDrafts,
  fillDataFromSvg,
  strokeDataFromSvg,
  type SvgSceneDraft,
  type SvgDraftEffect,
  type SvgLeafNode,
  type SvgNodesToKitDraftsOptions,
} from './unpack/unpack';
export type { SvgDraftBounds, SvgDraftPose } from './unpack/draftPose';
export { addSvgDrafts, svgDraftSpecs, type AddSvgDraftsOptions, type SvgDraftSpec, type SvgDraftSpecsOptions } from './unpack/draftSpecs';
export { svgClipBinder, type SvgClipBinderOptions, type SvgClipScene, type SvgTrimTargets } from './binder/smilBinder';
export type { DraftFade, Fades } from './unpack/draftFades';
export {
  svgNodesFromKit,
  svgLeafFromKit,
  svgImageFromKit,
  svgPaintFromKit,
  svgStrokeFromKit,
  type SvgKitTree,
  type SvgKitTreeNode,
  type SvgKitLeafData,
  type SvgKitPose,
  type SvgKitInherited,
  type SvgNodesFromKitOptions,
} from './export/fromKit';
export type {
  NamespaceMeta,
  NamespacedContent,
  NamespacedElement,
  NamespacedRef,
  ParseOptions,
  ParseResult,
  SerializeOptions,
  SvgTextMode,
  SvgNode,
  SvgGroupNode,
  SvgPathNode,
  SvgTextNode,
  SvgImageNode,
  SvgPaint,
  SvgStroke,
  SvgInherits,
  SvgAnimatedFrom,
  SvgAnimatedPaint,
  SvgLatentStroke,
  AnimatedShape,
  AnimatedTransform,
  Matrix,
} from './types';
export { IDENTITY_MATRIX } from './types';
export { regionSvgNodes, type RegionSvgNodesOptions } from './export/regionSvgNodes';
export {
  exportRegionSvg,
  registerSvgExport,
  SVG_EXPORT,
  type ExportRegionSvgOptions,
  type SvgExportOptions,
} from './export/regionSvg';
export { documentSvgNodes, type DocumentSvgNodesOptions } from './export/documentSvgNodes';
export { exportDocumentSvg, type ExportDocumentSvgOptions } from './export/documentSvg';
export {
  SCENE_META_NAMESPACES,
  SCENE_META_NS,
  SCENE_META_PREFIX,
  sceneMetaOf,
  withSceneMeta,
  type SceneMetaAttrs,
} from './meta/sceneMeta';
export { generatorAttrs } from './meta/sceneMetaNode';
export type { SvgDraftFields } from './meta/sceneMetaFields';
export { svgDocumentBackground, svgDocumentPageLayout, svgDocumentPages } from './meta/sceneMetaPages';
