/**
 * Part of the `@weasel-js/core` barrel. The canvas's layer slots, presets, node traits, and contributions.
 *
 * @packageDocumentation
 */

export { createPaintedCursorLayer, PAINTED_CURSOR_LAYER_ID } from '../canvas/layers/paintedCursorLayer';
export type {
  LayersMap,
  CanvasLayers,
  SceneSlotLayers,
  SelectionOverlaySlotConfig,
  PathEditingOverlaySlotConfig,
  DispatcherOverlaySlotConfig,
  LayerSlotValue,
  StandardSlotConfig,
} from '../canvas/layers/layerSlots';
export type { SceneSlotConfig } from '../canvas/sceneSlot/buildSceneLayer';
export type { DispatcherOverlayStyle } from '../canvas/SceneCanvas/useDispatcherOverlayLayer';
export type { BuiltinToolId } from '../canvas/SceneCanvas/SceneCanvas';
export type { FeatureBindingOptions, FeaturePreset, PresetBuild, PresetComponentProps, PresetNodeShape } from '../canvas/SceneCanvas/features';
export type { CanvasPickers, PresetBuildContext } from '../canvas/SceneCanvas/presetBuild';
export type { SceneCanvasToolOptions } from '../canvas/SceneCanvas/toolProps';
export {
  createNodeKindPreset, nodeTraitsOf, type NodeKindPresetSpec, type NodeTraitBase, type NodeTraits,
} from '../canvas/SceneCanvas/nodeTraits';
export { describePresets, isAtom } from '../canvas/SceneCanvas/describePresets';
export { rotateAboutAabbCenter, VIEW_TOOLS } from '../canvas/SceneCanvas/SceneCanvas';
export { BASELINE_ACTIONS, BASELINE_ACTION_IDS, PRESET_CHROME, PRESET_OWNED_CHROME } from '../canvas/SceneCanvas/presets';
export { KIT_SHAPE_KINDS, kitShapeKindsOf, SHAPE_KINDS } from '../core/shapeKinds';
export type {
  BuiltinShapeToolId, KitInsertShape, ShapeKind, ShapeKindDescriptor, ShapeKindFlag, ShapeKindsWhere,
} from '../core/shapeKinds';
export type { InsertExtrasByKind, InsertNodeFactory, InsertNodeFactories, InsertedGroup, InsertedNode, KitInsertExtrasByKind, KitInsertKind, PreviewPathsDep } from '../canvas/deps';
export { useTransformFollower } from '../canvas/deps';
export type {
  SceneToAdapterOptions,
  SceneAdapterSelection,
} from '../canvas/sceneAdapter/sceneAdapter';
export type { Contribution, ContributionChrome } from '../tools/overlayBinding';
export { mergeContributions } from '../canvas/extension/surfaceContribution';
export type { SurfaceContribution, ContributionDepReader, ContributionFrameCtx } from '../canvas/extension/surfaceContribution';
export { KIT_VERSIONS, checkRequirements, satisfiesRange } from '../canvas/extension/kitRequirements';
export type { KitVersions, KitRequirements, RequirementMismatch } from '../canvas/extension/kitRequirements';
export type { VersionCheck } from '../canvas/SceneCanvas/useContributionRoles';
export type { InsertOverlayStyle } from '../tools/builtin/marquee';
export type { InsertPoint } from '../interactions/gestures/types';
export type {
  AnimateToBoundsOptions,
  ViewAnimationApi,
  ViewAnimationOptions,
  ViewChannel,
} from '../core/viewport/useViewAnimation';
export type { UseHandToolOptions } from '../tools/builtin/hand/useHandTool';
export type { UseSceneTrivialOptions } from '../core/scene/useScene';
export type { DefaultLayer } from '../core/scene/trivialScene';
export { shapePathOf } from '../canvas/nodeShapes/shapePainter';
export { paintsGroupBox, type GroupBoxData } from '../canvas/nodeShapes/groupBoxPainter';
