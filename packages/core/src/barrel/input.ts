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
} from '../canvas/sceneViewRender';
export { releaseCanvasRenderer } from '../canvas/canvasRenderer';
export type {
  SceneViewDrawOne, RenderSceneToCanvasArgs, SceneViewLayers, SceneViewCull,
} from '../canvas/sceneViewRender';
export type { TiledViewLayers } from '../canvas/sceneViewTiles';
export type { PaintOverrides } from '../canvas/paintOverrides';
export { renderSceneToPixels, planPixelRender, createRasterSession, warmRender } from '../canvas/renderSceneToPixels';
export { checkPixelRenderRect, pixelRenderSize } from '../canvas/pixelRenderRect';
export { createLayerSampler, planCommandSample, planLayerSample } from '../canvas/layerSample';
export type { LayerSampleArgs, LayerSamplePlan, LayerSampler } from '../canvas/layerSample';
export { renderLayersToPixels, planLayerRaster } from '../canvas/layerRaster';
export type { LayerRasterArgs, LayerRasterPlan } from '../canvas/layerRaster';
export { layerStackCommands, type LayerStack } from '../core/layers/layerStack';
export { scenePickIds, type ScenePickIds } from '../canvas/scenePickIds';
export { commandRasterizer } from '../canvas/commandRasterizer';
export type { CommandRasterizer, CommandRasterizerOptions, RasterRect } from '../canvas/commandRasterizer';
export { renderNeeds } from '../canvas/renderNeeds';
export type { RenderNeeds } from '../canvas/renderNeeds';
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
} from '../canvas/renderSceneToPixels';
export { renderDebugSnapshot, debugSnapshotArgs } from '../canvas/renderDebugSnapshot';
export type { RenderDebugSnapshotArgs } from '../canvas/renderDebugSnapshot';
export { rasterToPng } from '../canvas/rasterToPng';
export {
  renderTimelineFrames, timelineFrameTimes,
  type SteppedTimeline, type TimelineFrame, type TimelineFrameProgress, type TimelineFramesOptions,
} from '../canvas/timelineFrames';
export { reportCommandLosses } from '../canvas/renderDiagnostics';
export type { RenderDiagnostic, RenderDiagnosticKind, RenderDiagnosticSink } from '../canvas/renderDiagnostics';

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
export type { EventModifiers } from '@weasel-js/gestures';
export type { KeyBindingEvent } from '@weasel-js/routing';
