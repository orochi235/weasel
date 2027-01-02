/**
 * Part of the `@weasel-js/core` barrel. Actions, deps, the gesture dispatcher, and tools.
 *
 * @packageDocumentation
 */

// --- Commands ----------------------------------------------------------------
export { useCommand } from '@weasel-js/routing/react';
export type {
  CommandBaseOptions, CommandOptions, CommandSettings, SettingsCommandOptions, VariantCommandOptions,
} from '@weasel-js/routing/react';

// --- Context menu --------------------------------------------------------------
export { contextMenuAction, openContextMenu } from '../interactions/actions/defaults/contextMenu';

// --- Action types -----------------------------------------------------------
export { ActionDisabledReason } from '@weasel-js/routing';
export type { ActionUnavailable, ActionVariant, Carried } from '@weasel-js/routing';

// --- Actions registry -----------------------------------------------------
export { ActionsProvider, InputScope, useYoke, Yoke, useActionsRegistry, useAction, useOngoingAction, useOpenKeymap } from '@weasel-js/routing/react';
export { useLatest } from '@weasel-js/react';
export type { OngoingAction, OngoingActionOptions } from '@weasel-js/routing/react';
export { useMenuHost, useMenus } from '@weasel-js/routing/react';
export type { MenuDef, MenuHit, MenuHost, MenuOpenRequest, MenuSources, MenuCustomAt, MenuAccess, OpenMenu } from '@weasel-js/routing';
export { resolveSchemaMenu } from '@weasel-js/routing';
export type { ActionEntry, ActionsProp, ActionsRegistry, UiOngoingControl } from '@weasel-js/routing';
export { actionCursor } from '@weasel-js/routing';
export type { Action, ActionDispatch, ActionForm, ActionLabeling, ActionPresentation, ActionSettings, ActionSettingsState } from '@weasel-js/routing';
export { actionSettingsParams, readActionSettings } from '@weasel-js/routing';
export type { LastOperation, LastOperationStore, SelectionSnapshotDep } from '@weasel-js/routing';
export { lastOperationOf, useLastOperation, useLastOperationStore } from '@weasel-js/routing/react';
export { actionBindings, actionItems, actionItemTitle, actionsTagged, taggedActionItems, matchActionItem } from '@weasel-js/routing';
export { PATH_GESTURE_TAGS, pathOperationTags, type PathGestureFamily } from '../interactions/actions/pathGestureTags';
export { heldKeySpec } from '@weasel-js/routing';
export type { ActionItem } from '@weasel-js/routing';
export type { QueryMatch } from '@weasel-js/registry';
export type { BoundGesture, BoundSpec, BindingSource, KeyGestureSpec, WithoutKeyReach } from '@weasel-js/routing';
export type { ActionParams, ActionTuning, TunedBinding } from '@weasel-js/routing';
export { bindingId, resolveBindingOverrides } from '@weasel-js/routing';
export type { BindingOverrides, ResolvedBindingOverrides } from '@weasel-js/routing';
export { tuneAction } from '@weasel-js/routing';
export { roleReader, roleMods, keysHeld, modifierStateOf } from '@weasel-js/routing';
export type { ModifierRole, ModifierRoles, RoleKeys, RoleRebinds } from '@weasel-js/routing';
export type {
  ActionParamSchema, ActionTunings, NudgeParams, ReparentOnDrop, SwapOnDrop,
  FinishPathParams, IngestParams, InsertParams, MoveParams, PaintParams, RotateParams,
  PlaceParams, CountStepParams, OpacityParams, ViewportZoomParams, WheelScrollParams, PickParams,
} from '../interactions/actions/params/actionParamSchema';
export { bindAction, defineAction, dynamicActionId, bindingOptionsOf } from '@weasel-js/routing';
export type {
  ActionMembersOf, ActionOf, ActionParamsOf, ActionSettingsOf, ActionVariantOf, BindingOf, DescriptorParams,
  DescriptorSettingsParams, DynamicActionId, EveryActionParams, InvokeParams, KnownActionId, NoParams, SettingsActionOf, SettingsPatch,
  SettingsPatchValue, VariantActionOf,
} from '@weasel-js/routing';
export { eligibleNow, checkActive, checkEnabled, createActionDeps } from '@weasel-js/routing';
export type { ActionEnabledResult } from '@weasel-js/routing';
export { actionItemShortcuts, actionShortcuts, keySpecShortcut } from '@weasel-js/routing';
export type { ActionShortcut } from '@weasel-js/routing';
export { declaredToolShortcuts, toolShortcutsOf } from '@weasel-js/routing';
export type { ToolShortcuts } from '@weasel-js/routing';
export { describeShortcuts } from '@weasel-js/routing';
export type { DescribeShortcutsOptions, ShortcutGroup, ShortcutRow, ShortcutsDescription, ShortcutTool } from '@weasel-js/routing';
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

