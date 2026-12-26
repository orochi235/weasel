/**
 * `@weasel-js/path-tools` — path-editing tools for a weasel canvas, each
 * family a `FeaturePreset` an app turns on beside core's. The presets are on
 * `@weasel-js/path-tools/presets`: `features={[presets.draw, pathTools.pathTools]}`,
 * with `presets` from `@weasel-js/editing/presets`, turns on every family but Drape
 * and handle snapping, which an app adds on their own: Drape with `createDrapePreset`
 * from this package's root, `@weasel-js/path-tools`, and handle snapping with
 * `pathTools.handleSnap` from the presets subpath. Or turn the families on one at a time.
 *
 * @packageDocumentation
 */
// Brings the `ActionParamSchema` entries for this package's actions into the
// declarations; `import type` so the bundle carries nothing for it.
import type {} from './actionParamSchema';

export {
  createConstraintsPreset, createCurvatureCombPreset, createDrapePreset, createFilletPreset, createHandleSnapPreset,
  createPathStructurePreset, createPoisePreset,
} from './featurePresets';
export type {
  ActionParamSchema, EditPathEffectKindParams, EditPathEffectMixedParams, EditPathEffectParams, OffsetPathParams,
  PathEffectKindParams, PathEffectParams, SetFilletsParams, TweenParams,
} from './actionParamSchema';
export { pathToolsKitSettingsSchema, type PathToolsKitTargetSettings } from './kitSettings';

// ─── Path edit ─────────────────────────────────────────────────────────────
export { ANCHORS_TOOL_ID, anchorsTool } from './pathEdit/anchorsTool';
export { editAnchorsAction } from './pathEdit/editAnchors/editAnchors';
export { hitAnchor, type AnchorHit } from './pathEdit/editAnchors/handles';
export {
  finishPathEditFrame, finishedChange, createPathEditPreview, pressedPathHolds, type PathEditFrame, type PathEditPreview, type PathStorageKind,
} from './pathEdit/editAnchors/preview';
export { editedPathSymmetries } from './pathEdit/editAnchors/symmetry';
export { HANDLE_LOCK_ROLES, locksInForce } from './pathEdit/editAnchors/handleDrag';
export {
  anchorEditWouldChange, anchorFrameWouldChange, commitAnchorEdit, commitAnchorFrame, deleteAnchorsAction,
  openPathEditOf, requiresAnchorSelection, selectAnchorAction,
} from './pathEdit/anchorEditing';
export {
  nudgeAnchorsDownAction, nudgeAnchorsLeftAction, nudgeAnchorsRightAction, nudgeAnchorsUpAction,
} from './pathEdit/anchorNudge';
export { createHandleEditAction, type HandleEdit, type HandleScope } from './pathEdit/anchorHandles';
export { anchorJoinFrame, joinSelectedAnchors, type AnchorEdit } from './pathEdit/anchorJoin';
export { deleteSelectedMark, editTargetOf, markUnder } from './pathEdit/pathEditMarks';

// ─── Path commands and outlines ────────────────────────────────────────────
export { createJoinPathsAction, planJoin, type JoinPlan } from './pathCommands/cutJoin';
export { releaseCompoundAction } from './pathCommands/releaseCompound';
export { DEFAULT_SIMPLIFY_TOLERANCE, OFFSET_PATH_PARAMS, SIMPLIFY_PATH_PARAMS } from './pathCommands/simplifyOffset';
export { createLivePathEditAction, type LivePathEdit, type LivePathEditSpec, type TrackedPathEdit } from './pathCommands/livePathEdit';
export {
  applyCreateOutlines, type CreateOutlinesAdapter, type CreateOutlinesReads, type CreateOutlinesResult, type OutlinePaint, type OutlinePathSpec,
} from './outlines/createOutlines';
export { applyOutlineStroke, type OutlineStrokeResult } from './outlines/outlineStroke';
export { useCreateOutlinesAdapter } from './outlines/useCreateOutlinesAdapter';
export { createSceneOutlinesAdapter, useCreateOutlinesAdapterDepSource } from './outlines/sceneOutlinesAdapter';
export { createOutlinesAction, runCreateOutlines, type OutlinesDiscarded } from './outlines/createOutlinesAction';
export { outlineStrokeAction } from './outlines/outlineStrokeAction';

// ─── The pen, the pencil, and the knife ────────────────────────────────────
export {
  usePenTool, type PenContinuation, type PenDraftAnchor, type PenScratch, type PenSubpath, type UsePenToolOptions,
} from './pen/usePenTool';
export type { PenPlane } from './pen/penTargets';
export { PEN_TOOL_OPTIONS } from './pen/penOptions';
export {
  createPenPreviewLayer, PEN_CLOSE_HIT_PX, type CreatePenPreviewLayerOptions, type PenPreviewStyle,
} from './pen/penPreviewLayer';
export { PENCIL_TOOL_OPTIONS, usePencilTool, type PencilPoint } from './pencil/usePencilTool';
export { createSliceAction, sliceAction } from './slice/slice';
export { slicePaths, SLICE_PATHS_REQUIRES, type SliceCommit, type SliceOptions } from './slice/slicePaths';
export { useSliceTool, type SliceScratch, type UseSliceToolOptions } from './slice/useSliceTool';

