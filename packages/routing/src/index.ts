/**
 * @weasel-js/routing — binding-to-action routing.
 *
 * The pure half: no React, no DOM. The React seam that pumps browser events
 * into the dispatcher, and the providers that feed it, live behind
 * `@weasel-js/routing/react`.
 *
 * @packageDocumentation
 */

// ─── vocabulary ───────────────────────────────────────────────────────────
// The primitives the routing surface is typed in. Declared here so the
// package stands alone; @weasel-js/core re-exports each from its own path.
export type {
  NodeId, View, Bounds, SelectionApi, SelectionMode, SelectionExtendKey,
  DeviceProfile, DebugSink, SnapDebugCandidate, SnapDebugWriter, HandleKind, HitShape, ViewportMoveKind, ModifierState, ResizeAnchor,
} from './vocabulary';

// ─── dependency schema ────────────────────────────────────────────────────
import type { ActiveToolContextValue } from './interactions/actions/activeToolContext';
import type { ActionTuning } from './interactions/actions/tuning';

/**
 * The dependency schema — the map of dep name → value type that
 * `Action.requires`, `DepRegistry.register`/`get` and `useDepSource` are all
 * keyed on.
 *
 * It declares the deps whose value types are routing's own (`activeTool`,
 * `menuHost`, `keymaps` and the rest below). Whoever supplies the rest merges
 * them in:
 *
 * ```ts
 * declare module '@weasel-js/routing' {
 *   interface DepSchema { selection: SelectionApi }
 * }
 * ```
 *
 * `@weasel-js/core` merges the kit's own deps this way, and a consumer adds
 * its own the same way, against `'@weasel-js/routing'` even where it imports
 * `DepSchema` from core's re-export.
 */
export interface DepSchema {
  /** The element whose input channel dispatched this action, when invoked by a surface. */
  inputSurface?: HTMLElement;
  /** Currently active tool id + hotkey-hold stack. */
  activeTool: ActiveToolContextValue;
  /** Where the host keeps its tools' option values (`ToolDef.options`).
   *  Absent: every option is its default, and the step actions do nothing. `<SceneCanvas>`
   *  always sources it, from an in-memory store when the host gives none. */
  toolOptionValues?: import('./tools/toolOptions').ToolOptionValues;
  /** The menu host of the `ActionsProvider` in scope. */
  menuHost?: import('./menus/menuHost').MenuHost;
  /** The canvas's dispatch trace, for a dep to record a mode switch into. */
  dispatchTrace?: import('./interactions/dispatcher/records/dispatchTrace').DispatchTrace;
  /** The canvas's rule context now, its surface's own camera's: what an `eligible` rule is evaluated against
   *  outside dispatch, by `ActionsRegistry.trigger`, a menu, a palette or a bar. A dispatcher given
   *  `getRuleCtx` publishes it. */
  ruleCtx?: () => import('./eligibility').RuleCtx | undefined;
  /** The keymaps open on the canvas: what a leader opens and a hint reads. */
  keymaps?: import('./keymaps/keymapStack').KeymapStack;
  /** Every selection the host holds, captured so the last operation can put it back before it reruns. */
  selectionSnapshot?: import('./interactions/actions/lastOperation').SelectionSnapshotDep;
  /** The tool the active mode starts on (`ModeDefinition.defaultTool`), when the canvas mounts it;
   *  else null. `<SceneCanvas>` sources it. */
  modeDefaultTool?: () => string | null;
}

/** Every dep name declared by anything that has merged into {@link DepSchema}. */
export type DepName = keyof DepSchema;

// Declared HERE, in the barrel, so `declare module '@weasel-js/routing'` reaches
// the declaration itself. An augmentation aimed at a module that re-exports one
// of these (`'@weasel-js/core'`) merges into a copy of it, apart from the copy the
// kit's own augmentations of routing build; which one a reference sees depends on
// the order files enter the program, so entries go missing in one program and not
// another (2026-11-15). Every augmentation targets `'@weasel-js/routing'`.