// ─── Invoker / GestureBinding / ActiveToolContext ───
export { overlaysOf, resolveParams } from '@weasel-js/routing';
export type { Point2, WorldPoint, ImmediateParams, DragSample, InvocationCtx, BindingOptions, ActionDeps, AffordanceHit, OngoingHandle, OngoingOverlay, PreviewData, ProposedNode, ProposedNodeFields, OverlayRole, ImmediateInvoker, OngoingInvoker, Invoker, DragWatch } from '@weasel-js/routing';
export type { GestureBinding } from '@weasel-js/routing';
export { ActiveToolContextProvider, ActiveToolContextProviderIfRoot, useActiveToolContext, useOptionalActiveToolContext } from '@weasel-js/routing/react';
export type { ActiveToolContextValue, ActiveToolContextProviderProps, HotkeyHold } from '@weasel-js/routing/react';

// ─── Dep registry ───
export { DepRegistryProvider, useDepRegistry, useOptionalDepRegistry, useDepSource } from '@weasel-js/routing/react';
export { createDepRegistry } from '@weasel-js/routing';
export type { DepName, DepRegistry, DepListing, DepSource } from '@weasel-js/routing';
// Exported from its defining module rather than through depRegistry's
// re-export, so `DepName = keyof DepSchema` resolves to a documented symbol.
export type { DepSchema } from '../interactions/actions/depTypes/depSchema';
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

// ─── Gesture dispatcher ───
export { createDispatcher, // The precedence rule itself, so reflection surfaces can show WHY one
  // binding outranks another instead of re-deriving the tuple.
  specificity } from '@weasel-js/routing';
export { useGestureDispatcher, usePageActions } from '@weasel-js/routing/react';
export type { Dispatcher, DispatcherContext, KeyReach, UiOngoingStart, InputEvent, BindingScope, ScopedBinding, MatchResult, ResolveOnlyResult, ResolvedCandidate, ResolveAllOptions, CancelAllOptions } from '@weasel-js/routing';
export type {
  DispatchRecord, DispatchRecordInput, RecordCandidate, DroppedCandidate,
  RankedCandidate, RankedPass, WalkSkipped, PlacedBy, WalkStep, SpecificityPart,
  DispatchTrace, TraceLogEntry, ModeSwitchLogEntry, TraceRing,
} from '@weasel-js/routing';
export type { UseGestureDispatcherOptions, DispatcherChannels } from '@weasel-js/routing/react';

// ─── Tools: dispatcher, registry, declarative routing, built-ins ────────────
export * from '../tools';
// Route *reflection* — the route grammar, registry, and conflict checker —
// is the `@weasel-js/core/routing` subpath. Tool authoring (`defineTool`,
// `ToolDef`) is on this barrel, via `./tools` above.