// ─── Actions ───────────────────────────────────────────────────────────────
export { SAND_PARAMS, SAND_RADIUS_PX, sandAction, type SandParams } from './sand/sand';
export { SAND_TOOL_OPTIONS, useSandTool, type UseSandToolOptions } from './sand/useSandTool';
export { handleLockAngleAction, handleLockLengthAction } from './handleLocks/handleLocks';
export {
  BRIDGE_PARAMS, bridgeAnchorsAction, bridgePathsAction, bridgeTensionOf, DEFAULT_BRIDGE_TENSION,
} from './bridge/bridge';
export { planSnip, SNIP_PATH_PARAMS, snipPathAction } from './snip/snip';
export { REACH_TO_MEET_PARAMS, reachToMeetAction, type ReachToMeetParams } from './reach/reachToMeet';
export { TUG_PATH_PARAMS, tugPathAction, type TugPathParams } from './tug/tugPath';
export { useTugTool } from './tug/useTugTool';
export {
  overlayShown, showPoiseAction, showCombAction, showFilletsAction, showDirectionAction,
  createOverlayToggleAction,
} from './overlays/showOverlay';
export {
  DEFAULT_KNEAD_RADIUS_PX, DEFAULT_KNEAD_STRENGTH, KNEAD_PARAMS, kneadAction, type KneadParams,
} from './knead/knead';
export { fairAnchorsAction } from './fairing/fairing';
export { reversePathAction, setPathStartAction } from './pathStructure/pathStructure';
export { convertSegmentAtAction, convertSegmentsAction } from './segmentType/convertSegments';
export {
  growAnchorSelectionAction, invertAnchorSelectionAction, SELECT_EVERY_NTH_ANCHOR_PARAMS, selectCornerAnchorsAction,
  selectEveryNthAnchorAction, selectSmoothAnchorsAction, shrinkAnchorSelectionAction,
} from './anchorSelect/anchorSelect';
export { RESAMPLE_PARAMS, resamplePathAction, type ResamplePathParams } from './resample/resample';
export { ADD_EXTREMES_PARAMS, addExtremeAnchorsAction, type AddExtremesParams } from './extremes/addExtremes';
export { poiseHandlesAction, equalizeHandlesAction } from './poise/poiseHandles';
export {
  CONSTRAINT_KIND_LABELS, constrainAnchorsAction, constraintsForAnchors, deleteConstraintAction, unconstrainAnchorsAction,
  type ConstrainAnchorsParams,
} from './constraints/anchorConstraints';
export {
  bendAlongAction, tweenAction, editPathEffectAction, expandPathEffectAction, puckerBloatAction, repeatAlongAction,
  roughenAction, textAlongAction, zigzagAction,
} from './pathEffects/actions';
export { releasePathEffectAction, setEffectPathAction } from './pathEffects/retarget';
export { releaseTweenSpineAction, setTweenSpineAction } from './pathEffects/spine';
export { configureWarpAction, expandWarpAction, warpHandleScratchOf, type WarpHandleScratch } from './warp/warpActions';
export { WARP_SETTINGS_SCHEMA, warpSettingsForm } from './warp/warpSettingsForm';
export { configureWarpParams, settingsOfWarp, WARP_SETTING_FIELDS, warpDragParams } from './warp/warpParams';
export { PATH_EFFECT_SETTINGS_SCHEMA, pathEffectSettingsForm } from './pathEffects/settingsForm';
export { PATH_EFFECT_PARAMS } from './pathEffects/effectForms';
export {
  FILLET_SHAPE_OPTIONS, DEFAULT_FILLET_SHAPE, EDIT_FILLET_PARAMS, editFilletAction, type EditFilletParams,
} from './fillet/editFillet';
export {
  CYCLE_FILLET_PARAMS, cycleFilletAction, DEFAULT_FILLET_TRIM_SHARE, setFilletsAction, type CycleFilletParams,
} from './fillet/filletCommands';

// ─── Tools ─────────────────────────────────────────────────────────────────
export { useSnipTool, type UseSnipToolOptions } from './snip/useSnipTool';
export { useReachTool, type UseReachToolOptions } from './reach/useReachTool';
export { KNEAD_TOOL_OPTIONS, useKneadTool, type UseKneadToolOptions } from './knead/useKneadTool';
export type { StrokeClickToolOptions } from './shared/strokeClickTool';
export {
  usePlaneWarpTool, useClothWarpTool, usePinWarpTool,
  type UsePlaneWarpToolOptions, type UseClothWarpToolOptions, type UsePinWarpToolOptions, type WarpTool, type WarpToolOptions,
} from './warp/useWarpTool';
export { warpLayerId } from './warp/warpHandles';
export {
  facesAlong, planShapeBuilder, useShapeBuilderTool,
  type ShapeBuilderFace, type ShapeBuilderMode, type ShapeBuilderPlan, type UseShapeBuilderToolOptions,
} from './shapeBuilder';
export {
  useGirthTool, createGirthOverlay, createGirthActions, DEFAULT_GIRTH_REACH_PX, GIRTH_CLEAR_ID, GIRTH_DRAG_ID,
  GIRTH_DRAG_PARAMS, GIRTH_HOVER_ID, GIRTH_UNHOVER_ID, type GirthDragParams, type GirthDragShown, type UseGirthToolOptions, type GirthEdgeHit, type GirthEnv, type GirthFocus, type GirthGrip, type GirthTarget, type PathPlace,
} from './girth';

