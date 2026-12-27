## Schema imports give client plugins a different environment
- where: packages/prefs/src/schemaModule.ts:99 (clientLikeEnvironment)
- scenario: An app plugin's `resolveId` handles `virtual:tokens` when `this.environment.name === 'client'`, a normal way to keep browser tokens out of SSR. A schema importing those tokens loads in the app, but the CSS build calls the same hook with environment name `inline` and cannot resolve the import. The stylesheet promises to resolve the schema through the app's client plugins.
- evidence: read
- severity: medium
- fix: packages/prefs/src/appPlugins.ts
- size: design
- cause: client plugin hooks run with an inline server environment
- confidence: sure

## Unreadable override proposals read differently before and after an edit
- where: packages/prefs/src/repairedOverrides.ts:47 (lookupsFor)
- scenario: A numeric pref defaults to 10 and declares scopes by palette and then mode. It still has an older stored mode scope with no explicit dark member. The mode override list proposes a retired density split for dark, with a shared member of 30. Reading under dark follows the proposal to 30. Setting a value for one palette option reshapes the old mode scope, and the write-side lookup rejects the proposal and copies 10 into the shared member. Another palette option now reads 10. Both lookups should agree on the proposal before the first write.
- evidence: read
- severity: low
- fix: packages/prefs/src/snapshot.ts, packages/prefs/src/storeWrites.ts
- size: function
- cause: only the write-side proposal lookup checks selector readability
- confidence: sure

## Plain and explicit reads disagree after an override list is replaced
- where: packages/prefs/src/snapshot.ts:162 (createSnapshots.current)
- scenario: Read a scoped gap whose dark proposal is 8, replace the mode scope's `overrides` with a new list proposing 12 for dark, and read again with dark still selected. The scope lookup explicitly supports giving a leaf a new list after a read. `get('gap', { at: { mode: 'dark' } })` sees 12 while `get('gap')` and `values()` return the cached 8. Reading at the current option and reading with no override should agree.
- evidence: read
- severity: low
- fix: packages/prefs/src/repairedOverrides.ts
- size: design
- cause: snapshot invalidation tracks record revisions alone
- confidence: sure

## Unpinning before a late read can leave the stored value pinned
- where: packages/prefs/src/storeWrites.ts:174 (autoWrite)
- scenario: A number starts Auto at 40 and storage contains a pin at 20. Opening while the adapter is temporarily unavailable shows Auto at 40. A caller applying an Auto setting calls `setAuto('size', true)` while unread. The local default makes the method return before it queues a deletion. When the read succeeds, 20 comes back pinned. The store promises to persist edits made while unread after storage returns.
- evidence: read
- severity: medium
- fix: packages/prefs/src/store.ts
- size: function
- cause: the setter treats provisional Auto state as authoritative
- confidence: sure

## Two defaults for one path can make a group reset alternate values
- where: packages/prefs/src/sources/policy.ts:37 (sourceResetPlan)
- scenario: Extend the tested overlay collision setup so a single group contains both the layout leaf at `size` (default 20) and an alias into the overlay's `size` (default 10). Start with 20. A group reset skips the layout leaf as already reset and writes 10 through the alias. A second reset skips the alias and writes 20 through the layout leaf. The group never settles at reset. The plan needs to resolve competing targets for the same storage path before testing whether a write is due.
- evidence: read
- severity: medium
- fix: packages/prefs/src/sources/policy.ts
- size: design
- cause: shared paths are deduplicated after comparing different defaults
- confidence: sure

## A selection reset discards the supplied target leaf
- where: packages/prefs/src/sources/selectionSource.ts:65 (createSelectionSource.reset)
- scenario: A selection source reads `size` as 20 using its registered leaf with default 20. A row that draws the same path with a leaf whose default is 10 calls `reset([{ path: 'size', leaf: rowLeaf }])`, the explicit-leaf target supported by `PrefsSource`. The source converts the target to a string and decides the selection is already reset. The row's leaf should reach both the comparison and the write plan.
- evidence: read
- severity: low
- fix: packages/prefs/src/sources/policy.ts, packages/prefs/src/sources/prefsSource.ts
- size: function
- cause: reset flattens an explicit target and the reset comparison only accepts a path
- confidence: sure

## A scoped encoding loses a valid null value
- where: packages/prefs/src/snapshot.ts:55 (readStored)
- scenario: Use a non-clearable encoded enum that defaults to no selection. Its encoding maps the explicit System option to stored `null`, and reads absent storage as no selection. This satisfies the absent-value contract. In an unscoped leaf, `usePrefChoice` can select System and the store passes `null` back to the decoder. Under a mode scope, the same selection is stored, but the scope member repair mistakes `null` for the empty marker and sends `undefined` to the decoder. The control immediately shows no selection.
- evidence: read
- severity: medium
- fix: packages/prefs/src/leafRecord.ts
- size: function
- cause: scope repair reserves null for empty even when the encoding uses it as a value
- confidence: sure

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

<!-- done: 7 findings, files read: 26 -->