// ─── action param schema ──────────────────────────────────────────────────
/**
 * The params each action reads, by action id — what types a tuning's `params`,
 * a binding's `opts.params`, `ActionsRegistry.trigger`'s, `begin`'s and
 * `preview`'s, and what `defineAction` and `useCommand` hand the action's own
 * invoker and gates. An invocation passing params passes the whole entry, its
 * required keys included; an id with no entry takes none, except as a
 * `dynamicActionId`. Whoever ships an action merges its entry in, as with
 * {@link DepSchema}:
 *
 * ```ts
 * declare module '@weasel-js/routing' {
 *   interface ActionParamSchema { sand: { radiusPx: number } }
 * }
 * ```
 *
 * Declare an entry as a type literal, not an interface: an interface has no
 * index signature, so it is not a `Record<string, unknown>`.
 */
export interface ActionParamSchema {
  /** A keymap's leader: `hold` keeps the keymap open until Escape. */
  [id: `keymap.${string}`]: { hold?: boolean };
}

/** Tunings keyed by action id: typed by {@link ActionParamSchema} for an id it
 *  declares, `Record<string, unknown>` params for any other. */
export type ActionTunings =
  & { readonly [K in keyof ActionParamSchema]?: ActionTuning<ActionParamSchema[K]> }
  & { readonly [id: string]: ActionTuning | undefined };

// ─── overlay schema ───────────────────────────────────────────────────────
/**
 * What the kernel drawing these tools takes as an overlay. Routing never reads
 * an overlay, so it has no type of its own for one; the kernel merges its type
 * in, the same way and for the same reason as {@link DepSchema}:
 *
 * ```ts
 * declare module '@weasel-js/routing' {
 *   interface OverlaySchema { overlay: RenderLayer<unknown> }
 * }
 * ```
 *
 * `defineTool` defaults its overlay type to it, so a
 * tool it builds fits the kernel's `tools` without naming the parameter.
 */
// biome-ignore lint/suspicious/noEmptyInterface: a consumer's declaration merging fills it
export interface OverlaySchema {} // eslint-disable-line @typescript-eslint/no-empty-object-type

// ─── proposed node fields ─────────────────────────────────────────────────
/**
 * The optional fields a {@link ProposedNode} may state beyond the ones routing
 * reads: what else a node of the host's scene can carry. The kernel merges its
 * scene's in, the same way and for the same reason as {@link DepSchema}.
 */
// biome-ignore lint/suspicious/noEmptyInterface: the kernel's declaration merging fills it
export interface ProposedNodeFields {} // eslint-disable-line @typescript-eslint/no-empty-object-type

/** The overlay type merged into {@link OverlaySchema}; `unknown` when none is. */
export type KernelOverlay = OverlaySchema extends { overlay: infer O } ? O : unknown;

