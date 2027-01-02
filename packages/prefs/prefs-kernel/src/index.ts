/**
 * @weasel-js/prefs-kernel — a preferences schema that depends on nothing: the `pref` builders, the plain leaf
 * kinds, groups and sections, units, conditions and the status they give a leaf, scoped values, and repairing a
 * stored value against a leaf. What it does not know (icons, displays, and kinds such as a color) a layer above adds
 * through {@link PrefHostTypes}, {@link PrefHostKinds}, and `registerPrefKind`.
 *
 * @packageDocumentation
 */

/**
 * The types of the fields a schema carries for whoever draws it. This package never reads them, so each is `unknown`
 * until a layer above names it:
 *
 * ```ts
 * declare module '@weasel-js/prefs-kernel' {
 *   interface PrefHostTypes { icon: MyIcon; ramp: MyRamp; display: MyDisplay; infinity: string }
 * }
 * ```
 */
// Declared here, in the barrel, so an augmentation reaches the declaration itself.
// biome-ignore lint/suspicious/noEmptyInterface: a layer above fills it by declaration merging
export interface PrefHostTypes {} // eslint-disable-line @typescript-eslint/no-empty-object-type

/**
 * The leaf interface of each kind a layer above adds, by `kind`. What a leaf of the kind holds is typed by the
 * interface's `default`. `registerPrefKind` says how the kind behaves; this says how it is written, and a leaf of a
 * kind not declared here is a type error.
 */
// biome-ignore lint/suspicious/noEmptyInterface: a layer above fills it by declaration merging
export interface PrefHostKinds {} // eslint-disable-line @typescript-eslint/no-empty-object-type

