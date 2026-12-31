/**
 * Seams for tests in other packages: registries' reset hooks (named `…ForTests`), fixtures,
 * property-test drivers, and canvas internals with their option and result types.
 *
 * The stroke-marker and content-handler registries are global module state,
 * so a test that registers into one has to be able to put it back (the
 * paint-kind registry's reset is `@weasel-js/paint-kinds/test-seams`). Path edit's dep source and a stub of its dep let a package
 * building on path edit test against the real thing, and a fake adapter's
 * flat tree lets one test a commit through ops. A snap session built straight
 * from a scene lets a package's snap source be tested without mounting a
 * canvas. These live here rather than on the package barrel so that reaching
 * for them is a deliberate import of a test surface, not something an
 * application finds by autocomplete.
 *
 * @packageDocumentation
 */

export { _resetMarkersForTests } from '@weasel-js/stroke/test-seams';
export { makeEditAnchorsDep as createEditAnchorsDepForTests, stubDeps as stubDepsForTests } from 'interactions/actions/testUtils';
export {
  useEditAnchorsDepSource as useEditAnchorsDepSourceForTests, type EditAnchorsStateRef,
} from 'canvas/deps/editAnchors';
export type { PathEditState } from 'domains/paths/pathEditState';
export { rootsTree as rootsTreeForTests } from 'core/adapters/testing/rootsTree';
export {
  createSnapSession2d as createSnapSession2dForTests, type SnapSession2dOptions,
} from 'domains/snap/sceneSession2d';
export {
  gridSource as gridSnapSourceForTests, sceneOfPaths as sceneOfPathsForTests, sessionDep as snapSessionDepForTests,
} from 'domains/snap/testing/sessionDep';

export { FRAME_FIXTURE_IDS as FRAME_FIXTURE_IDSForTests, FRAME_FIXTURE_LOCAL as FRAME_FIXTURE_LOCALForTests, expectSamePose as expectSamePoseForTests, makeFrameFixture as makeFrameFixtureForTests } from '../core/scene/posing/frameFixture';

export { runs as pbtRunsForTests, tally as pbtTallyForTests, timeoutFor as pbtTimeoutForTests } from 'interactions/actions/pbtScene.fixture';

export { CIRCLE_POSE_DESCRIPTOR as CIRCLE_POSE_DESCRIPTORForTests, circle as circleForTests } from '../core/geometry/circlePose.fixture';
export type { CirclePose as CirclePoseForTests } from '../core/geometry/circlePose.fixture';
export { FRAME_FIXTURE_WORLD as FRAME_FIXTURE_WORLDForTests } from '../core/scene/posing/frameFixture';
export { _resetContentHandlersForTests } from 'domains/ingestion/contentHandlers';
export type { FrameFixtureData as FrameFixtureDataForTests, FrameFixtureLayer as FrameFixtureLayerForTests } from '../core/scene/posing/frameFixture';

export { assertFinite as assertFiniteForTests, drive as driveForTests } from '../interactions/actions/drag.pbt.fixture';
export type { Pt as PtForTests } from '../interactions/actions/drag.pbt.fixture';
export { depsOf as depsOfForTests, makeScene as makeSceneForTests } from '../interactions/actions/pbtScene.fixture';
export type { TestScene as TestSceneForTests } from '../interactions/actions/pbtScene.fixture';

export { ON_PAGE as ON_PAGEForTests, PAGE_A as PAGE_AForTests, PAGE_B as PAGE_BForTests, pagedScene as pagedSceneForTests } from '../core/pages/pagedFixture';
export { lineSource as lineSourceForTests } from '../domains/snap/testing/sessionDep';
export { dragCtx as dragCtxForTests, handleAffordance as handleAffordanceForTests } from '../interactions/actions/drag.pbt.fixture';
export type { Gesture as GestureForTests } from '../interactions/actions/drag.pbt.fixture';
export { heldPose as heldPoseForTests, moveEnd as moveEndForTests } from '../interactions/actions/testUtils';

export { createGestureSource as createGestureSourceForTests } from '../canvas/SceneCanvas/dispatcherGestureBounds';
export { usePreviewGhostLayer as usePreviewGhostLayerForTests } from '../canvas/SceneCanvas/usePreviewGhostLayer';

export { pointRegionScreenArea as pointRegionScreenAreaForTests } from '../affordances/hitAffordanceRegions';