// ─── actions ──────────────────────────────────────────────────────────────
export type {
  Action, ActionDispatch, ActionForm, ActionLabeling, ActionPresentation, ActionSource, ActionVariant, Carried,
} from './interactions/actions/action';
export { actionItems, actionItemTitle } from './interactions/actions/actionItems';
export { actionSettingsParams, readActionSettings } from './interactions/actions/actionSettings';
export type { ActionSettings, ActionSettingsState } from './interactions/actions/actionSettings';
export type { GestureWhere, LastOperation, LastOperationStore, SelectionSnapshotDep } from './interactions/actions/lastOperation';
export type { InvocationOrigin, PressScope } from './interactions/actions/pressScope';
export type { ActionItem } from './interactions/actions/actionItems';
export { actionItemShortcuts, actionShortcuts, keySpecShortcut, keySpecShortcuts } from './interactions/actions/actionShortcuts';
export type { ActionShortcut } from './interactions/actions/actionShortcuts';
export { actionsTagged, taggedActionItems, matchActionItem } from './interactions/actions/actionTags';
// Both a const table and the union of its values, under one name.
export { actionCursor, ActionDisabledReason } from './interactions/actions/action';
export type { ActionUnavailable } from './interactions/actions/action';
export { reportRefusal, subscribeRefusals } from './interactions/actions/refusal';
export type { Refusal } from './interactions/actions/refusal';
export { actionBindings, bindAction, bindingOptionsOf } from './interactions/actions/binding';
export type { GestureBinding, BindingOf, BoundGesture, BoundSpec, BindingSource, KeyGestureSpec, WithoutKeyReach } from './interactions/actions/binding';
export { dynamicActionId } from './interactions/actions/actionIds';
export type {
  ActionParamsOf, DescriptorParams, DescriptorSettingsParams, DynamicActionId, EveryActionParams, InvokeParams, KnownActionId, NoParams,
} from './interactions/actions/actionIds';
export { defineAction } from './interactions/actions/defineAction';
export type {
  ActionMembersOf, ActionOf, ActionSettingsOf, ActionVariantOf, PreviewParamsOf, SettingsActionOf, SettingsPatch, SettingsPatchValue,
  StatedParamsMatch, VariantActionOf,
} from './interactions/actions/defineAction';
export { checkActive, checkEnabled } from './interactions/actions/actionEnabled';
export type { ActionEnabledResult } from './interactions/actions/actionEnabled';
export { createActionDeps } from './interactions/actions/buildDeps';
export { createDepRegistry, rankedDepRegistry } from './interactions/actions/depNode';
export type { DepRegistry, DepListing, DepRegisterOptions, DepSource } from './interactions/actions/depNode';
export { validateActionId, validateActionDefaultBinding } from './interactions/actions/registry';
export type { ActionsRegistry, ActionEntry, ActionsProp, ActionTuningOf } from './interactions/actions/registry';
export { resolveParams } from './interactions/actions/invoker';
export { holdPreview, holdPreviewId } from './interactions/actions/holdPreview';
export { overlaysOf } from './interactions/actions/overlay';
export { tuneAction } from './interactions/actions/tuning';
export type { ActionParams, ActionTuning, TunedBinding } from './interactions/actions/tuning';
export { bindingId, overriddenBindings, resolveBindingOverrides } from './interactions/actions/bindingOverrides';
export type { BindingOverrides, ResolvedBindingOverrides } from './interactions/actions/bindingOverrides';
export { roleReader, keysHeld, roleMods } from './interactions/actions/modifierRoles';
export { modifierStateOf } from './interactions/dispatcher/surface/inputFacts';
export type { ImmediateParams } from './interactions/dispatcher/surface/inputFacts';
export type { ModifierRole, ModifierRoles, RoleKeys, RoleRebinds } from './interactions/actions/modifierRoles';

export type {
  Point2, WorldPoint, AffordanceClaim, AffordanceHit, DragSample, InvocationCtx, BindingOptions, ActionDeps,
  OverlayRole, OngoingOverlay, OngoingHandle, PreviewData, ProposedNode, ImmediateInvoker, OngoingInvoker, Invoker, DragWatch,
} from './interactions/actions/invoker';
export {
  TOOL_OFFHAND_ID, buildToolOffhandBindings, heldKeySpec, createToolOffhandAction, offhandKeyFor,
} from './interactions/actions/toolOffhand';
export type { ToolOffhandBindingSpec } from './interactions/actions/toolOffhand';
export { BETWEEN_GESTURES } from './interactions/actions/betweenGestures';
export { eligibleNow } from './interactions/dispatcher/routes/ranking';
export { isEmptyOngoingHandle } from './interactions/dispatcher/running/inFlightGestures';
export { eligibleViewFor, enabledFor } from './interactions/actions/runGates';