// ─── Gesture/action types (ModifierState, GestureContext, per-action interfaces) ─
export type {
  ModifierState,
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
  ResizeAnchor,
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

// ─── Gesture specs ───
export { ANY_MODS, hitPredicate, bodyPredicate } from '@weasel-js/gestures';
export type {
  ModSpec,
  TargetSpec,
  TargetPredicate,
  KeySpec,
  KeyHeldSpec,
  WheelSpec,
  PinchSpec,
  ClickSpec,
  DragSpec,
  MultiTouchSpec,
  DropSpec,
  CarrySpec,
  PasteSpec,
  GestureSpec,
} from '../interactions/gestures/spec';

// ─── Typed scratch keys: shared typed access to ctx.scratch (behaviors) ─────
export { scratchKey, getScratch, setScratch, deleteScratch, type ScratchKey, type ScratchStore } from '@weasel-js/routing';

// Types the signatures above name from sibling packages, so a consumer names them from core too.
export type { Affine } from '@weasel-js/geom';
export type {
  BodyClassification, BodyKind, BodyTarget, ContextMenuSpec, DoubleClickSpec, HoverSpec, LongPressSpec, ModifierKey,
  MultiTouchTapSpec, PhaseSpec, PointerButton, PointerDownSpec, ShortcutInput,
} from '@weasel-js/gestures';
export type { IconComposite, IconSpec } from '@weasel-js/icons';
export type {
  CapabilityPattern, LeavingShortcut, ModeDefinition, ModeDefinitionFields, ModeEntry, ModeShortcut,
  ReadonlyModeRegistry,
} from '@weasel-js/modes';
export type {
  PrefAction, PrefActionBase, PrefActionContext, PrefActionControl, PrefActions, PrefAlias, PrefAuto, PrefBarLead,
  PrefBarOverflow, PrefBase, PrefBoolean, PrefBooleanControl, PrefBooleanEncoding, PrefBoundAt, PrefBoundReader,
  PrefCondition, PrefConditionFrom, PrefConditionValue, PrefCoreLeaf, PrefDisplay, PrefDottedHead,
  PrefEnum, PrefEnumBase, PrefEnumControl, PrefEnumEncoding, PrefEnumOption, PrefField, PrefFieldsOf,
  PrefFlatFieldsOf, PrefGroup, PrefGroupAs, PrefHeldValueOf, PrefHostKinds, PrefHostTypes, PrefIcon,
  PrefInfinityText, PrefLabel, PrefLeaf, PrefList, PrefListControl, PrefMap, PrefNestedFields, PrefNumber,
  PrefNumberBase, PrefNumberControl, PrefNumberScale, PrefObject, PrefOverrides, PrefPair, PrefPathKey, PrefRamp,
  PrefScope, PrefScopeSpec, PrefSection, PrefSectionAs, PrefSeparator, PrefString, PrefStringControl, PrefTagValue,
  PrefTest, PrefUnion, PrefUnsetValueOf, PrefValueBase, PrefValueOf,
} from '@weasel-js/prefs-kernel';
export type { PrefValuesOf } from '@weasel-js/prefs-kernel';
export type { KitSettingAt, KitSettingLeaf, KitSettingPath, KitSettings, KitSettingsStore } from '@weasel-js/react';
export type { Grade } from '@weasel-js/registry';
export type {
  ActionSource, ActionTuningOf, AnyTool, DepRegisterOptions, GestureWhere, KernelOverlay, MenuWhen, OverlaySchema,
  PreviewParamsOf, Refusal,
} from '@weasel-js/routing';
export type {
  ActionsNode, DepNode, HeldPointerFeed, InputScopeProps, LastOperationHost, LastOperationKeeper,
  LiveBindingResolver, MovableNode, ScopeNode, ToolNode, YokeProps,
} from '@weasel-js/routing/react';

export type {
  AffordanceClaim, Bounds as RoutingBounds, Condition as RoutingCondition, Contribution as RoutingContribution,
  ContributionChrome as RoutingContributionChrome, InvocationOrigin, PressScope, SnapDebugCandidate, SnapDebugWriter,
  StatedParamsMatch, Tool as RoutingTool, ToolDef as RoutingToolDef, ToolScopes,
} from '@weasel-js/routing';
export type { ScopeTree as RoutingScopeTree, ToolsApi as RoutingToolsApi, UseToolsOptions as RoutingUseToolsOptions } from '@weasel-js/routing/react';
export type { ToolsApi, UseToolsOptions } from '../tools/overlayBinding';
export type {
  CarryEvent, ClickEvent, ContextMenuEvent, DoubleClickBody, DoubleClickEvent, DropEvent, HoverEvent, HoverWhere, KeyEvent, KeyHeldEvent,
  LongPressEvent, MultiTouchEvent, MultiTouchTapEvent, PasteEvent, PinchEvent, PointerCancelEvent,
  PointerDownEvent, PointerIdentity, PointerMoveEvent, PointerSampleStylus, PointerUpEvent, RoutePhase, WheelEvent,
} from '@weasel-js/gestures';
export type { Emitter } from '@weasel-js/registry';
