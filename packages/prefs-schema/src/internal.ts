/**
 * @weasel-js/prefs-schema/internal — the schema helpers `@weasel-js/prefs` builds its store and edit
 * model on, and no consumer should. Not public API: it changes without notice.
 *
 * @packageDocumentation
 */
export {
  assignPrefValueAt, builtLeaf, declaredSelectorsOf, dropUnlisted, formOf, labeled, leafAtUnchecked, mapPrefTests,
  mapScopeValues, ORDERINGS, partsOf, PREF_NO_MEMBER, prefConditionFieldsOf, prefIsClearable, prefIsEncoded,
  prefLeavesHolding, prefLeavesHoldingIn, prefNumberConversion, prefNumberDisplay, prefOverrideOptions,
  prefOverridesLookup, prefRootConditionReader, prefScopeMember, prefScopeOptionValue, proposalSplitsInward, selectorsThrough,
  prefStoredDefault, prefStoredSelectors, repairScope, sectionLeavesUnchecked, selectionWeights, setOwnPrefValue, UNSEEN, upgradeScope,
  weighScope, writeDeclared,
} from '@weasel-js/prefs-kernel/internal';
export type {
  EnumFields, Form, PinnedEnum, PrefHeld, PrefHeldEntry, PrefHeldVariant, PrefLeavesFound, PrefNumberConversionInput,
} from '@weasel-js/prefs-kernel/internal';
