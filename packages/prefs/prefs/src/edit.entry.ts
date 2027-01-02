/**
 * @weasel-js/prefs/edit — the model behind a schema editor, with no React and no DOM: edits to a preferences
 * schema's tree (add, move, rename, copy, alias), its keys and value paths, a leaf's kind and attributes, printing a
 * schema and diffing two, an asset set of schema, layout, actions, and bundle assets and its codec, drafts and their
 * history, and a condition's rows and flow. `@weasel-js/prefs-editor` draws an editor over it.
 *
 * @packageDocumentation
 */
export { actionCatalog, dissolve, fileActions, firedBy, keyTails, NO_CATALOG } from './edit/actionCatalog';
export { actionLeaf, actionLeafKey, deadActionPaths, type ActionIdentity, type SchemaAction } from './edit/actionLeaves';
export { type EnumMember, type EnumMembers, type EnumMembersAttr, enumParentsFor, isEnumMembersAttr, withEnumMembers } from './edit/enumParents';
export { exportOf, type AssetExport } from './edit/assetExport';
export { pathsIn, scopedPath } from './edit/assetScope';
export {
  aggregateAttributes, catalogAttributes, isObjectField, setAutoRow, setObjectField, type AttributeAggregate,
} from './edit/attrAggregate';
export { type AutoRow } from './edit/autoRows';
export { bundleLoads, bundleProblems, type BundleProblem } from './edit/bundleChecks';
export { bundleChanges, bundlesDocument, presetsHash, type BundleChange, type BundlesDocument } from './edit/bundleExport';
export {
  BUNDLE_KINDS, BUNDLE_LINKS, bundleIdOf, bundleParts, bundleTree, isAtomLeaf, isBundleAt, memberKey, memberOf,
  membership, readBundles, type Bundle, type BundleMember, type PrefAtom,
} from './edit/bundleTree';
export { bundleTakes } from './edit/bundleShape';
export { freeBundleKey, renameBundle, withOwnBundleIds } from './edit/bundleEdit';
export {
  CONDITION_FLOW_END, CONDITION_FLOW_START, prefConditionFlow, type ConditionFlow, type ConditionFlowEdge,
  type ConditionFlowCluster, type ConditionFlowNode, type ConditionFlowOptions,
} from './edit/conditionFlow';
export {
  EMPTY_HOLDS, groupCondition, groupOf, nestedQuantifier, QUANTIFIER_LABEL, rootCondition, rootGroup, rowCondition,
  testRowOf, type ConditionGroup, type Quantifier, type TestRow,
} from './edit/conditionGroups';
export { conditionLeafOf, conditionLeaves, leafKey, type ConditionLeaf } from './edit/conditionLeaves';
export { conditionGroupAt, conditionProblems, type ConditionMark } from './edit/conditionMarks';
export {
  clauseChoices, clausesOf, COMPARISON_LABEL, comparesNumber,
  comparisonsFor, openBound, operatorOf, printOperators, rowAt,
  withBound, withComparison, withoutClause, withValue, type Comparison, type Operator,
} from './edit/conditionRows';
export { SWAP, swapOp, type DocumentCodec, type DraftStorage, type OpenedDocument } from './edit/document';
export { draftChangedAssets } from './edit/draftChangedAssets';
export { foldablePaths, createFolds, openAfterStep, type Folds } from './edit/folds';
export { CONDITION_KIND, type CustomKinds, type KindAttr, type KindAttrs } from './edit/kindAttrTable';
export {
  attributeSchema, blankGroup, blankLeaf, blankSection, BUILTIN_KINDS, changeKind, convertLeaf, entryOf, leafOf,
  normalizeAttr, type AttributeSchema,
} from './edit/kindSchemas';
export {
  fitsAmongPages, holdsPages, isLoose, looseKeys, looseTarget, mayUnplace, placedOnly, schemaTarget, topLevelAllows,
} from './edit/loose';
export { moveProblem } from './edit/moveRules';
export { trackOrigins, type NodeOrigins } from './edit/nodeOrigins';
export { asAssetSet, catalogIn, LONE_SCHEMA_ID, oneAssetCodec, sameSchema, schemaOf } from './edit/oneAsset';
export { deadAliases, drawnLeaf, aliasAttributes, aliasTargetIn, leafAt } from './edit/aliases';
export { type PresetDescription } from '@weasel-js/prefs-schema';
export { type RegisteredAction } from './edit/registeredActionAttrs';
export { schemaCodec } from './edit/schemaCodec';
export { aliasNodes, aliasOf, canAlias, copyNodes, LAYOUT_LINKS, VALUE_LINKS, type LinkRule } from './edit/schemaCopy';
export {
  addNode, outermostInOrder, moveNodes, rebasePaths, removeNode, removeNodes, renameKey, replaceNode, setAttribute,
} from './edit/schemaEdit';
export {
  baselinePaths, changedAttributes, changedPaths, containsCode, diffSchemas, formatChanges, KEEP, printSchema,
  printValue, STUB, type OriginOf, type SchemaChange,
} from './edit/schemaExport';
export { keyClashes, keyFromName, keyProblem, keysTakenAt, landingKey, takesDottedKey, uniqueKey, uniqueLeafKey } from './edit/schemaKeys';
export { sharedLeafKeys } from './edit/sharedLeafKeys';
export {
  branchUnder, childrenOf, entryHolderAt, fitsUnder, isUnder, joinPath, keyOf, keysOf, nodeAt, ownChildrenOf,
  parentPath, pathOf, withinDepth, type ChildMap, type SchemaNode, type SchemaRoot, type SchemaTarget,
} from './edit/schemaTree';
export { isAliasable, aliasedPaths, aliasesTo } from './edit/settingAliases';
export {
  BENCH_PATHS, benchKinds, benchSchemas, differingValue, SAMPLE_KEY, sampleLeafOf, type BenchSchemas,
} from './edit/kindBench';
export { choiceOf, entryChoices, kindChoices, NO_TYPES, typeNamed, type KindChoice, type PrefTypes } from './edit/types';
export { stillUnplaced, unplacedAt } from './edit/unplaced';
export { treePathOf, valuePathOf, valuePathsAt, type ValueMove } from './edit/valuePaths';
export {
  assetOf, bundlesAsset, catalogOf, headingOf, isTreeAsset, overOf, sameRoots, shownAssets, withRoots, type ActionsAsset,
  type Asset, type AssetBase, type AssetHeading, type BundlesAsset, type LayoutAsset, type ListedAsset, type SchemaAsset,
  type ShownAsset, type AssetSet,
} from './edit/assetSet';
export { changedAsset, assetSetChanges, type AssetChanges } from './edit/assetSetChanges';
export { assetSetCodec } from './edit/assetSetCodec';
export { copyInAsset, editAsset, moveInAsset, NO_MOVES, removeInAsset, renameInAsset } from './edit/assetSetEdit';
