## A scope whose offsets cancel keeps the display unit's original offset
- where: packages/prefs/src/scopedUnit.ts:25 (unitScopedPrefUnit)
- scenario: A display unit converts to its local base with factor 1 and offset 10, and the enclosing scope converts to world units with factor 1 and offset -10 → display 0 still maps to world 10 because the spread keeps the original offset when the composed offset is zero. It should map to world 0.
- evidence: read
- severity: low
- fix: packages/prefs/src/scopedUnit.ts
- size: line
- cause: zero composed offset leaves the spread offset in place
- confidence: sure

## An updater on a selection never receives its target's siblings
- where: packages/prefs/src/sources/selectionSource.ts:45 (createSelectionSource)
- scenario: Update a selected box's width from its own height on a two-box selection → the updater receives each prior width but no sibling object, so it cannot derive each width from its target's height as the source contract promises.
- evidence: read
- severity: medium
- fix: packages/prefs/src/sources/selectionSource.ts, packages/ui/src/components/PanelCells/panelSource.ts
- size: design
- cause: selection writer callback carries only the previous value
- confidence: sure

## Resetting an auto leaf that starts pinned leaves it auto
- where: packages/prefs/src/sources/valuesSource.ts:77 (createValuesSource)
- scenario: Give a values source an auto set and onAutoChange, omit onReset, and reset an unpinned leaf whose schema starts it pinned → the plan writes the default through set but never calls onAutoChange with false. An owner keeping value and auto state separately still reports the leaf as auto after reset.
- evidence: read
- severity: medium
- fix: packages/prefs/src/sources/valuesSource.ts
- size: function
- cause: fallback reset writes values without clearing auto state
- confidence: sure

## A toggle or choice binding bypasses the leaf's encoding
- where: packages/prefs/src/prefBindings.ts:33 (usePrefToggle, usePrefChoice)
- scenario: Bind a boolean whose encoding reads 'italic' as true and 'normal' as false → the toggle receives the raw 'normal' string as isSelected and writes a boolean to the record. The existing pref field reads and writes through the encoding, so the two controls disagree and the binding can replace the expected stored representation.
- evidence: read
- severity: medium
- fix: packages/prefs/src/prefBindings.ts
- size: design
- cause: binding casts store values directly to control values
- confidence: sure

## Pinning an auto paint at no paint instead pins its colored default
- where: packages/prefs/src/store.ts:184 (setAuto)
- scenario: Start a paint pref with default '#ff0000' and auto { on: true, value: null } → get returns null, but setAuto(path, false) pins red. Null is a valid paint value and should remain pinned as no paint.
- evidence: read
- severity: medium
- fix: packages/prefs/src/store.ts
- size: line
- cause: nullish fallback treats null paint as missing
- confidence: sure

## A clearable preference that starts auto cannot be pinned empty
- where: packages/prefs/src/storeWrites.ts:79 (prefWrites)
- scenario: Start a clearable number with default undefined and auto { on: true, value: 12 }, then set it to undefined → set deletes the record, so the leaf remains auto at 12. Clearing should pin the empty state and leave reset as the operation that restores auto.
- evidence: read
- severity: medium
- fix: packages/prefs/src/storeWrites.ts, packages/prefs/src/store.ts, packages/prefs/src/stamp.ts, packages/prefs/src/snapshot.ts, packages/prefs/src/migrate.ts
- size: design
- cause: pinned absence and schema-default absence have one persisted representation
- confidence: sure

## Closing a shared hook store a second time replaces its private state
- where: packages/prefs/src/usePrefsStore.ts:43 (lent)
- scenario: Close a hook store explicitly, write to it after close, then unmount its component while another schema still shares the prefix → cleanup calls close again, which flushes the other store's live cache and recreates the closed store's copy from it. The retained closed store loses its private edit and can pick up the other store's values.
- evidence: read
- severity: medium
- fix: packages/prefs/src/usePrefsStore.ts, packages/prefs/src/store.ts
- size: function
- cause: repeated close detaches from the original cache again
- confidence: sure

## Flushing a closed directly opened store persists its session-only edits
- where: packages/prefs/src/store.ts:221 (createPrefsStore)
- scenario: Open a writable store with openPrefsSync, await close(), change a preference on the closed store, then call flush() → the cache queues the change and its explicit flush writes it. A closed store's writes are documented to stay in memory.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts, packages/storage/src/writeQueue.ts
- size: function
- cause: close disables scheduled sends but leaves explicit sends writable
- confidence: sure

## A scope loses its stored selection when its old axis has no remaining declarations
- where: packages/prefs/src/snapshot.ts:57 (readStored)
- scenario: Store a size split by desktop/mobile mode, then change the schema to split size by light/dark theme while retaining the mode enum. If size was the only pref declaring mode, reopening discards the old scoped value in reads and shows the default. The documented behavior is to keep reading under mode until the first write rebuilds the value under theme.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts, packages/prefs/src/splitCheck.ts, packages/prefs/src/storeWrites.ts
- size: design
- cause: readable selector registry requires a current scope declaration
- confidence: sure