export { mergeLayersWithDefaults as mergeLayersWithDefaultsForTests } from '../canvas/SceneCanvas/SceneCanvas';
export { useSelectionOverlayLayer as useSelectionOverlayLayerForTests } from '../canvas/SceneCanvas/useSelectionOverlayLayer';
export { buildAffordanceAt as buildAffordanceAtForTests, chromeAffordances as chromeAffordancesForTests } from '../canvas/hitTargets/affordanceAt';
export { createSlopsDebugLayer as createSlopsDebugLayerForTests } from '../canvas/layers/slopsDebugLayer';
export { useViewHelpers as useViewHelpersForTests } from '../canvas/viewWiring/useViewHelpers';
export type { UseViewHelpersOptions as UseViewHelpersOptionsForTests } from '../canvas/viewWiring/useViewHelpers';
export { ViewInputsProvider as ViewInputsProviderForTests } from '../canvas/subviews/viewInputs';
export { ViewRegistryProvider as ViewRegistryProviderForTests, useOptionalViewRegistry as useOptionalViewRegistryForTests } from '../canvas/subviews/viewRegistry';
export type { ViewRegistry as ViewRegistryForTests } from '../canvas/subviews/viewRegistry';
export { targetSizesPx as targetSizesPxForTests } from '../core/device/targets';
export type { TargetSizesPx as TargetSizesPxForTests } from '../core/device/targets';

export { getContentHandlers as getContentHandlersForTests } from '../domains/ingestion/contentHandlers';

export { dispatcherInsertBounds as dispatcherInsertBoundsForTests } from '../canvas/SceneCanvas/dispatcherGestureBounds';
export { presetActions as presetActionsForTests, presetAmbient as presetAmbientForTests, presetBuiltinTools as presetBuiltinToolsForTests, presetChromeRules as presetChromeRulesForTests, presetOwnTools as presetOwnToolsForTests, presetToolIds as presetToolIdsForTests, resolveFeatures as resolveFeaturesForTests } from '../canvas/SceneCanvas/features';
export { layersOverPresets as layersOverPresetsForTests } from '../canvas/SceneCanvas/mergeLayers';
export { useDispatcherOverlayLayer as useDispatcherOverlayLayerForTests } from '../canvas/SceneCanvas/useDispatcherOverlayLayer';
export { buildSceneLayer as buildSceneLayerForTests } from '../canvas/sceneSlot/buildSceneLayer';
export { siteIn as siteInForTests } from '../canvas/deps/insertSite';
export { useOptionalViewInputs as useOptionalViewInputsForTests } from '../canvas/subviews/viewInputs';
export type { SurfaceViewInputs as SurfaceViewInputsForTests } from '../canvas/subviews/viewInputs';
export { legalSelection as legalSelectionForTests, settleSelection as settleSelectionForTests } from '../core/selection/legalSelection';

export {
  buildDrawnScene as buildDrawnSceneForTests, drawnSpecFrom as drawnSpecFromForTests, nodeOfColor as nodeOfColorForTests, without as withoutForTests,
} from '../canvas/testing/drawnScene.fixture';
export type { DrawInt as DrawIntForTests, DrawnNodeSpec as DrawnNodeSpecForTests, DrawnScene as DrawnSceneForTests, DrawnSpec as DrawnSpecForTests } from '../canvas/testing/drawnScene.fixture';
export {
  carried as carriedForTests, isOperand as isOperandForTests, itemsOf as itemsOfForTests, modelParts as modelPartsForTests,
  rounded as roundedForTests, seenItems as seenItemsForTests, selfAndAbove as selfAndAboveForTests, unionOfItems as unionOfItemsForTests,
} from '../canvas/testing/drawnItems.fixture';
export type { DrawnItem as DrawnItemForTests } from '../canvas/testing/drawnItems.fixture';
export { modelLocked as modelLockedForTests, nodeIdOf as nodeIdOfForTests } from '../canvas/testing/boxScene.fixture';

export type { BuildAffordanceAtOptions, ChromeAffordanceOptions } from '../canvas/hitTargets/affordanceAt';
export type { ChromeCaps, ViewRuleInputs } from '../domains/chrome-caps/useChromeCaps';
export type { CreateSlopsDebugLayerOptions } from '../canvas/layers/slopsDebugLayer';
export type { DispatcherOverlayStyle } from '../canvas/SceneCanvas/useDispatcherOverlayLayer';
export type { EnabledPresets } from '../canvas/SceneCanvas/features';
export type { HierarchicalAdapter } from '../canvas/sceneSlot/buildSceneTree';
export type { PickView } from '../canvas/SceneCanvas/useScenePickers';
export type { Selectable } from '../core/selection/legalSelection';
export type { SurfaceHandle, ViewRegistration } from '../canvas/subviews/viewRegistry';
export type { ViewMarkerRegistry } from '../canvas/subviews/viewMarkers';
export type { ViewHelpersBundle } from '../canvas/viewWiring/useViewHelpers';
