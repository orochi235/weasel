/**
 * Part of the `@weasel-js/core` barrel. The scene, its ops, history, groups, and adapters.
 *
 * @packageDocumentation
 */

// ─── Op model: every scene mutation routes through here ─────────────────────
export { applyOpsTo, dispatchApplyBatch } from '../core/applyOps';
export type { ApplyOps } from '../core/applyOps';
export type { SetPoseArgs } from '../core/ops/setPose';
export type { ArrangeArgs, ArrangedPose } from '../core/ops/arrange';
export type { ReparentArgs } from '../core/ops/reparent';
export type { InsertOp, InsertArgs } from '../core/ops/create';
export type { DeleteArgs, PlacedNode } from '../core/ops/delete';
export type { NodeFnKeys, NodeFnOpKey, RecordedFn } from '../core/scene/nodeFields/nodeFnFields';
export type { SetSelectionArgs } from '../core/ops/select';
export type { SetTextArgs } from '../core/ops/setText';
export type { SetDataArgs } from '../core/ops/setData';
export type { HeldLayer, SetLayerArgs } from '../core/ops/setLayer';
export type { SetDependsOnArgs } from '../core/ops/setDependsOn';
export type { NodeFlagArgs } from '../core/ops/nodeFlags';
export type { LaidOutPose, SetLayoutArgs, LayoutRef } from '../core/ops/setLayout';
export type {
  ReorderDirection, ReorderArgs, MoveToIndexArgs, ReorderRestoreEntry, ChildOrder, SetChildOrderArgs,
} from '../core/ops/reorder';
export type { SetPathFields, SetPathArgs } from '../core/ops/setPath';
export { writesLocked, writtenBy, type WrittenNode } from '../core/ops/writtenBy';
export { locateChild, type ChildPosition, type ParentedReader, type SiblingSlot } from '../core/ops/slot';
export { createOpRegistry, defaultOpRegistry, registerOpFactory } from '../core/ops/registry';
export type { CreateOpRegistryOptions, OpFactory, OpRegistry } from '../core/ops/registry';

// ─── Mixed sentinel: cross-cutting "these values disagree" marker ──────────
export { MIXED } from '@weasel-js/registry';
export type { Mixed } from '@weasel-js/registry';

// ─── Group/parent composition: world pose, rebase, ordered groups ───────────
export {
  childFrameAt,
  composeChildFrame,
  composesFrames,
  composeWorldPose,
  frameInverts,
  composeRectPose,
  decomposeRectPose,
  composeRigidPose,
  decomposeRigidPose,
  rebaseLocalPose,
  scrollRectPose,
  scrollRigidPose,
  translateRectPose,
  worldPoseLookup,
  IDENTITY_POSE_COMPOSITION,
  RECT_POSE_COMPOSITION,
  RIGID_POSE_COMPOSITION,
} from 'core/scene/posing/composePose';
export type { PoseAdapter, PoseComposition, PoseClosure, ScrollOffset } from 'core/scene/posing/composePose';
export { scenePoseAdapter, sceneViewPoseAdapter } from 'core/scene/store/scenePoseAdapter';
export { createScrollOffsets, scrolledFrames, viewPoseAdapter } from 'core/scene/layout/scrollOffsets';
export type { SceneScroll, ScrollOffsets, ScrollSource } from 'core/scene/layout/scrollOffsets';
export { carriedDescendants, heldInFrame, sceneCarrySource } from 'core/scene/posing/carryDescendants';
export type { CarrySource } from 'core/scene/posing/carryDescendants';
export { createNestedHitTester } from 'canvas/hitTargets/nestedHit';
export { unionOfChildrenVia } from 'core/scene/posing/unionOfChildren';
export type {
  NestedHitAdapter,
  NestedHitOptions,
  NestedHitTester,
} from 'canvas/hitTargets/nestedHit';

// ─── Groups: union the bounds of a node set ─────────────────────────────────
export { copyBoundsAtLevels } from '../core/geometry/copyBounds';
export { unionBounds, unionAabb, axisAlignedBounds, positiveBox } from '../core/geometry/unionBounds';
export type { RectPose } from '../core/geometry/unionBounds';

// ─── Undo history: createHistory + entry shape ──────────────────────────────
// Core's `createHistory` stands in for the engine's own: the wrapper restores
// ops through an op registry (see ./core/ops/createHistory). The engine's
// types are named rather than `export *`: esbuild cannot enumerate a star
// re-export across a package boundary and emits no binding for it.
export { createHistory, type CreateHistoryOptions } from '../core/ops/createHistory';
export { HistoryRestoreError, withoutSerializedOps } from '@weasel-js/history';
export type {
  History,
  HistoryRecovery,
  HistoryRestoreReport,
  RebuildContext,
  RebuildOp,
  RestoreOptions,
  UnresolvableOp,
  UnresolvedOp,
  HistoryEntry,
  EvictedEntry,
  ReplayMemory,
  SerializedOp,
  SerializedHistoryEntry,
  SerializedHistory,
  SerializeOptions,
  HistoryLogger,
  HistorySelection,
  HistoryBranch,
  HistoryStep,
  RecordEntryOptions,
  HistoryBatchOptions,
  Op,
  Journal,
  BeginJournalOptions,
  SwapArgs,
  SwapOpOptions,
} from '@weasel-js/history';

// ─── Adapters: the contracts the interaction layer reads ────────────────────
export * from '../core/adapters/types';

