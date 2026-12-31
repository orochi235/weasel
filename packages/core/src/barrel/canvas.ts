/**
 * Part of the `@weasel-js/core` barrel. SceneCanvas, ingestion, layers, and the kit-root provider.
 *
 * @packageDocumentation
 */

// ─── SceneCanvas: the top-level renderer ─────────────────────────────────────
// `Canvas` is `@internal` and not exported. Its types (`CanvasProps`, slot
// configs) are, because they are part of SceneCanvas's public surface.
export { SceneCanvas, DEFAULT_HANDLE_SIZE } from '../canvas/SceneCanvas';
export { CANVAS_CONTEXT_ATTRIBUTES } from '../canvas/contextAttributes';
export { readCanvasPixels } from '../canvas/readCanvasPixels';
export { createCanvasReader, devicePointOnCanvas, readGl, regionAround, regionOnCanvas, type CanvasReader } from '../canvas/readback';
export { overlayRoleStroke } from '../canvas/overlayRoleStrokes';
export {
  AmbientContributionsBoundary, type AmbientContributionsBoundaryProps,
  AmbientContributionsProvider, type AmbientContributionsProviderProps, useProvidedAmbient,
} from '../canvas/ambientContributions';
export { defaultDrawOne, defaultPaintBounds } from '../canvas/defaultDrawOne';
export { overChildren, isOverChildren, splitOverChildren } from '../canvas/overChildren';
export type { PaintBoundsFn } from '../canvas/paintCull';
export type { SceneCanvasProps, SceneCanvasHit, SceneCanvasLayers, SceneCanvasLongPress } from '../canvas/SceneCanvas';
export type { SceneCanvasActionProps } from '../canvas/SceneCanvas/actionProps';
export type { SceneCanvasPointerProps } from '../canvas/SceneCanvas/pointerProps';
export type { SceneCanvasToolProps } from '../canvas/SceneCanvas/toolProps';
export type { SceneCanvasSampleProps } from '../canvas/SceneCanvas/sampleProps';
export type { SceneCanvasDevProps } from '../canvas/SceneCanvas/devProps';
export type { PagePaintedScene, SceneCanvasPaintedBy, WorkerPaintedScene, WorkerSceneSlot } from '../canvas/SceneCanvas/workerProps';
export type { SceneCanvasGeometry } from '../canvas/SceneCanvas/geometryProps';
export type { SceneCanvasIngestion } from '../canvas/SceneCanvas/ingestionProps';
export type { SceneCanvasSceneProps } from '../canvas/SceneCanvas/sceneProps';
export type { SceneCanvasSelectTool } from '../canvas/SceneCanvas/selectToolProps';
export type { SceneCanvasViewport } from '../canvas/SceneCanvas/viewportProp';
export type { EdgePanOptions } from '../canvas/SceneCanvas/useEdgePan';
export { DEFAULT_CONTENT_MARGIN, type ContentViewBounds, type SceneCameraProps } from '../canvas/SceneCanvas/sceneViewBounds';
export type { PathEditHost, PathEditHostBase, PathEditHostWithAnchors, PathEditOpening } from '../canvas/SceneCanvas/pathEditHost';
export { hostAnchorRect, hostAnchorCss } from '../canvas/hostAnchor';
export type { HostAnchorInput, HostAnchorAlign, HostAnchorOffset } from '../canvas/hostAnchor';
export { useHostAnchor } from '../canvas/useHostAnchor';
export type { UseHostAnchorOptions, HostAnchorStyle } from '../canvas/useHostAnchor';
export { CursorCoordsHud } from '../canvas/CursorCoordsHud';
export type { CursorCoordsHudProps } from '../canvas/CursorCoordsHud';
export { PickHud } from '../canvas/PickHud';
export { clipOutline } from '../canvas/ownClip';
export { shownClipsAbove } from '../canvas/shownClipsAbove';
export type { PickHudProps } from '../canvas/PickHud';
export {
  registerNodeShape,
  refreshNodeShapes,
  findNodeShape,
  findShapeSilhouette,
  findShapeInk,
  findShapeOverflow,
  findShapeBounds,
  DEFAULT_INK,
  shapeCoversPoint,
  nodeShapeEntries,
  createNodeShapes,
  defaultNodeShapes,
  nodeShapesOf,
} from '../canvas/NodeShape';
export type {
  NodeShapeEntry,
  NodeInk,
  NodeInkCtx,
  NodeSilhouetteCtx,
  RegisterNodeShapeOptions,
  NodeShapes,
  NodePaintCtx,
  InheritedPaint,
  ShapeCoversPointOptions,
} from '../canvas/NodeShape';
// Level of detail: a node's representation chosen by its size on screen.
export { rungIndexAt, BUILT_IN_RUNGS, DEFAULT_HYSTERESIS } from '../canvas/lod/ladder';
export type { KeepReads, Ladder, Rung, RungId, NodeLod, LodHysteresis } from '../canvas/lod/ladder';
export { createLodState } from '../canvas/lod/lodState';
export type { LodState, LodDrawn, LodFade, LodPick, LodWalkRecord } from '../canvas/lod/lodState';
export type { LodSkips } from '../canvas/lod/lodSkips';
export { createLodWalk, poseSizeOf } from '../canvas/lod/lodWalk';
export type { LodWalk, LodClock, LodOptions, LadderNode } from '../canvas/lod/lodWalk';
export { paintLodBox, LOD_BOX_FILL } from '../canvas/lod/lodBox';
export { drawnAsIn } from '../core/scene/drawnAs';
export type { DrawnRungs } from '../core/scene/nodeLod';
// What of a node is drawn, for a host that walks the scene itself.
export { drawnParts, partsAtRung, DRAWS_CHILDREN, DRAWS_NOTHING, DRAWS_SELF } from '../core/scene/drawnParts';
export type { DrawnParts, PartsNode } from '../core/scene/drawnParts';
// A node kind's outline as paths, and the generation its geometry moves on.
export { NodeOutlineError, contentKeysOf, findNodeOutline, sceneNodeOutline, geometryGenerationOf } from '../canvas/nodeOutline';
export type { NodeOutline, NodeOutlineCtx, PaintedPath } from '../canvas/nodeOutline';
export { drawnBoundsOf, drawnAabbOf, contentBoxes, inkExtentsOf, findShapeDrawnBounds } from '../canvas/drawnBounds';
export { inheritedPaintIn, paintAbove, withInheritedPaintBounds, withInheritedPaints } from '../canvas/inheritedPaints';
export { inheritedPaintOf, inheritsPaint, withInheritedPaint } from '../core/scene/inheritedPaint';
export type { ResolvedPaintFields } from '../core/scene/inheritedPaint';
export type { DrawnBoundsOptions, DrawnBoundsScene, ContentBoxes, PaintsOwn } from '../canvas/drawnBounds';
export { drawnBoundsScene } from '../canvas/derivedPath';
export { carriedBounds, sceneContentBounds, type ContentBoundsOptions } from '../canvas/contentBounds';
export { paintedSceneLayers } from '../canvas/sceneLayerPaint';
export type { ViewLayerPaint } from '../canvas/sceneLayerPaint';
export type { InkExtents } from '../core/geometry/inkExtents';
export {
  bitmapSrc,
  getImageBitmap,
  holdImageBitmaps,
  imageStatus,
  isBitmapSrc,
  subscribeImageReady,
  subscribeTileReady,
  isVectorImageSrc,
  releaseImage,
  setImageCacheBudget,
  retryImage,
  warmPrograms,
} from '@weasel-js/renderer';
export type { ImageNodeData, ImageRasterSize, ImageStatus } from '@weasel-js/renderer';
export { sceneToAdapter } from '../canvas/sceneAdapter';
export { useSceneAdapter } from '../canvas/useSceneAdapter';
export type { SceneCanvasAdapter } from '../canvas/sceneAdapter';
export {
  createNodeRouting,
  routeKind,
  type NodeRoutingEntry,
  type NodeRouting,
  type RoutedNode,
} from '../core/scene/NodeRouting';
export { booleanGroupRouting, defaultNodeRouting, groupNodeRouting, inferredNodeRouting } from '../canvas/SceneCanvas/defaultNodeRouting';
export { createNodeProperties } from '../core/scene/NodeProperties';
export { minSizeOf, type MinSize } from '../core/scene/minSize';
export type { NodeProperties, NodePropertiesEntry } from '../core/scene/NodeProperties';
export {
  defaultNodeProperties,
  inferredNodeProperties,
  rotationDegreesUnit,
  shapePropertiesEntry,
  type ShapePropertiesExtras,
} from '../canvas/SceneCanvas/defaultNodeProperties';
export { registerPaintStandIn, type KeepPaint, type PaintStandIn } from '../canvas/paintStandIns';
export type { CanvasProps, CanvasRetainOptions } from '../canvas/Canvas';
export type { CanvasWorkerSurface } from '../canvas/renderWorker/workerStack';
export { canvasPaintsWith, type CanvasBackend } from '../canvas/canvasBackend';
export { CanvasBackendProvider } from '../canvas/canvasBackendContext';
export type { ViewPoseAdapter } from '../canvas/useViewHelpers';
export type { CameraProps, CanvasViewState } from '../canvas/useCanvasView';
export type { CanvasHelpers, CanvasViewHelpers, CanvasSurfaceHelpers } from '../canvas/useViewHelpers';
export type { StandardSlotName, CustomLayerEntry } from '../canvas/layerSlots';
export type { CanvasExtensionApi, CanvasIdReadOptions, CanvasViewHandle, SceneCanvasApi, ViewAt } from '../canvas/canvasExtension';
// The in-flight gesture seam behind `CanvasHelpers.getGestureBounds()` /
// `subscribeGestures()`. Exported because `CanvasProps.gestureSource` names them.
export type { GestureSource, GesturePreviewSource } from '../canvas/gestureBounds';
export { resolvePreviews, flattenPreviews } from '../interactions/actions/resolvePreviews';
export type { PreviewNode } from '../interactions/actions/resolvePreviews';
export { publishPreviews } from '../canvas/publishPreviews';
// The overlay half of the same seam: what an in-flight gesture paints beside
// the scene, as data with no `DrawCommand` and no style, so a renderer that is
// not core's can read it. Each variant's coordinates are on `ResolvedOverlay`.
export { createPathOverlay, pathOverlayRoleStyle } from '../canvas/pathOverlay';
export type { PathOverlay, PathOverlayOptions, PathOverlayStyle, TransientPath } from '../canvas/pathOverlay';
export { resolveOverlays } from '../interactions/actions/resolveOverlays';
export type { ResolvedOverlay, OverlayVisibilityId } from '../interactions/actions/resolveOverlays';
export { insertExtentInPlane, insertPreviewExtent, isInsertPreviewDrawn } from '../canvas/insertPreviewExtent';
export type {
  InsertPreviewExtent,
  InsertPreviewGeometry,
  InsertPreviewLike,
  InsertPreviewOverlay,
} from '../canvas/insertPreviewExtent';

