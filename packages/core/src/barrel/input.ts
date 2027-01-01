/**
 * Part of the `@weasel-js/core` barrel. Pointer, stylus, and key input.
 *
 * @packageDocumentation
 */

// ─── Stylus input: stylus / coalesced events / pressure ─────────────────────
export {
  getStylusData,
  forEachCoalesced,
  pressureToWidth,
} from '../core/stylus/stylus';
export type {
  StylusData,
  PointerSample,
  CoalescedCtx,
  PressureToWidthOptions,
} from '../core/stylus/stylus';
export { usePointerStylus } from '../core/stylus/usePointerStylus';
export type {
  PointerStylusState,
  UsePointerStylusOptions,
} from '../core/stylus/usePointerStylus';

// ─── Keybindings: low-level key → action wiring ─────────────────────────────
export { activatesFocusedControl, focusedControlOwnsKey, historyKey, isEditableTarget, matchesKeyBinding, undoKeyStep } from '@weasel-js/routing';
export type { KeyBinding } from '@weasel-js/routing';

// ─── Key-state poll: which physical keys are down right now ────────────────
export { createKeyState } from '../input/keyState';
export type { KeyState, KeyStateAttachOptions } from '../input/keyState';
export { useKeyState } from '../input/useKeyState';
export { useKeyModifiers } from '../input/useKeyModifiers';
export { useHeldModifiers } from '../canvas/SceneCanvas/useHeldModifiers';
export type { HeldModifiers } from '../core/modifierState';
export type { UseKeyStateOptions } from '../input/useKeyState';

// ─── Long-press feedback: the pending press as state, and the default ring ──
export {
  createLongPressStore, LONG_PRESS_MS, PRESS_RING_DELAY_MS, PRESS_RING_RADIUS, PRESS_RING_WIDTH, pressRingAt,
  pressRingWaitAt, ringArcPoints,
} from '@weasel-js/gestures';
export type {
  PendingLongPress, LongPressState, LongPressStore, PressRing, PressRingOptions,
} from '@weasel-js/gestures';
export type { LongPressOptions } from '@weasel-js/routing';
export {
  createLongPressFeedbackContribution, LONG_PRESS_FEEDBACK_ID,
} from '../domains/longPress/longPressFeedback';
export type { LongPressFeedbackOptions } from '../domains/longPress/longPressFeedback';
export {
  buildSceneViewCommands,
  renderSceneToCanvas,
} from '../canvas/sceneView/sceneViewRender';
export { releaseCanvasRenderer } from '../canvas/backend/canvasRenderer';
export type {
  SceneViewDrawOne, RenderSceneToCanvasArgs, SceneViewLayers, SceneViewCull,
} from '../canvas/sceneView/sceneViewRender';
export type { TiledViewLayers } from '../canvas/sceneView/sceneViewTiles';
export type { PaintOverrides } from '../canvas/nodeDraw/paintOverrides';
export { renderSceneToPixels, planPixelRender, createRasterSession, warmRender } from '../canvas/headless/renderSceneToPixels';
export { checkPixelRenderRect, pixelRenderSize } from '../canvas/headless/pixelRenderRect';
export { createLayerSampler, planCommandSample, planLayerSample } from '../canvas/pixelReads/layerSample';
export type { LayerSampleArgs, LayerSamplePlan, LayerSampler } from '../canvas/pixelReads/layerSample';
export { renderLayersToPixels, planLayerRaster } from '../canvas/pixelReads/layerRaster';
export type { LayerRasterArgs, LayerRasterPlan } from '../canvas/pixelReads/layerRaster';
export { layerStackCommands, type LayerStack } from '../core/layers/layerStack';
export { scenePickIds, type ScenePickIds } from '../canvas/pixelReads/scenePickIds';
export { commandRasterizer } from '../canvas/headless/commandRasterizer';
export type { CommandRasterizer, CommandRasterizerOptions, RasterRect } from '../canvas/headless/commandRasterizer';
export { renderNeeds } from '../canvas/frame/renderNeeds';
export type { RenderNeeds } from '../canvas/frame/renderNeeds';
export type {
  RenderSceneToPixelsArgs,
  WarmRenderOptions,
  RasterSession,
  RasterSessionOptions,
  RasterWindow,
  RasterRenderArgs,
  RasterImage,
  HeadlessCanvasLike,
  PixelRenderPlan,
} from '../canvas/headless/renderSceneToPixels';
export { renderDebugSnapshot, debugSnapshotArgs } from '../canvas/headless/renderDebugSnapshot';
export type { RenderDebugSnapshotArgs } from '../canvas/headless/renderDebugSnapshot';
export { rasterToPng } from '../canvas/headless/rasterToPng';
export {
  renderTimelineFrames, timelineFrameTimes,
  type SteppedTimeline, type TimelineFrame, type TimelineFrameProgress, type TimelineFramesOptions,
} from '../canvas/frame/timelineFrames';
export { reportCommandLosses } from '../canvas/headless/renderDiagnostics';
export type { RenderDiagnostic, RenderDiagnosticKind, RenderDiagnosticSink } from '../canvas/headless/renderDiagnostics';

// --- Pointer ambient context ----------------------------------------------
export {
  PointerContextProvider,
  createPointerStore,
  usePointerContext,
  usePointerPosition,
} from '@weasel-js/routing/react';
export type { PointerContextValue, PointerWorldPos } from '@weasel-js/routing/react';
export { PointerProviderIfRoot } from '../canvas/SceneCanvas/PointerProviderIfRoot';
export { usePublishPointer } from '../input/usePublishPointer';
export type { LocatePointer } from '../input/usePublishPointer';
export { ActionsProviderIfRoot } from '../canvas/SceneCanvas/ActionsProviderIfRoot';
export { DepRegistryProviderIfRoot } from '../canvas/SceneCanvas/DepRegistryProviderIfRoot';

// Types the signatures above name from sibling packages, so a consumer names them from core too.
export type {
  ColorOverride, ColorOverrideFn, ColorOverrideRegistry, EventTrack, HoldComposite, Keyframe, SampledTrack,
  TimelineHandle, TimelineTrack, Track, TrackFace, TrimEdge, TrimOverride, TrimOverrideRegistry,
} from '@weasel-js/animator';
export type { EventModifiers, KeyOwnershipPress } from '@weasel-js/gestures';
export type { KeyBindingEvent } from '@weasel-js/routing';