// ─── dispatcher ───────────────────────────────────────────────────────────
export {
  multiTouchGestureId, pointerGestureId, createDispatcher, createDispatchTrace, createTraceRing,
} from './interactions/dispatcher/dispatcher';
export type {
  DispatchTrace, ModeSwitchLogEntry, TraceLogEntry, TraceRing, DispatcherContext, KeyReach, UiOngoingControl, UiOngoingStart,
  ResolveOnlyResult, ResolvedCandidate, ResolveAllOptions, CancelAllOptions, Dispatcher,
} from './interactions/dispatcher/dispatcher';
export * from './interactions/dispatcher/records/dispatchRecord';
export * from './interactions/dispatcher/routes/matcher';
export * from './interactions/dispatcher/routes/predicates';
export { createLongPressStore, LONG_PRESS_MS } from '@weasel-js/gestures';
export type { PendingLongPress, LongPressState, LongPressStore } from '@weasel-js/gestures';
export type { LongPressOptions } from './interactions/dispatcher/surface/longPressState';
export {
  ANY_MODS, DRAG_THRESHOLD_PX, pastDragThreshold, CONTROL_SELECTOR, isInControlWithin, isPrimaryPress, pressedElementOf,
} from '@weasel-js/gestures';
export { DEFAULT_KEYMAP_UNBOUND, gestureKitSettingsSchema, type GestureKitSettings } from './kitSettings';
export { heldWithin, openPointerSession, swallowClick, swallowNextClick, swallowRelease } from './interactions/pointerSession';
export { startThresholdDrag } from './interactions/thresholdDrag';
export { tuneToolOptions } from './tools/tuneToolOptions';
export type { ThresholdDragOptions, ThresholdDragHandle } from './interactions/thresholdDrag';
export { startCarry } from './interactions/carry';
export type { Carry, CarryCallbacks, CarryOptions, CarryPayload, CarryPointer, CarryStage } from './interactions/carry';
export { editRun } from './interactions/controlDrag';
export type {
  ControlDrag, ControlDragEnd, ControlDragRun, ControlPress, ControlRelease, EditRunOptions,
} from './interactions/controlDrag';
export { createSweepAction, createSweepDrag, SWEEP_SPEC } from './interactions/sweep';
export type { SweepBinding, SweepItem, SweepOptions, SweepPress, SweepRun, SweepSpec } from './interactions/sweep';
export type {
  PointerSession, PointerSessionOptions, PointerSessionCallbacks, PointerSessionCancelReason, SwallowClickOptions,
  SwallowReleaseOptions,
} from './interactions/pointerSession';

// ─── eligibility rule algebra ─────────────────────────────────────────────
export * from './eligibility';

// ─── contributions ────────────────────────────────────────────────────────
export type {
  Contribution, ContributionRouting, ContributionChrome, ContributionDeps, ContributionRoles, Eligibility,
  OverlayPosition, HotkeyTrigger, ToolPresentation,
} from './contributions/types';
export { liveScope } from './contributions/eligibility';
export type { EligibilityState } from './contributions/eligibility';
export type { HeldModifier } from './contributions/heldModifier';
export { assembleEntries, scopeBindings } from './contributions/assemble';
export type { AssemblyInputs } from './contributions/assemble';
export { mergeContributions } from './contributions/merge';
export { createModeMachineShortcuts, createModeShortcutsContribution, modeShortcutSpec } from './contributions/modeShortcuts';
export type { ModeMachineShortcutsOptions, ModeShortcutHandlers } from './contributions/modeShortcuts';
export { captureGesture, captureKey, createKeymapStack, describeGesture, describeKeymap, KEYMAP_HOLD, createKeymapContribution, keymapLeaderBindingId, keymapLeaderId, keymapActionShortcuts, keymapShortcuts, perKeycap, runnableBindings } from './keymaps';
export type { CaptureGestureOptions, CaptureKeyOptions, CaptureKind, CapturedSpec, DescribeKeymapOptions, KeymapDef, KeymapDescription, KeymapRow, KeymapStack, KeymapUnbound, KeymapVerdict, OpenKeymap } from './keymaps';

