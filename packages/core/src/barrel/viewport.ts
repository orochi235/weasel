/**
 * Part of the `@weasel-js/core` barrel. Views, viewports, and the canvases that show one.
 *
 * @packageDocumentation
 */

// ─── Build identity ─────────────────────────────────────────────────────────
export { VERSION } from '../version';

// ─── Features: multi-viewport composition ───────────────────────────────────
export * from '../domains/viewports';
export {
  deriveParallaxView, planeKey, planeMap, toPlane, fromPlane, rectToPlane, rectFromPlane, planeToPlane, planeMatrix,
} from '../core/viewport/parallax';
export type { ParallaxOptions, ScalarOrXY, PlaneMap } from '../core/viewport/parallax';
export * from '../domains/poseRun';
export * from '../domains/presentation';
export { useNodeOverlayFrame } from '../core/viewport/useNodeOverlayFrame';
export type {
  NodeOverlayFrame,
  OverlayPoint,
  UseNodeOverlayFrameOptions,
} from '../core/viewport/useNodeOverlayFrame';

// ─── Viewport: ViewTransform + helpers ──────────────────────────────────────
export * from '../core/viewport/viewTransform';
export type { View, ZoomFactor, ZoomBound } from '../core/viewport/view';
export { viewToTransform, normalizeView, sameView, viewZoom } from '../core/viewport/view';
export { meanScale, viewRectToScreen, viewScreenToWorld, viewWorldToScreen } from '@weasel-js/geom';
export { isPlainObject } from '../core/isPlainObject';
export { stableStringify } from '../core/stableStringify';
export { pxExtent, scaleDelta, screenAngleOf, standoff, withinPxBox, withinPxRadius } from '@weasel-js/geom';
export type { Scale2 } from '@weasel-js/geom';
export type { ScreenSlop, PickSlop } from '../core/viewport/screenSlop';
export * from '../interactions/gestures/pointerDrag';
export * from '../core/viewport/useCanvasSize';
export {
  COARSE_TARGET_SCALE,
  DEFAULT_DEVICE_PROFILE,
  DeviceProfileProvider,
  HANDLE_BASE_PX,
  ANCHOR_HIT_BASE_PX,
  ROTATION_HANDLE_BASE_PX,
  resolveDeviceProfile,
  useDeviceProfile,
  watchDevicePixelRatio,
  type DeviceProfile,
  type DeviceProfileProviderProps,
  type DetectedDeviceFacts,
} from '../core/device';
export * from '../core/viewport/fitSize';
export { fitViewToBounds, hasExtent } from '../core/viewport/fitViewToBounds';
export { HOME_VIEW, resetView } from '../core/viewport/homeView';
export type { Bounds, ViewportDims, FitViewToBoundsOptions } from '../core/viewport/fitViewToBounds';
export { adjacentPage, layoutPages, pageAt, pageHolding, pageLayoutFault, pageName, pageOfBounds, pagesBounds } from '../core/pages/pages';
export type { Page, PageLayoutOptions, PlacedPage } from '../core/pages/pages';
export { createPagesLayer, type PagesLayerOptions } from '../core/pages/pagesLayer';
export { fitViewToPage, pageInView } from '../core/pages/fitViewToPage';
export {
  PAGES_DOC_KEY, addPage, movePage, nextPageId, pageMembers, pagesOf, placedPagesOf, removePage, renamePage, resizePage,
  setPages,
} from '../core/pages/pageEdits';
export type { PageEditOptions, PagesDoc } from '../core/pages/pageEdits';
export {
  createPageRun, isPaged, onePage, pageNodeOf, pageIdOf, pageRunOf, pagesDocFault, replacePages, type PageTreeReader,
} from '../core/pages/pageNodes';
export type { CreatePageRunOptions, InitialPages, PageInfo, PageRunInfo } from '../core/pages/pageNodes';
export { usePlacedPages } from '../core/pages/usePlacedPages';
export { PAGE_RUN, pageRunLayout } from '../core/pages/pageRunLayout';
export { PAGE_CLIP, pageClip } from '../core/pages/pageClip';
export { adoptLegacyPages } from '../core/pages/legacyPages';
export { addOnPages, placeOnPages, type PlaceOnPagesOptions } from '../core/pages/placeOnPages';
export { followerHome, pasteboardOn } from '../core/pages/pagePlacement';
export { zoomAt, axisZoomFactor, widenZoomClamp } from '../core/viewport/zoomAt';
export { DEFAULT_MIN_ZOOM, DEFAULT_MAX_ZOOM, ZOOM_FLOOR, normalizeZoom } from '../core/viewport/zoomBounds';
export type { ZoomClampOptions, ZoomAxis } from '../core/viewport/zoomAt';
export { clampView } from '../core/viewport/clampView';
export { viewportWorldRect, worldPerPxOf } from '../core/viewport/viewportWorldRect';
export type { ClampBounds, CanvasSize } from '../core/viewport/clampView';
export { sceneNodeClientRect } from '../core/viewport/sceneNodeClientRect';
export type { SceneNodeClientRectOptions, NodeClientRect } from '../core/viewport/sceneNodeClientRect';
export * from '../core/viewport/useFitOnce';

// ─── Scheduling: the visibility gate every weasel frame loop runs behind ────
export { useVisibleRaf } from '@weasel-js/react';
export type { VisibleRaf, VisibleRafOptions, VisibleRafTarget } from '@weasel-js/react';