## A form skips reset when a stored override happens to equal the unscoped default
- where: packages/prefs/src/sources/policy.ts:17 (sourceResetPlan)
- scenario: A size pref has default 4 and a dark-mode defaultScope value of 8. In dark mode, pin size to 4 and render PrefsForm with usePrefsState's binding → the source checks against 4, omits size from its plan, and never calls the store's onReset. The store's reset would remove the override and restore 8.
- evidence: read
- severity: medium
- fix: packages/prefs/src/sources/policy.ts, packages/prefs/src/sources/valuesSource.ts, packages/prefs/src/hooks.ts, packages/ui/src/components/PrefsSource/hooks.ts
- size: design
- cause: reset planner compares displayed value to the scalar default without the store's scope or unset state
- confidence: sure

## Weight axes treat dots inside an option as selector path boundaries
- where: packages/prefs/src/weightAxes.ts:22 (createWeightAxes)
- scenario: Animate selector 'document.a' with a separate 'document' selector whose option is 'a.md' → the animator also matches the latter axis, named 'document.a.md', by prefix. Selecting 'document.a' should reach only that selector's weights.
- evidence: read
- severity: low
- fix: packages/prefs/src/weightAxes.ts
- size: function
- cause: flattened names omit animator's explicit axis paths
- confidence: sure

## An exception during open leaves the record cache subscribed
- where: packages/prefs/src/open.ts:36 (openPrefs, openPrefsCacheSync)
- scenario: Open against a memory adapter seeded with a cyclic object at the version key, which structuredClone accepts → the migration's unreadable-version warning throws while stringifying it. Open exits without returning a store the caller can close, while the cache still has its storage subscription and page-leave listener.
- evidence: read
- severity: low
- fix: packages/prefs/src/open.ts, packages/prefs/src/migrate.ts
- size: function
- cause: no disposal path after the cache opens and setup throws
- confidence: sure

## Reusing the Vite plugin across roots serves the first root's stylesheet
- where: packages/prefs/src/vite.ts:60 (weaselPrefsCss)
- scenario: Use one plugin instance for a build in root A and another build in root B, both with './prefs.ts' but different defaults → configResolved records B, yet load reuses the resolved sheet promise and watched paths from A. Each build should use its own root's schemas.
- evidence: read
- severity: low
- fix: packages/prefs/src/vite.ts
- size: function
- cause: cached stylesheet outlives its resolved Vite config
- confidence: sure

## Integer-like preference keys cannot be reordered by the stored layout
- where: packages/prefs/src/order.ts:49 (orderPrefGroup)
- scenario: A generated schema uses child IDs '1' and '2' and gives the stored order ['2', '1'] → the rebuilt children object still enumerates '1' before '2' under JavaScript's property ordering rules. A surface that walks those children cannot draw the saved order.
- evidence: read
- severity: low
- fix: packages/prefs/src/order.ts
- size: design
- cause: object insertion order cannot override integer property enumeration
- confidence: sure

## A new hook consumer can receive a store that was already closed
- where: packages/prefs/src/usePrefsStore.ts:78 (acquire)
- scenario: A mounted component explicitly closes its hook store, then another component mounts with the same schema, storage and prefix before the first unmounts → acquire finds a non-null entry and hands back the closed store. The new component's edits cannot persist, although the hook promises an open store while mounted.
- evidence: read
- severity: medium
- fix: packages/prefs/src/usePrefsStore.ts
- size: design
- cause: shared acquisition checks existence without checking whether the store is closed
- confidence: sure

## Writing AUTO bypasses the values source's eligibility checks
- where: packages/prefs/src/sources/valuesSource.ts:49 (createValuesSource)
- scenario: A host supplies onAutoChange and canAuto returning false for a particular field → setAuto(path, true) rejects the change but write(path, AUTO) calls onAutoChange anyway, allowing the host's auto set to change for an ineligible leaf. Both entry points should honor the same eligibility checks.
- evidence: read
- severity: low
- fix: packages/prefs/src/sources/valuesSource.ts
- size: line
- cause: AUTO sentinel dispatch bypasses autoAt
- confidence: sure

## Files read
packages/prefs/src/open.ts
packages/prefs/src/order.ts
packages/prefs/src/pair.ts
packages/prefs/src/prefBindings.ts
packages/prefs/src/react.ts
packages/prefs/src/scopedUnit.ts
packages/prefs/src/snapshot.ts
packages/prefs/src/sources/policy.ts
packages/prefs/src/sources/prefsSource.ts
packages/prefs/src/sources/selectionSource.ts
packages/prefs/src/sources/valuesSource.ts
packages/prefs/src/splitCheck.ts
packages/prefs/src/stamp.ts
packages/prefs/src/store.ts
packages/prefs/src/storeWrites.ts
packages/prefs/src/tabRuns.ts
packages/prefs/src/tags.ts
packages/prefs/src/testing/editAssetSet.ts
packages/prefs/src/type.ts
packages/prefs/src/usePrefsStore.ts
packages/prefs/src/vite.ts
packages/prefs/src/weightAxes.ts

<!-- done: 16 findings, files read: 22 -->