// ─── tools ────────────────────────────────────────────────────────────────
export type {
  Tool, AnyTool, ToolModifiers, ToolKeybinding, ToolSlot,
} from './tools/types';
export type { ToolDef } from './tools/routeTypes';
export { defineTool } from './tools/defineTool';
export { toolGaps } from './tools/toolGaps';
export {
  batchToolOptions, createToolOptionValues, heldToolOptions, keepToolOptions, setToolOption, shareToolOptions, SHARED_TOOL_OPTIONS,
  steppedOption, toolOptionActionIds, toolOptionLeaf, toolOptionNumberLeaf, toolOptionParams, toolOptionSlot, withToolOptionDefault,
} from './tools/toolOptions';
export type { ToolOptionsSpec, ToolOptionShare, ToolOptionStep, ToolOptionValues } from './tools/toolOptions';
export { stepToolOption, TOOL_GROUP, toolOptionSteps } from './tools/toolOptionSteps';
export { createWheelSteps, WHEEL_BURST_MS, WHEEL_MAX_STEPS, WHEEL_STEP_PX } from './tools/wheelSteps';
export { prefsToolOptionValues, toolOptionsPrefs } from './tools/toolOptionPrefs';
export { declaredToolShortcuts, TOOL_ACTIVATE_ID, toolKeySpec, toolShortcutsOf } from './tools/toolShortcuts';
export type { ToolShortcuts } from './tools/toolShortcuts';
export { describeShortcuts, heldToolBindings } from './tools/describeShortcuts';
export type { DescribeShortcutsOptions, HeldToolBinding, ShortcutGroup, ShortcutRow, ShortcutsDescription, ShortcutTool } from './tools/describeShortcuts';
export type { OptionedTool, ToolOptionPrefsStore, ToolOptionsPrefsSpec } from './tools/toolOptionPrefs';
export { modeDefaultToReturnTo, returnToModeDefault } from './tools/returnToModeDefault';
export { toolSet, isToolSet, toolIdsOf, withoutTools, toolSetHas, toolStacksOf } from './tools/toolSet';
export type { ToolSet, ToolSetOptions, ToolEntry } from './tools/toolSet';
export { isTool } from './tools/types';

// ─── route grammar reflection ─────────────────────────────────────────────
export * from './tools/routing';
export { findScopedConflicts, reportRouteConflicts, type ToolScopes } from './tools/routing/reflection/conflicts';

// ─── input plumbing ───────────────────────────────────────────────────────
export { activatesFocusedControl, fieldChord, focusedControlOwnsKey, historyKey, isEditableTarget, matchesKeyBinding, undoKeyStep } from './interactions/keyHelpers';
export { containsComposed, deepElementAt } from './interactions/elementAt';
export type { KeyBindingEvent } from './interactions/keyHelpers';
export type { CaptureThresholds } from './keymaps/capturePointer';
export type { KeyBinding } from './interactions/keyHelpers';
export { BROWSER_RESERVED_CHORDS, browserReservedChord, type ReservedChord } from './interactions/browserReservedKeys';
export { scratchKey, getScratch, setScratch, deleteScratch } from './interactions/scratchKey';
export type { ScratchKey, ScratchStore } from './interactions/scratchKey';
export {
  INGEST_STRING_MIMES, admitIngestMime, itemsFromFiles, itemsFromDataTransfer, itemTypesFromDataTransfer, itemsFromClipboardData,
  pendingKindOf,
} from './ingestion/ingestItems';
export type { CarriedItem, IngestItem, PendingIngestItem } from '@weasel-js/gestures';
export {
  canvasToClient, clientScaleOf, clientToCanvas, clientToCanvasRect, contentBoxOf, drawnRectOf, layoutBoxOf, scrolledPlaceOf, type LayoutBox, type ShownElement,
  type ShownScroller,
} from './viewport/clientToCanvas';
export { dlog, dwarn, isDebugEnabled } from './dlog';

// ─── menus ────────────────────────────────────────────────────────────────
export type { MenuDef, MenuWhen, MenuHit, MergedMenuDef, OwnedMenuDef } from './menus/types';
export { mergeMenuDefs, mergedMenuSchema, pickMenu } from './menus/pickMenu';
export { resolveMenu, resolveSchemaMenu } from './menus/resolveMenu';
export { createMenuHost } from './menus/menuHost';
export type { MenuHost, MenuOpenRequest, OpenMenu } from './menus/menuHost';
export type { MenuCustomAt, MenuSources } from './menus/resolveMenu';
export type { MenuAccess } from './menus/compoundRows';

export { takeSurfaceKeys } from './interactions/dispatcher/dispatchCore';
export { beginSurfaceReplay } from './interactions/dispatcher/surface/surfaceReplay';
export { observeSurfaceText, registerSurfaceTextEditor, surfaceTextEditor } from './interactions/dispatcher/surface/surfaceText';
export type {
  OpenSurfaceText, SurfaceTextContent, SurfaceTextEditor, SurfaceTextEditorHandle, SurfaceTextEnd, SurfaceTextEntry,
} from './interactions/dispatcher/surface/surfaceText';