// ─── Spiro curves ──────────────────────────────────────────────────────────
export * from './spiro';

// ─── Path-edit chrome ──────────────────────────────────────────────────────
export { PATH_TOOL_COLORS } from './chromeColors';
export { combCommands, createCombExtension, PATH_COMB_CHROME_ID, type PathEditCombOptions } from './comb/comb';
export { poiseCommands, createPoiseExtension, PATH_POISE_CHROME_ID, type PathEditPoiseStyle } from './poise/poiseMarks';
export {
  CONSTRAINTS_EXTENSION_ID, createConstraintsExtension, selectedConstraintOf, setConstraints,
} from './constraints/constraintsExtension';
export {
  brokenConstraintLink, brokenConstraintLinks, constraintLinkConflictsOf, constraintLinkNode, constraintLinkOf,
  type BrokenConstraintLink, type ConstraintLinkData, type ConstraintLinkNodeOptions,
} from './constraints/constraintLinks';
export {
  LINK_ANCHOR_PARAMS, linkAnchorAction, linkConstraint, linkTargetAt, type LinkAnchorParams, type LinkTarget,
} from './constraints/linkAnchor';
export {
  CONSTRAINT_LINK_MARKS_ID, constraintLinkMarks, createConstraintLinkMarks,
} from './constraints/constraintLinkMarks';
export type { ConstraintGlyphStyle } from './constraints/constraintGlyphs';
export { createMarkOccupancy, type MarkOccupancy } from './constraints/constraintMarkPlaces';
export {
  FILLET_WIDGET_STANDOFF_PX, filletWidgetCommands, filletWidgetFrames, createFilletWidgetsExtension,
  PATH_FILLETS_CHROME_ID, type FilletWidgetStyle,
} from './fillet/filletWidgets';
export {
  createDirectionExtension, directionCommands, PATH_DIRECTION_CHROME_ID, type PathDirectionStyle,
} from './pathStructure/directionMarks';

// ─── Path-edit drags ───────────────────────────────────────────────────────
export {
  createHandleSnapExtension, handleSnapSource, type HandleSnapOptions, type HandleSnapOptionsInput,
} from './handleSnap/handleSnap';
export { createDrapeExtension, type DrapeOptions } from './drape/drape';

// ─── Panels ────────────────────────────────────────────────────────────────
export {
  FILLET_CONTROLS, FILLET_CONTROLS_PROMPT, FILLET_K_SLIDER_RANGE, filletControlsParams, filletControlsState,
  type FilletControlsState,
} from './fillet/filletControls';
export {
  useFilletControls, type FilletControlsScene, type FilletControlsSelection, type UseFilletControlsReturn,
} from './fillet/useFilletControls';

// ─── Data the tools keep on a node ─────────────────────────────────────────
export { constraintAxisOf, constraintConflictsOf, constraintsOf } from './constraints/pathConstraints';
export {
  heldPathWarpOf, resolvePathWarp, withoutPathWarp, type HeldPathWarp, type ResolvedPathWarp,
} from './warp/pathWarp';
export {
  DEFAULT_CLOTH_SIZE, DEFAULT_WARP_TOLERANCE, withPathWarp, type ConfigureWarpParams, type WarpKind, type WarpSettings,
} from './warp/warpTargets';
export type { StrokePressParams } from './shared/scenePaths';

// Carries path-tools' IconName augmentation into the published declarations.
export type { PathToolsIconName } from './icons.gen';

export {
  WARP_TOOLS, RESHAPE_TOOLS, PATH_EDIT_TOOLS, DRAW_TOOLS, SLICE_TOOLS, PATH_TOOLS_TOOLS, usePathEditTools, usePathToolsTools,
  type PathEditToolId, type PathToolId,
} from './toolSets';
export {
  createPathEditHost, type PathEditHostOptions, type PathEditModeReader, type PathEditModes, type PathEditStore, type PathEditModeTarget,
} from './host/createPathEditHost';
export { createMachinePathEditHost, type MachinePathEditHostOptions } from './host/createMachinePathEditHost';
export { usePathEditMode, type PathEditMode, type UsePathEditModeOptions } from './host/usePathEditMode';
export {
  pathEditAidsSchema, pathEditAidsVisibility, PATH_EDIT_AID_CHROME_IDS, type PathEditAids,
} from './pathEdit/aidSettings';
