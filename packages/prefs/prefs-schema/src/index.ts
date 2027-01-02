/**
 * @weasel-js/prefs-schema — the declaration half of `@weasel-js/prefs`: the `pref` builders, the leaf, group
 * and section types, units, conditions and the status they give a leaf, and repairing a stored value
 * against a leaf. No store, no storage, no React. `@weasel-js/prefs` re-exports all of it.
 *
 * It is `@weasel-js/prefs-kernel`, which knows only plain kinds, with weasel's own added: colors, paints and
 * quantities as kinds, units written by the unit catalog, and icons, ramps and displays typed. Import from here, not
 * from the kernel, or those are missing.
 *
 * @packageDocumentation
 */
// By name: a bundler cannot list another package's names through `export *`. `index.test.ts` holds the values to the kernel's.
export {
  applyPrefConditions, applyPrefEntryConditions, filterPrefSubtree, flattenPrefValues, isPrefCondition,
  isPrefCoreLeaf, isPrefKindKnown, isPrefLeaf, isPrefLinearUnit, isPrefScope, isPrefSection, LOCKS_RECORD, mapPrefConditionPaths,
  nestPrefValues, paramDefault, paramDefaults, PREF_CONDITION_FIELDS, PREF_CORE_KINDS, PREF_ELSE, PREF_ENTRY,
  prefAliasedLeaf, prefAliasName, prefAliasTarget, prefBoundedNumber, prefChildrenOf, prefClampNumber,
  prefConditionHolds, prefConditionInGroup, prefConditionPaths, prefConditionReadsItem, prefDecodedValue,
  prefDisplayBounds, prefDrawsAsBox, prefGroupIsPage, prefHoldsValue, prefIsClearable, prefIsEnabled, prefIsEncoded, prefIsShown, prefJudge,
  prefKindOf, prefLeafAt, prefLeafLacks, prefLeafPathsIn, prefLeaves, prefListHeld, prefObjectBase, prefObjectField, prefObjectOf,
  prefObjectWithField, prefOverrideOptions, prefOverridesOf, prefOwnerAt, prefPairRows, prefReader, prefSchemaHolding,
  prefScopedDefault, prefScopeOptionValue, prefScopesOf, prefScopeValue, prefSectionLeaves, prefSectionOwner,
  prefSectionPath, prefShownReader, prefStatusAt, prefStatusIn, prefStatusUnder, prefStoredSelectors, prefStringHeld,
  prefSwitchOf, prefTaggedAs, prefTagLeafOf, prefUnitAccepts, prefValueAbsent, prefValueAt, prefValueOrDefault,
  prefVariantDefault, prefVariantOf, prefVariantsOf, PX_UNIT, registerPrefKind, repairPrefValue, resolveOrder,
  resolvePrefGroupConditions, ROOT_PREF_STATUS, VERSION_RECORD, visiblePrefSubtree,
} from '@weasel-js/prefs-kernel';
export type {
  ParamBase, ParamBoolean, ParamColor, ParamEntry, ParamEnum, ParamEnumOption, ParamGroup, ParamNumber,
  ParamOptionValue, ParamShape, ParamSpec, ParamValue, ParamValues, PrefAction, PrefActionBase, PrefActionContext,
  PrefActionControl, PrefActions, PrefAlias, PrefAtPath, PrefAuto, PrefBarLead, PrefBarOverflow, PrefBase,
  PrefBoolean, PrefBooleanControl, PrefBooleanEncoding, PrefBoundAt, PrefBoundReader, PrefBranchOptions,
  PrefBuiltLeaf, PrefChainOf, PrefCondition, PrefConditionField, PrefConditionFrom, PrefConditionJudge,
  PrefConditionReader, PrefConditionsApplied, PrefConditionsOptions, PrefConditionValue, PrefCoreKind, PrefCoreLeaf,
  PrefDisplay, PrefDisplayBounds, PrefDottedHead, PrefEntry, PrefEntryApplied, PrefEnum, PrefEnumBase,
  PrefEnumControl, PrefEnumEncoding, PrefEnumGroup, PrefEnumOption, PrefField, PrefFieldsOf, PrefFlatFieldsOf,
  PrefFunctionUnit, PrefGroup, PrefGroupAs, PrefGroupAt, PrefGroupPath, PrefHeldValueOf, PrefHostKinds, PrefHostTypes,
  PrefIcon, PrefInfinityText, PrefKeyNamed, PrefKindDef, PrefLabel, PrefLeaf, PrefLeafOfKind, PrefLeafRest,
  PrefLineage, PrefLinearUnit, PrefList, PrefListControl, PrefLiveParents, PrefMap, PrefNestedFields, PrefNumber,
  PrefNumberBase, PrefNumberControl, PrefNumberScale, PrefNumberUnit, PrefObject, PrefOverrides, PrefOverridesLookup,
  PrefOwner, PrefPair, PrefParentOf, PrefPath, PrefPathJoined, PrefPathKey, PrefPinnedRest, PrefPlainRest, PrefRamp,
  PrefScope, PrefScopeSpec, PrefSection, PrefSectionAs, PrefSelection, PrefSeparator, PrefStatus, PrefStatusAtOptions,
  PrefStorageOption, PrefString, PrefStringControl, PrefTagValue, PrefTest, PrefUnion, PrefUnitEntry, PrefUnitScale,
  PrefUnitScaleOf, PrefUnitSymbolOf, PrefUnitSystem, PrefUnitText, PrefUnsetValueOf, PrefValidator, PrefValueAt,
  PrefValueBase, PrefValueOf, PrefValuesOf, PrefWeighted, PrefWeights, PresetDescription,
} from '@weasel-js/prefs-kernel';
// Each of these stands over the kernel's own of the same name.
export { pref } from './build';
export { prefUnit, resolvePrefUnit, type ResolvedPrefUnit } from './unit';
export { isBuiltinPref, PREF_KINDS, type BuiltinPref, type PrefColor, type PrefFontFamily, type PrefFontWeight, type PrefKind, type PrefPaint } from './kinds';
export { prefQuantityHeld, prefQuantityIn, prefQuantityShown, prefQuantityWith, type PrefQuantity, type PrefQuantityShown } from './quantity';