export type { PrefDisplay, PrefIcon, PrefInfinityText, PrefRamp } from './host';
export { isPrefKindKnown, prefKindOf, registerPrefKind, type PrefKindDef, type PrefLeafOfKind } from './kinds';
export {
  filterPrefSubtree,
  flattenPrefValues,
  isPrefLeaf,
  isPrefSection,
  LOCKS_RECORD,
  nestPrefValues,
  prefHoldsValue,
  prefLeafAt,
  prefLeaves,
  prefSectionLeaves,
  prefValueAt,
  VERSION_RECORD,
  visiblePrefSubtree,
} from './helpers';
export { prefClampNumber, prefBoundedNumber, type PrefBoundAt, type PrefBoundReader } from './bounds';
export type { PrefAction, PrefActionBase, PrefActionContext, PrefActionControl, PrefActions } from './action';
export {
  isPrefCondition,
  mapPrefConditionPaths,
  prefConditionHolds,
  prefConditionInGroup,
  prefConditionPaths,
  prefConditionReadsItem,
  prefIsEnabled,
  prefIsShown,
  type PrefCondition,
  type PrefConditionFrom,
  type PrefConditionReader,
  type PrefConditionValue,
  type PrefTest,
} from './condition';
export { resolvePrefGroupConditions } from './groupConditions';
export {
  applyPrefConditions,
  applyPrefEntryConditions,
  PREF_CONDITION_FIELDS,
  PREF_ENTRY,
  ROOT_PREF_STATUS,
  prefJudge,
  prefReader,
  prefLeafPathsIn,
  prefOwnerAt,
  prefSectionOwner,
  prefStatusAt,
  prefStatusIn,
  prefSectionPath,
  prefSwitchOf,
  prefStatusUnder,
  type PrefConditionField,
  type PrefConditionJudge,
  type PrefConditionsApplied,
  type PrefConditionsOptions,
  type PrefEntry,
  type PrefEntryApplied,
  type PrefOwner,
  type PrefStatus,
  type PrefStatusAtOptions,
} from './status';
export { prefShownReader, prefDecodedValue } from './shown';
export { prefIsClearable, prefIsEncoded, prefValueOrDefault, prefValueAbsent } from './leafValue';
export {
  isPrefScope,
  prefStoredSelectors,
  prefScopeValue,
  prefOverrideOptions,
  prefScopeOptionValue,
  PREF_ELSE,
  type PrefScope,
  type PrefSelection,
  type PrefOverrides,
  type PrefOverridesLookup,
  type PrefWeighted,
  type PrefWeights,
} from './scope';
export type { PrefChainOf, PrefLineage, PrefLiveParents, PrefParentOf } from './lineage';
export { prefOverridesOf, prefScopedDefault, prefScopesOf, type PrefScopeSpec } from './scopeSpec';
export { prefDisplayBounds, type PrefDisplayBounds } from './displayBounds';
export {
  pref,
  type PrefBranchOptions,
  type PrefBuiltLeaf,
  type PrefLeafRest,
  type PrefPinnedRest,
  type PrefPlainRest,
  type PrefStorageOption,
} from './build';
export { prefSchemaHolding } from './holding';
export { prefChildrenOf, prefLeafLacks, prefVariantsOf } from './lacks';
export { prefAliasedLeaf, prefAliasName, prefAliasTarget, type PrefAlias } from './alias';
export type { PrefLabel, PrefSeparator } from './label';
export { prefObjectBase, prefObjectField, prefObjectOf, prefObjectWithField } from './object';
export { prefListHeld, type PrefList, type PrefListControl } from './list';
export type { PrefMap } from './map';
export { prefTaggedAs, prefTagLeafOf, prefVariantDefault, prefVariantOf, type PrefUnion } from './union';
export { prefDrawsAsBox, prefGroupIsPage } from './groups';
export type { PrefBarLead, PrefBarOverflow, PrefGroup, PrefGroupAs, PrefSection, PrefSectionAs } from './groups';
export { prefStringHeld, repairPrefValue, type PrefValidator } from './repair';
export {
  isPrefLinearUnit,
  prefUnit,
  PX_UNIT,
  prefUnitAccepts,
  resolvePrefUnit,
  type PrefFunctionUnit,
  type PrefLinearUnit,
  type PrefNumberUnit,
  type PrefUnitEntry,
  type PrefUnitScale,
  type PrefUnitScaleOf,
  type PrefUnitSymbolOf,
  type PrefUnitSystem,
  type PrefUnitText,
  type ResolvedPrefUnit,
} from './unit';
export {
  isPrefCoreLeaf,
  PREF_CORE_KINDS,
  prefPairRows,
  type PrefCoreKind,
  type PrefCoreLeaf,
  type PrefAuto,
  type PrefBase,
  type PrefValuelessBase,
  type PrefValueBase,
  type PrefBoolean,
  type PrefBooleanControl,
  type PrefBooleanEncoding,
  type PrefEnum,
  type PrefEnumBase,
  type PrefEnumGroup,
  type PrefEnumOption,
  type PrefNumberBase,
  type PrefEnumControl,
  type PrefEnumEncoding,
  type PrefField,
  type PrefLeaf,
  type PrefNumber,
  type PrefNumberControl,
  type PrefNumberScale,
  type PrefObject,
  type PrefPair,
  type PrefString,
  type PrefStringControl,
} from './schema';
export { resolveOrder } from './order';
export type { PresetDescription } from './presets';
export type {
  PrefAtPath, PrefDottedHead, PrefFieldsOf, PrefFlatFieldsOf, PrefGroupAt, PrefGroupPath, PrefHeldValueOf, PrefKeyNamed, PrefTagValue,
  PrefNestedFields, PrefPath, PrefPathJoined, PrefPathKey, PrefUnsetValueOf, PrefValueAt, PrefValueOf, PrefValuesOf,
} from './paths';
export {
  paramDefault,
  paramDefaults,
  type ParamBase,
  type ParamBoolean,
  type ParamColor,
  type ParamEntry,
  type ParamEnum,
  type ParamEnumOption,
  type ParamGroup,
  type ParamNumber,
  type ParamOptionValue,
  type ParamShape,
  type ParamSpec,
  type ParamValue,
  type ParamValues,
} from './params';
