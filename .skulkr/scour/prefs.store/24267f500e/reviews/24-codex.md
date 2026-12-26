## A layout leaf can shadow an alias's overlay target during reset
- where: packages/prefs/src/sources/policy.ts:27 (sourceResetPlan)
- scenario: Give the overlay schema a numeric `size` with default 10. Give the layout a concrete `size` with default 20 and an alias `sizeControl` of `size`. The alias display resolves against the overlay. Reset planning resolves the target through `sourceRootAt`, which chooses the layout's concrete leaf. With a current size of 20, the plan can omit the reset entirely even though the alias's target should reset to 10.
- evidence: read
- severity: medium
- fix: packages/prefs/src/sources/valuesSource.ts
- size: function
- cause: alias target lookup gives precedence to the layout schema
- confidence: sure

## Nested proposed values read as the leaf default until something is written
- where: packages/prefs/src/repairedOverrides.ts:13 (repaired)
- scenario: Use the schema in the nested-proposal test in `packages/prefs/src/store.scopeSpec.test.ts`: Size defaults to 1 and the dark mode proposes a density scope with Compact 2 and Roomy 8. Read Size at Roomy before any write. The override repair passes the entire density scope to the number validator, which returns 1. Roomy reads 1 until writing Compact materializes the nested proposal, after which Roomy reads 8. Roomy should read 8 throughout.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts
- size: function
- cause: override repair treats scope containers as leaf values
- confidence: sure

## Ordering a group silently ignores requested positions for numeric keys
- where: packages/prefs/src/order.ts:26 (orderPrefGroup)
- scenario: Order a group of preset leaves keyed by strings `'10'` and `'20'` with `{ '': ['20', '10'] }`. The function inserts the children in the requested order, but walking the returned children with Object.keys or Object.entries always gives 10 before 20, as ordinary JavaScript objects enumerate integer keys numerically. The form therefore still shows the old order.
- evidence: read
- severity: low
- size: design
- cause: group order is represented by object insertion order
- confidence: sure

## Empty weights change the option a cyclic selector reports
- where: packages/prefs/src/store.ts:305 (readValue)
- scenario: Use the two mutually scoped enums from `packages/prefs/src/store.scopeRead.test.ts`. Both default to Light, A's scope returns Dark for either B option, and B's scope returns Dark at A=Light. The normal snapshot settles on A=Light and reads A-scoped Padding from Light. Passing `{ weights: {} }` to `get('a')` folds A again under B=Dark and returns Dark, while the same empty weights still read Padding from Light. An empty weights map should preserve the settled selection.
- evidence: read
- severity: low
- size: function
- cause: weighted reads bypass the settled selector value even with no effective weights
- confidence: sure

## Clearing the final option of a names-only closed scope leaves a stored preference
- where: packages/prefs/src/storeWrites.ts:47 (dropCleared)
- scenario: Take the Script clear test in `packages/prefs/src/store.scope.test.ts` and declare its Mode scope with `overrides: ['dark', 'light']`. Clear Light, then Dark. Both now read nothing, as they do at reset, but the store retains an empty scope and `isSet('script')` stays true. The names-only list proposes no value, so the final clear should remove the record just as it does for the open scope.
- evidence: read
- severity: low
- size: function
- cause: empty scope retention tests for any override list instead of proposed values
- confidence: sure

## Files read

packages/prefs/src/open.ts
packages/prefs/src/order.ts
packages/prefs/src/pair.ts
packages/prefs/src/prefBindings.ts
packages/prefs/src/react.ts
packages/prefs/src/repairedOverrides.ts
packages/prefs/src/scopedUnit.ts
packages/prefs/src/snapshot.ts
packages/prefs/src/sources/policy.ts
packages/prefs/src/sources/prefsSource.ts
packages/prefs/src/sources/selectionSource.ts
packages/prefs/src/sources/valuesSource.ts
packages/prefs/src/splitCheck.ts
packages/prefs/src/stamp.ts
packages/prefs/src/store.auto.fixture.ts
packages/prefs/src/store.ts
packages/prefs/src/storeWrites.ts
packages/prefs/src/tabRuns.ts
packages/prefs/src/tags.ts
packages/prefs/src/testing/editAssetSet.ts
packages/prefs/src/type.ts
packages/prefs/src/usePrefsStore.ts
packages/prefs/src/vite.ts
packages/prefs/src/weightAxes.ts

<!-- done: 5 findings, files read: 24 -->