// ─── External-content ingestion ──────────────────────────────────────────────
// Content arriving by OS drop, clipboard paste, or the file picker, and the
// content-handler registry it is routed to. What routing needs is on
// `SceneCanvasIngestion.handlers` and `SceneCanvasApi.ingest`. The pipeline
// itself (`runIngest`, `handlersFor`, `couldClaim`) is on this entry too, from
// `editingSeams`, for actions that route an arrival.
export {
  registerContentHandler,
  contentHandlerRegistry,
  openFilePicker,
} from '../domains/ingestion';
export type {
  CarriedItem,
  ContentHandlerEntry,
  IngestCtx,
  IngestItem,
  KitHandlersOption,
  OpenFilePickerOptions,
  PendingIngestItem,
} from '../domains/ingestion';

// ─── WeaselProvider: mounts every kit-root context in one wrap ──────────────
export { WeaselProvider } from '../WeaselProvider';
export type { WeaselProviderProps } from '../WeaselProvider';

// ─── Layer primitives: RenderLayer, ordered children ────────────────────────
export * from '../core/layers/render';
export { DEFAULT_TILE_PX, DEFAULT_TILE_BUDGET } from '../core/layers/tiles';
export type { TileOptions, TileDamage, TileBudgetOptions, WorkerTileOptions } from '../core/layers/tiles';
export { createTileHost } from '../core/layers/tileHost';
export type { TileHost, TileBaker, TileHostStats } from '../core/layers/tileHost';
export { tileHostOf } from '../canvas/tileHosts';
export { createSceneTileSources, type SceneTileSource, type SceneTileSources } from '../canvas/reach/tileDamage';
export { streamScene } from '../core/stream/streamScene';
export type { SceneSource, SceneCell, SceneStream, StreamNodeSpec, StreamSceneOptions } from '../core/stream/streamScene';
export { useSceneStream } from '../core/stream/useSceneStream';
export { createWorkspaceTintLayer, createModeDecorationLayer } from '../domains/modes/modeLayers';
export type { WorkspaceTintLayerOptions } from '../domains/modes/modeLayers';
export { createModeTriggersContribution } from '../domains/modes/modeTriggers';
export type { ModeTriggerHandlers, ModeTriggerParams } from '../domains/modes/modeTriggers';
export { createChildrenLayer } from '../core/layers/children';
export type { CreateChildrenLayerOptions } from '../core/layers/children';

