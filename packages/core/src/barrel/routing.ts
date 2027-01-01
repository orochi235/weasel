/**
 * Part of the `@weasel-js/core` barrel. Actions, deps, the gesture dispatcher, and tools.
 *
 * @packageDocumentation
 */

// --- Commands ----------------------------------------------------------------

// --- Context menu --------------------------------------------------------------
export { contextMenuAction, openContextMenu } from '../interactions/actions/defaults/contextMenu';

export { PATH_GESTURE_TAGS, pathOperationTags, type PathGestureFamily } from '../interactions/actions/pathGestureTags';
export type {
  NudgeParams, ReparentOnDrop, SwapOnDrop, FinishPathParams, IngestParams, InsertParams, MoveParams, PaintParams, RotateParams,
  PlaceParams, CountStepParams, OpacityParams, ViewportZoomParams, WheelScrollParams, PickParams,
} from '../interactions/actions/params/actionParamSchema';
export { inPlane, selectionLayer, insertLayer, editingLayer } from '../interactions/actions/planes/planeInput';
export type { EditedLayerOf } from '../interactions/actions/planes/planeInput';
export { viewportDragPanAction } from '../interactions/actions/defaults/viewportDragPan';
export type { DragPanParams } from '../interactions/actions/defaults/viewportDragPan';
export {
  viewportZoomAction,
  createViewportZoomAction,
  type ViewportZoomOptions,
  type ViewportZoomAnimateOptions,
} from '../interactions/actions/defaults/viewportZoom';
export {
  viewportWheelPanAction,
  createViewportWheelPanAction,
  type ViewportWheelPanOptions,
} from '../interactions/actions/defaults/viewportWheelPan';
export {
  containerScrollAction, scrollRange, scrollableAt, type ScrollRange, type ScrollableContainer,
} from '../interactions/actions/defaults/containerScroll';
export { NUDGE_LABEL, nudgeDelta, nudgeSpec, type NudgeDirection } from '../interactions/actions/defaults/nudgeSteps';
export { reachesLocked } from '../interactions/actions/defaults/lockedReach';
export {
  touchZoomAction,
  createTouchZoomAction,
  type TouchZoomOptions,
} from '../interactions/actions/defaults/touchZoom';
export type { ClipboardDep, OperandsDep } from '../interactions/actions/depTypes/depSchema';
export { createOperandList } from '../interactions/actions/depTypes/operands';
export { useActionSet, useStandardDeps } from '../interactions/actions/params/useActionSet';
export type { StandardDeps } from '../interactions/actions/params/useActionSet';
// The scene-backed commit adapter, for a consumer's `applyOps` hook
// (`DepSchema['applyOps']`) to apply a batch through.
export { defaultCommitAdapter, operandMethods, type CommitSelectionMethods } from '../interactions/actions/defaultCommitAdapter';

export type { InsertExtrasCommon, InsertStyle } from '../interactions/actions/depTypes/insertDeps';
export type { RangeBetween, SelectRangeDep } from '../canvas/hitTargets/selectRange';
export { topmostOf, type TopmostTree } from '../canvas/hitTargets/topmostOf';
export { pressTarget, type PressTargetTree } from '../canvas/hitTargets/pressTarget';
export type {
  AreaSelectDep,
  PickingView,
  ClipboardIngestCtx,
  EditAnchorsDep,
  FinishedEditFrame,
  TransformFollower,
  TransformPreviewNode,
  TransformPreviewRemoval,
  IngestionDep,
  InsertDep,
  InsertEnds,
  InsertPeek,
  InsertIntoDep,
  CommitSelection,
  PathSymmetryDep,
  InsertLive,
  SnapDep,
  SnapGeometry,
  InsertExtras,
  LassoSelectDep,
  LayoutDep,
  ArrivingNode,
  CanDropIntoDep,
  CanSwapDep,
  ColorAtDep,
  NodeAtPointDep,
  ResizePolicy,
  SvgIngestOptions,
  SvgUnpacker,
  ViewApi,
} from '../interactions/actions/depTypes/depSchema';
export type { RunLifecycleOptions } from '../interactions/actions/transforms/runLifecycle';
export { insertSite, type InsertSite, type InsertSiteOptions } from '../canvas/deps/insertSite';
export type { LayerPlaneOf } from '../canvas/deps/insertParent';
export type { GeometryProjection, PoseChange } from '../interactions/actions/transforms/geometryProjection';
export { PATH_GEOMETRY_PROJECTION } from '../interactions/actions/transforms/geometryProjection';
export { refusalOf, type DropRefusal, type DropVerdict } from '../interactions/actions/previews/dropVerdict';
export { usePoseDescriptorDepSource } from '../canvas/deps/poseDescriptor';
export {
  CORNER_ANCHORS, RESIZE_HANDLE_ANCHORS, EDGE_HANDLE_MIN_RADII, handlePoint, isCornerHandle, resizeHandlesFor,
} from '../interactions/gestures/resizeHandles';
export type {
  CornerAnchor, CornerEdge, HandleEdge, ResizeHandleAnchor, ResizeHandleLayout,
} from '../interactions/gestures/resizeHandles';
export type { OpsApplier } from '../canvas/deps/editAnchors';
export { useLiveOperands } from '../canvas/deps/operands';
export {
  computeSliceOps,
  type ComputeSliceOpsArgs,
  type ComputeSliceResult,
  type SliceableNode,
  type SliceLeaf,
  type SlicePiece,
} from '../interactions/actions/defaults/sliceOps';

// ─── Tools: dispatcher, registry, declarative routing, built-ins ────────────
export * from '../tools';

// ─── Gesture/action types (ModifierState, GestureContext, per-action interfaces) ─
export type {
  PointerState,
  GestureContext,
  GestureContextBase,
  ResizeGestureContext,
  InsertGestureContext,
  LassoSelectGestureContext,
  GestureFrames,
  ActionBehavior,
  BehaviorResult,
  GroupTransform,
  MoveBehavior,
  ResizeProposed,
  ResizeMoveResult,
  BoundsConstraint,
  ResizeOverlay,
  RotatedPose,
  RotateProposed,
  RotateMoveResult,
  RotateBehavior,
  RotateOverlay,
  InsertProposed,
  InsertMoveResult,
  InsertBehavior,
  InsertOverlay,
  AreaSelectOverlay,
  LassoSelectPose,
  LassoSelectProposed,
  LassoSelectMoveResult,
  LassoSelectBehavior,
  LassoSelectOverlay,
  BehaviorEnd,
  MoveEnd,
  MovedNode,
  TransientBehavior,
} from '../interactions/gestures/types';
export type { ClipboardSnapshot, PasteCtx, PasteOmission } from '../core/adapters/types';

export type { ToolsApi, UseToolsOptions } from '../tools/overlayBinding';
