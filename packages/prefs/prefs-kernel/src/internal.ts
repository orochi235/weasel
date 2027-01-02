/**
 * @weasel-js/prefs-kernel/internal — the schema helpers a store, an edit model, and a layer adding kinds are
 * built on, and no consumer should use. Not public API: it changes without notice.
 *
 * @packageDocumentation
 */
export { builtLeaf, labeled, type EnumFields, type PinnedEnum } from './build';
export { formOf, mapPrefTests, ORDERINGS, partsOf, prefRootConditionReader, type Form } from './condition';
export { prefConditionFieldsOf } from './judge';
export { assignPrefValueAt, leafAtUnchecked, sectionLeavesUnchecked, setOwnPrefValue } from './helpers';
export { prefLeavesHolding, prefLeavesHoldingIn, prefPathSteps, UNSEEN, type HoldingContext, type PrefLeavesFound, type PrefHeld, type PrefHeldVariant, type PrefHeldEntry } from './holding';
export {
  dropUnlisted,
  mapScopeValues,
  prefOverrideOptions,
  repairScope,
  prefScopeMember,
  prefScopeOptionValue,
  prefScopeSupplier,
  PREF_NO_MEMBER,
  prefStoredSelectors,
  selectionWeights,
  upgradeScope,
  weighScope,
  writeDeclared,
} from './scope';
export { prefChainOf, prefEnumParents } from './lineage';
export { prefOverridesLookup, declaredSelectorsOf, proposalSplitsInward, selectorsThrough } from './scopeSpec';
export { prefIsClearable, prefIsEncoded, prefStoredDefault } from './leafValue';
export { prefNumberConversion, prefNumberDisplay, type PrefNumberConversionInput } from './displayBounds';