// ─── Viewport: wheel / velocity / decay / pinch / camera animation ──────────
export * from '../core/viewport/wheelHandler';
export {
  canvasToClient, clientScaleOf, clientToCanvas, contentBoxOf, drawnRectOf, layoutBoxOf, scrolledPlaceOf, type LayoutBox, type ShownElement,
  type ShownScroller,
} from '@weasel-js/routing';
export type { LinearMap } from '@weasel-js/gestures';
export { useVelocityTracker } from '../core/viewport/useVelocityTracker';
export { createVelocityTracker } from '../core/viewport/createVelocityTracker';
export type { VelocityTracker, VelocityTrackerOptions } from '../core/viewport/createVelocityTracker';
export { useDecayLoop } from '../core/viewport/useDecayLoop';
export type { DecayLoopOptions, PanBounds, InertiaOptions } from '../core/viewport/useDecayLoop';
export { interpolateView } from '../core/viewport/interpolateView';
export { useViewAnimation, useViewAnimationOn, viewAxes, VIEW_ANIMATION_KEY } from '../core/viewport/useViewAnimation';

// ─── Second view on an existing canvas ──────────────────────────────────────
// `<CanvasView>`: further views on one `<SceneCanvas>`'s surface. Contrast
// `<SceneViewCanvas>` below, which has a surface of its own.
export { CanvasView } from '../canvas/subviews/CanvasView';
export type {
  CanvasViewProps, CanvasViewCommonProps, CameraHeldViewProps, AimHeldViewProps, ViewRect, ViewShape,
} from '../canvas/subviews/canvasViewProps';
export type { CanvasViewCamera } from '../canvas/extension/canvasExtension';
// `<ViewMarker>` outlines one view's aim inside another's frame.
export { ViewMarker } from '../canvas/subviews/ViewMarker';
export {
  createViewMarkerLayer, grabViewMarker, VIEW_MARKER_DEFAULT_STYLE, VIEW_MARKER_HIT_SLOP_PX,
} from '../domains/viewports/viewMarker';
export type {
  ViewMarkerProps, ViewMarkerStyle, ViewMarkerHost, AimSource, ViewMarkerGrab, ViewMarkerLayer,
} from '../domains/viewports/viewMarker';
export {
  VIEW_MARKER_DRAG, createViewMarkerDragAction, createViewMarkerContribution, isViewMarkerHit, viewMarkerAffordance,
} from '../domains/viewports/viewMarkerDrag';

// ─── Detached scene-view: a read-only canvas of its own ─────────────────────
// `@weasel-js/minimap`'s `<MinimapCanvas>` is built on `<SceneViewCanvas>`.
export { SceneViewCanvas } from '../canvas/sceneView/SceneViewCanvas';
export type { PagePaintedView, SceneViewCanvasCommon, SceneViewCanvasProps, WorkerPaintedView } from '../canvas/sceneView/SceneViewCanvas';
// The client under `SceneViewCanvas`'s `worker` prop, for a host that runs a render worker of its own.
export { startSceneRenderWorker } from '../canvas/renderWorker/page/startSceneRenderWorker';
export type { FollowedClock, SceneRenderInputs, SceneRenderWorker } from '../canvas/renderWorker/page/startSceneRenderWorker';
export type { WorkerFrameTiming } from '../canvas/renderWorker/wire/protocol';
export type { WorkerAnimationHandle, WorkerAnimator } from '../canvas/renderWorker/animations/workerAnimator';
export type { WorkerCanvasHandle } from '../canvas/renderWorker/stack/WorkerSceneView';
export type { RenderWorkerFailure, RenderWorkerOptions, RenderWorkerStatus } from '../canvas/renderWorker/page/workerHealth';
export type { SurfaceSizeProps } from '../canvas/surface/useSurfaceSize';
// `<DrawCanvas>`: a detached surface with no scene behind it.
export { DrawCanvas } from '../canvas/surface/DrawCanvas';
export type { DrawCanvasProps, DrawCanvasDraw } from '../canvas/surface/DrawCanvas';
// The accent a canvas's chrome paints in, read off the theme cascade, and how to hear it change.
export { accentColorOf, chromeColorOf, FALLBACK_ACCENT, watchThemeOf } from '../canvas/backend/accentColor';

// ─── Canvas focus & visibility gating ───────────────────────────────────────
export { gateLayer } from '../core/layers/gateLayer';
export type { GateLayerOptions } from '../core/layers/gateLayer';
export { useCanvasFocus } from '@weasel-js/react';
export type { UseCanvasFocusOptions, UseCanvasFocusReturn } from '@weasel-js/react';

// Types the signatures above name from sibling packages, so a consumer names them from core too.
export type {
  AnimationInfo, AnimationKind, Animator, AnimatorEvent, AnimatorListener, AxisBuffer, CancelOptions, DecayOptions,
  EventBooking, LiveAnimation, LoopFactory, LoopOptions, Naming, NestedTimeline, NotCallable, OffTargets,
  PhysicsHandle, PhysicsOptions, SpringOptions, StaggerBuilder, StaggerFactory, StaggerItemSpringOptions,
  StaggerItemTweenOptions, StaggerOnTarget, StaggerPerItem, StaggerSpringOptions, StaggerTargetSpringOptions,
  StaggerTargetTweenOptions, StaggerTweenOptions, TargetAxes, TargetsIn, TimelineClock, TimelineOptions,
  TweenLoopOptions, TweenOptions,
} from '@weasel-js/animator';
export type { FramedRect } from '@weasel-js/geom';
export type { ElementSizeOptions } from '@weasel-js/routing/react';
