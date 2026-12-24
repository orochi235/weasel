/**
 * @weasel-js/prefs-schema — the declaration half of `@weasel-js/prefs`: the `pref` builders, the leaf, group
 * and section types, units, conditions and the status they give a leaf, and repairing a stored value
 * against a leaf. No store, no storage, no React. `@weasel-js/prefs` re-exports all of it.
 *
 * @packageDocumentation
 */
export {
  filterPrefSubtree,
  flattenPrefValues,
  isPrefLeaf,
  isPrefSection,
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
export { prefValueOrDefault, prefValueAbsent } from './leafValue';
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
export { prefOverridesOf, prefScopedDefault, prefScopesOf, type PrefScopeSpec } from './scopeSpec';
export { prefDisplayBounds } from './displayBounds';
export { pref, type PrefBuiltLeaf, type PrefLeafRest, type PrefPinnedRest, type PrefPlainRest } from './build';
export { prefSchemaHolding } from './holding';
export { prefChildrenOf, prefLeafLacks, prefVariantsOf } from './lacks';
export { prefAliasedLeaf, prefAliasName, prefAliasTarget, type PrefAlias } from './alias';
export type { PrefLabel, PrefSeparator } from './label';
export { prefObjectBase, prefObjectField, prefObjectOf, prefObjectWithField } from './object';
export type { PrefList, PrefListControl } from './list';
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
  type PrefUnitText,
  type ResolvedPrefUnit,
} from './unit';
export {
  isBuiltinPref,
  PREF_KINDS,
  prefPairRows,
  type BuiltinPref,
  type PrefAuto,
  type PrefBase,
  type PrefValueBase,
  type PrefBoolean,
  type PrefBooleanControl,
  type PrefBooleanEncoding,
  type PrefColor,
  type PrefCustom,
  type PrefEnum,
  type PrefEnumBase,
  type PrefEnumOption,
  type PrefNumberBase,
  type PrefEnumControl,
  type PrefEnumEncoding,
  type PrefField,
  type PrefKind,
  type PrefLeaf,
  type PrefNumber,
  type PrefNumberControl,
  type PrefNumberScale,
  type PrefObject,
  type PrefPaint,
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
