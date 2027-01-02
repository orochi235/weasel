/**
 * Part of the `@weasel-js/core` barrel. Paths, curves, and boolean operations.
 *
 * @packageDocumentation
 */

// ─── Paths: data, builders, hit-tests, boolean ops, pen preview ─────────────
export {
  createPathLayer, pathLayerIndexKey,
  pathPoseDescriptor,
  pathOriginProjection,
  createPathEditingOverlayLayer,
  GEOMETRY_BOUND_DATA,
  withoutGeometryBoundData,
  pathSnapGlyph,
  PATH_SNAP_LABELS,
} from '../domains/paths';
export { hasEditablePath } from '../domains/paths/editablePath';
export { pathEditTarget } from '../domains/paths/pathEditExtension';
export { pathNode, type PathNodeArgs, type PathNodePlacement, type PathNodeSpec } from '../domains/paths/pathNode';
export type {
  CreatePathLayerOptions,
  CreatePathEditingOverlayLayerOptions,
  PathEditingOverlayStyle,
  FinishedPathEdit,
  PathEditDrag,
  PathEditDragStart,
  PathEditExtension,
  PathEditFinishCtx,
  PathTransformFinishCtx,
  PathEditHandleMove,
  PathEditMark,
  PathEditMarksCtx,
  PathEditOther,
  PathEditOtherRemoval,
  PathEditOtherUpdate,
  PathEditPart,
  PathEditCommit,
  PathEditStore,
  PathEditTarget,
  AnchorMarkerShape,
  PathForm,
  PathRepresentation,
  PathInsertion,
} from '../domains/paths';
export {
  SHAPE_COUNT_RANGE,
  STAR_RATIO_RANGE,
  clampShapeGenerator,
  isShapeGenerator,
  regenerateShape,
  settleShapeGenerator,
  shapeGeneratorOf,
  shapeGeneratorPath,
  withoutShapeGenerator,
  type GeneratedShape,
  type PolygonGenerator,
  type ShapeGenerator,
  type StarGenerator,
} from '../domains/paths/shapeGenerator';
export {
  anchorFieldsOf, useAnchorFields, type AnchorFieldsApi, type SetAnchorFieldParams,
} from '../domains/paths/useAnchorFields';

// ─── Building path commands and path-edit features on core ─────────────────
export { commitOps, createCommitSelectionOps, commitSelectionFrom } from '../interactions/actions/defaultCommitAdapter';
export { slotOf } from '../core/ops/nodeOps';
export {
  pathCopy,
  pathNodesOf,
  reshapeOps,
  reshapeTo,
  operandPathNodes,
  pathOperandIds,
  pathNodeInPlane,
  hasDerivedPathGeometry,
  withPath,
  withShownPath,
  type PathNode,
} from '../interactions/actions/pathCommands/pathNodes';
export { nodeFrameOf, shownIn, shownNodeOf, storesEdits, type FramedNode, type NodeFrame } from '../domains/paths/nodeFrame';
export { anchorDataPatch, withoutAnchorData } from '../domains/paths/anchorData';
export { representationOf } from '../domains/paths/pathRepresentation';
export { segmentUnder } from '../interactions/actions/defaults/segmentUnder';
export {
  classifyPathStorage, formInUse, pathEditPathOf, resolveEditablePathOf, storeEditablePath, type EditableShape,
} from '../domains/paths/editablePath';
export { nodeOutline } from '../domains/paths/strokeOutline';
export { PATH_OVERLAY_SIZES, pathOverlayStyleOf } from '../domains/paths/anchorMarkers';

// ─── Path effects: live tween, bend, repeat, text along, roughen, zigzag, pucker ────
export {
  createPathEffectDerivations,
  PATH_EFFECT,
  PATH_EFFECT_KINDS,
  isPathEffectKind,
  foundHiddenIn,
  withFoundHidden,
  pathEffectFault,
  pathEffectNode,
  pathEffectOf,
  pathEffectParts,
  registeredPathEffects,
  noteFontRead,
  derivedPartsOf,
  pathFromParts,
  resolvePartPaint,
  textAlongParts,
} from '../core/scene/pathEffects';
export type {
  BendAlongEffect,
  TweenEffect,
  DerivedPart,
  EffectBand,
  EffectItem,
  EffectSource,
  EffectSourceReader,
  PathEffectDerivations,
  PathEffect,
  PathEffectOptions,
  PuckerBloatEffect,
  RepeatAlongEffect,
  RoughenEffect,
  TextAlongEffect,
  ZigzagEffect,
} from '../core/scene/pathEffects';
export { PATH_EFFECT_DERIVATIONS, readEffectSource, withPathEffectsRegistry } from '../domains/pathEffects';
export { effectSourceFor, effectsShowing, type EffectSourceRole } from '../domains/pathEffects/effectSources';
export { hiddenSourcesTakenWith, sourcesHiddenBy } from '../domains/pathEffects/hiddenSources';
export { sourcesOf } from '../core/scene/derived/dependents';
export { useEffectSourcesLayer } from '../domains/pathEffects/useEffectSourcesLayer';