// ─── Debug overlay subsystem (URL-flagged tree-shakeable) ───────────────────
export * from '../debug';
export { DevtoolsLabel, useDevtoolsLabel } from '../canvas/devtoolsLabel';
export type { DevtoolsLabelProps } from '../canvas/devtoolsLabel';
export type { CanvasInspection, CanvasInspectionChange } from '../canvas/deps/inspection';
export type { CoordMapping, CoordTraceEntry } from '../canvas/SceneCanvas/coordTrace';

// ─── Layout: the contract a container's layout strategy implements. The
// strategies themselves (freeform, tileGrid, snapPoint) are in @weasel-js/guides.
export * from '../layout';

// ─── Drawn boxes: how the transform actions measure a node (the `drawnBoxes` dep) ─────
export { inkBoxes } from '../canvas/inkBoxes';

// ─── For node kinds and tools another package builds ─────────────────────────
// What a package teaching the canvas a node kind, or shipping a tool for one, builds on:
// `@weasel-js/text-tools` is one.
export { nodeMemo, createNodeMemoScope, type NodeMemoScope } from '../core/scene/nodeMemo';
export { inkReach, strokeOutsetPerAxis } from '../canvas/nodeShapes/nodePaint';
export { paintsPose } from '../canvas/nodeShapes/poseBox';
export { sceneDerivedPathOf, scenePaintedPoseOf } from '../canvas/derivedPath';
export { nodesAsShown, shownLookup } from '../core/scene/nodeAsShown';
export { targetTransformOf, worldToLocal, type TargetTransform } from '../core/geometry/targetFrame';
export { indexedCandidates } from '../canvas/pickIndex/scenePickIndex';
// The reach tree every scene index is built on, in any dimension: kernel3d's pick index is one.
export { createReachTree, type ReachTree, type ReachDamage } from '../canvas/reach/reachTree';
export {
  BOX_ALL, BOX_NONE, BOX_SOME,
  type BoxImage, type BoxKind, type ReachQuery, type ReachRay, type ReachRegion, type ReachSource,
} from '../canvas/reach/reachTypes';
export type { PickBroad, PickCandidate } from '../canvas/pickWalk';
export type { ClipBearing } from '../canvas/ownClip';
export type { CopyBearing } from '../canvas/copiesAbove';
export { findMountedCanvas, mountedCanvasRegistry, type MountedCanvas } from '../canvas/mountedCanvases';
export { arrivalBounds, arrivalFileIndex } from '../domains/ingestion/placement';

