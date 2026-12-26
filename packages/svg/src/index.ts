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

export { parseSvg } from './parse';
export { serializeSvg } from './serialize';
export { svgBoundsOf } from './serializeBounds';
export { framedContentOf, type PathContent } from './framedPath';
export { settledPaint } from './paintThroughMatrix';
export type { TextLayoutOf } from './textBounds';
export { escapeAttr, escapeText } from '@weasel-js/registry';
export { svgNeeds, warmSvg } from './warm';
export { svgTextOutlines } from './textOutlines';
export { specificity, compareSpecificity, type Specificity } from './specificity';
export { splitTopLevel, stripComments } from './cssScan';
export { closeOf, closerOf, cssTokens, isDelim, tokenAt, type CssToken, type CssTokenKind } from './cssTokens';
export { CascadeLayers } from './stylesheet';
export { evaluateMediaQuery, DEFAULT_MEDIA_ENVIRONMENT, type SvgMediaEnvironment } from './media';
export { evaluateSupports, type SupportsOptions } from './supports';
export { unpackSvgFiles } from './unpackFiles';
export {
  svgNodesToKitDrafts,
  fillDataFromSvg,
  strokeDataFromSvg,
  type SvgSceneDraft,
  type SvgDraftEffect,
  type SvgLeafNode,
  type SvgNodesToKitDraftsOptions,
} from './unpack';
export type { SvgDraftBounds, SvgDraftPose } from './draftPose';
export { addSvgDrafts, svgDraftSpecs, type AddSvgDraftsOptions, type SvgDraftSpec, type SvgDraftSpecsOptions } from './draftSpecs';
export { svgClipBinder, type SvgClipBinderOptions, type SvgClipScene, type SvgTrimTargets } from './smilBinder';
export type { DraftFade, Fades } from './draftFades';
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
} from './fromKit';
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
export { regionSvgNodes, type RegionSvgNodesOptions } from './regionSvgNodes';
export {
  exportRegionSvg,
  registerSvgExport,
  SVG_EXPORT,
  type ExportRegionSvgOptions,
  type SvgExportOptions,
} from './regionSvg';
export { documentSvgNodes, type DocumentSvgNodesOptions } from './documentSvgNodes';
export { exportDocumentSvg, type ExportDocumentSvgOptions } from './documentSvg';
export {
  SCENE_META_NAMESPACES,
  SCENE_META_NS,
  SCENE_META_PREFIX,
  sceneMetaOf,
  withSceneMeta,
  type SceneMetaAttrs,
} from './sceneMeta';
export { generatorAttrs } from './sceneMetaNode';
export type { SvgDraftFields } from './sceneMetaFields';
export { svgDocumentBackground, svgDocumentPageLayout, svgDocumentPages } from './sceneMetaPages';
