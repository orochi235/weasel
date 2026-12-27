## Numeric preference keys ignore a stored order
- where: packages/prefs/src/order.ts:27 (orderPrefGroup)
- scenario: Give a group two leaves keyed `"1"` and `"2"` and pass `{ '': ['2', '1'] }`. The function inserts the children in the requested order, but enumeration of the returned ordinary object still puts `"1"` first. The form should display the requested order.
- evidence: read
- severity: low
- fix: packages/prefs-kernel/src/groups.ts
- size: design
- cause: object enumeration imposes numeric key order
- confidence: sure

## Selection reset discards the leaf supplied by the row
- where: packages/prefs/src/sources/selectionSource.ts:65 (createSelectionSource)
- scenario: Call `reset([{ path: 'size', leaf }])` with a row leaf whose default is 20 when the selection source's leaf at `size` has default 10. With targets currently at 30, reset constructs a write for 10. The object form of the reset target specifies the row's leaf and should construct a write for 20.
- evidence: read
- severity: medium
- size: function
- cause: reset targets reduced to paths before planning
- confidence: sure

## Scoped encoded choices lose an option whose stored value is null
- where: packages/prefs/src/prefBindings.ts:96 (usePrefChoice)
- scenario: Bind a scoped, non-clearable enum with `default: undefined` and an encoding that stores `null` for an explicit “None” option while decoding `undefined` as no selection. Clicking “None” writes `null` as the current selector's member, but the scoped reader interprets it as empty and the control deselects. The same encoding works without scopes because the plain record reader preserves `null`.
- evidence: read
- severity: medium
- fix: packages/prefs/src/leafRecord.ts, packages/prefs/src/storeWrites.ts
- size: function
- cause: scoped empty sentinel collides with an encoded option
- confidence: sure

## An unreadable override proposal is folded on reads and discarded on writes
- where: packages/prefs/src/repairedOverrides.ts:47 (repairedOverridesOf)
- scenario: A size with default 8 now declares scopes in order theme, density. A legacy size record is split by density alone. Its current density option has no own value, and the schema proposes a scope for it by a document selector the schema no longer admits, with a shared value of 12. Reading size returns 12. Editing size for another theme option rebuilds the legacy record, using `storedOverridesOf` to preserve the current value as the shared fallback. That path replaces the unreadable proposal with 8, so the original theme also changes. Both paths should use the same fallback.
- evidence: read
- severity: low
- fix: packages/prefs/src/snapshot.ts, packages/prefs/src/storeWrites.ts
- size: function
- cause: different proposal validation for reading and editing
- confidence: likely

## Schema runner initialization failure bypasses cleanup
- where: packages/prefs/src/schemaModule.ts:122 (importSchemaModule)
- scenario: An app plugin's `applyToEnvironment` returns a new plugin whose `buildStart` opens a watcher and then rejects while loading configuration. The inline environment's initialization rejects before the `try/finally`, so the environment is never closed and its cleanup hooks cannot release resources. The failure should close the inline environment just as an import failure does.
- evidence: read
- severity: medium
- size: line
- cause: initialization outside the cleanup block
- confidence: likely

## Files read

packages/prefs/src/open.ts
packages/prefs/src/order.ts
packages/prefs/src/pair.ts
packages/prefs/src/prefBindings.ts
packages/prefs/src/react.ts
packages/prefs/src/repairedOverrides.ts
packages/prefs/src/schemaModule.ts
packages/prefs/src/scopedUnit.ts
packages/prefs/src/selectors.ts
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

<!-- done: 5 findings, files read: 26 -->