// Types the signatures above name from sibling packages, so a consumer names them from core too.
export type { AxisName, AxisRef, Target, VertexColorChannel } from '@weasel-js/animator';
export type { PlacementAlign } from '@weasel-js/geom';
export type { HalfSpace } from '@weasel-js/geom/nd';
export type { IconRegistryProviderProps } from '@weasel-js/icons/react';
export type { ModeDecorationPainter, ModeDecorations, ModeDrawCommand, WorkspaceVisual } from '@weasel-js/modes';
export type {
  PrefFunctionUnit, PrefLinearUnit, PrefNumberUnit, PrefUnitEntry, PrefUnitScale, PrefUnitText,
} from '@weasel-js/prefs-kernel';
export type {
  GpuBuffer, GpuBufferUsage, GpuDevice, GpuDrawState, GpuFilter, GpuGeometry, GpuGeometryDesc, GpuImageSource,
  GpuIndexFormat, GpuLimits, GpuPassDesc, GpuProgramOptions, GpuProgramSource, GpuRect, GpuSampling,
  GpuStencilCompare, GpuStencilOp, GpuStencilState, GpuTarget, GpuTargetDesc, GpuTextureData, GpuTextureFormat,
  GpuVertexAttribute, GpuVertexBufferLayout, GpuWrap, RenderIdsOptions, RenderOptions, RenderSpan, RenderSpanStats,
  RenderStats, RendererBackend, RendererSettings, RendererTiles, RetainedStats, TileBake, WeaselRenderer,
  WeaselRendererOptions, WebGPUSurface,
} from '@weasel-js/renderer';
export type { TileBox } from '@weasel-js/tiles';