// ─── Scene primitive (kit-owned tree of marks and groups) ──────────────
export {
  createScene, loadScene, savedNodeKind, specsFromSerialized, isSerializedScene, localizeInScene, localizeWorldPoses, worldPosesOf, sceneHistorySelection, useScene, createEditingSession, isEditingSession, useEditingSession, asNodeId, hasChildren, isLeaf, statedFields, SCENE_HISTORY_FORM,
  createPoseFeed, createPoseOverrides, definesFrame, derivedDepOf, derivedPose, documentDepOf, documentOf, documentPose, effectivePose, nodeAsShown, nodesAsShown, shownLookup,
  CLIP_NOTHING, UNION_OF_CHILDREN, clipNothing, unionOfChildren, SceneArrivalRefused, SnapshotKeyError, SnapshotShapeError, reconcileSpecs, sceneDeclaredScopes, sceneMagnification, sceneSharedUnitScopes, sceneUnitScopes,
  BOOLEAN_OF_CHILDREN, booleanOfChildren, booleanOpOf, booleanGroupFields, RestoredOpError, SceneMembershipError,
} from '../core/scene';
export { renderOrderCompare } from '../core/scene/layers/renderRank';
export type { BooleanShapeOp, EditingSession, EditingSessionOptions, PlacedSpec, PoseSource, PosedNode, ScopedScene, ShownDataSource, ShownOverridesSource } from '../core/scene';
export type {
  AddLayerSpec,
  AddNodeSpec,
  RemoveOptions,
  Bivariant,
  ClipFromPoseFn,
  CopiesFromPoseFn,
  DerivedDep,
  DerivePathFn,
  DerivePoseFn,
  GroupNode,
  FeedDelta,
  FeedNode,
  LayerRecord,
  LayoutFrame,
  LayoutMove,
  MarkNode,
  Node as SceneNode,
  NodeClip,
  NodeId,
  PoseFeed,
  SceneTouches,
  PoseOverride,
  PoseHold,
  PoseOverrides,
  PoseRemoval,
  PoseWrite,
  PoseWriteOrigin,
  RegisteredOp,
  RemovedNode,
  Scene,
  SceneArrivalHandler,
  SceneBatchOptions,
  SceneEditPass,
  SceneEditPassOptions,
  SceneEditSummary,
  SceneHistory,
  SceneLandingHooks,
  ScenePoseReports,
  SceneRegistry,
  NodeUpgrade,
  SavedNode,
  SerializedLayer,
  SerializedNode,
  SerializedNodeV1,
  SerializedScene,
  SerializedSceneV1,
  SerializedSceneV2,
  SavedScene,
  SkippedKey,
  NodeFnFieldName,
  SpecsFromSerializedOptions,
  StatedNodeFields,
  V1Classifier,
  SerializedSceneHistory,
  SystemLayerRecord,
  SystemLayerSpec,
  UserLayerRecord,
  LoadSceneOptions,
  SceneOptions,
  UseSceneOptions,
  FoldsRigidly,
  SetPoseOptions,
} from '../core/scene';
export type { SceneDoc, SceneDocValues, SerializedDoc } from '../core/scene/saving/docValues';
export { replaceDoc } from '../core/scene/saving/docValues';
export { OUTPUT_GRID_KEY, outputGridOf, quantizedShape, quantizeSize } from '../core/scene/poseWrites/outputGrid';
export type { QuantizeRule, SceneQuantize } from '../core/scene/store/useSceneOptions';
export type { SceneDeclaredFieldSetters } from '../core/scene/nodeFields/declaredFieldSetters';
export type { AnyNode, AnyScene } from '../core/scene/anyScene';
export type { NodeBase as SceneNodeBase } from '../core/scene/types';
export type { LayerRecordBase, SceneLayerMembers } from '../core/scene/layers/layerTypes';
export { insertLayerOf } from '../core/scene/hierarchy/insertLayer';
export type { SceneChanges } from '../core/scene/store/sceneChanges';
export type { SceneTouchesMembers } from '../core/scene/store/sceneTouches';
export type { SceneEditPasses } from '../core/scene/sessions/editPass';
export type { SceneHistoryPersistence, SceneReplay } from '../core/scene/undo/historyForm';
export type { SceneSelectionMembers } from '../core/scene/sessions/sceneSelection';
export type { ShownOverride } from '../core/scene/poseOverrides/poseOverrideTypes';

// ─── Reorder: ops ───────────────────────────────────────────────────────────
export {
  canBringForward,
  canSendBackward,
} from '../core/ops/reorder';

// ─── Annotation layers, and the measurements kept on them ───────────────────
export { isAnnotationLayer, isAnnotationNode, annotationLayerIds, type AnnotationFlag } from 'core/scene/layers/annotation';

// ─── Whether a node is shown and in reach ────────────────────────────────────
export { drawnParts, partsAtRung, DRAWS_NOTHING, DRAWS_SELF, DRAWS_CHILDREN, DRAWS_STAND_IN } from 'core/scene/nodeFields/drawnParts';
export type { DrawnParts, PartsNode } from 'core/scene/nodeFields/drawnParts';
export { shownGateSource } from 'core/scene/nodeState/nodeAsShown';
export { nodeGates, hiddenLayerIds, isNodeHidden, isNodeLocked, hidesSubtree, isPageStructure, withoutPageStructure, contentRoots } from 'core/scene/nodeState/nodeGates';
export type { NodeGates, GateSource, GatedNode, GatedLayer } from 'core/scene/nodeState/nodeGates';
export { keptWorldPoses } from '../core/scene/posing/keptWorldPoses';

// Types the signatures above name from sibling packages, so a consumer names them from core too.
export type { OutputGrid } from '@weasel-js/geom';
export type { HistorySession, SerializedRun } from '@weasel-js/history';

export type { CreateHistoryOptions as HistoryKernelOptions } from '@weasel-js/history';
