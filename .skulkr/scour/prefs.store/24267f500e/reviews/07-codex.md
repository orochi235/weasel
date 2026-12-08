## A retired split selector can report a different option from the one it applies
- where: packages/prefs/src/snapshot.ts:157 (createSnapshots)
- scenario: The cache retains an old scope for enum C split by B from when B was plain, and a scope for enum B split by A from a later release. The current schema declares both B and C plain and uses C as a selector for another preference. With A selecting B's second option and C's shared option differing from its branch for that option, selectionOf computes C from the shared member. The final fold reads C from the branch, so dependents can use a different C option than store.get(C) reports.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: split selector resolution ignores other split selectors in the selection pass
- confidence: sure

## Writes made after close starts can still be persisted
- where: packages/prefs/src/store.ts:254 (createPrefsStore.close)
- scenario: Queue an edit on a store from openPrefs, start close() on a slow adapter, and write a second value before awaiting close. The store already reports closed and warns that the second edit will be local. Its cache still accepts queued writes while the first flush is in flight, and its close loop flushes the second edit as well. Reopening can read the supposedly local edit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: store closes before the underlying cache stops accepting persistent writes
- confidence: sure

## Explicit selector overrides leave dependent legacy selectors at their live options
- where: packages/prefs/src/store.ts:210 (createPrefsStore.get)
- scenario: The current schema no longer declares B split by A, but B still holds a readable old scope with a distinct option for each A option. With A live at x, asking get(B, { at: { A: 'y' } }) still returns the option for x. values({ at: { A: 'y' } }) does the same, and another pref split by B also reads the wrong branch under that hypothetical selection.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts
- size: function
- cause: hypothetical selection patches a previously computed selection without refolding its dependent selectors
- confidence: sure

## A failed render can leave a prefs cache open indefinitely
- where: packages/prefs/src/usePrefsStore.ts:85 (acquire)
- scenario: Mount a valid schema, then attempt to render a second schema with an invalid dotted group key over the same adapter and prefix. The failing render adds an entry to bySchema, then prefLeaves throws before any cleanup is scheduled. When the valid component unmounts, the failed entry keeps bySchema nonempty and the shared cache retains its storage and lifecycle listeners.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared registration precedes validation and has no failure cleanup
- confidence: sure

## Pair runs merge partners that violate the declared sequence
- where: packages/prefs/src/pair.ts:27 (pairRuns)
- scenario: A declares with: ['b', 'c'], then a user orders the rows A, C, B. Both partners have the same row key, so the function merges all three in the new order even though the pairing contract requires each partner to follow the preceding declared member. A, C alone also pairs across a missing first partner.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared row identity replaces the declared partner order
- confidence: sure

## A failed imported dependency is never registered for stylesheet recovery
- where: packages/prefs/src/vite.ts:99 (buildSheet)
- scenario: A schema module imports a helper with a syntax error. Initial virtual CSS load fails, and its error path watches only the schema entry paths since runnerImport rejects before dependencies can be read. Saving a fix to the helper alone does not invalidate and retry the virtual stylesheet through this plugin.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: dependency discovery is available only after successful module evaluation
- confidence: likely

## Turning Auto off can fill a clearable preference that currently reads empty
- where: packages/prefs/src/store.ts:201 (createPrefsStore.setAuto)
- scenario: A clearable number has default 8 and starts Auto with no auto.value. It reads undefined. Calling setAuto(path, false) writes 8 even though this API says a clearable leaf reading nothing is pinned empty. The ordinary set(path, undefined) path can already store the empty pin.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unconditional fallback from missing Auto value to the default
- confidence: sure

## Pinning a scoped Auto value can expose overridden defaults in other options
- where: packages/prefs/src/store.ts:201 (createPrefsStore.setAuto)
- scenario: A number starts Auto at 10 and has a closed theme scope with a proposed dark value of 20. While Auto, both themes read 10. With the live theme light, setAuto(path, false) makes a scalar write under light and stores 10 as the shared member. Dark now reads 20 through its proposed override even though pinning the Auto value is meant to preserve what the options read.
- evidence: read
- severity: medium
- fix: packages/prefs/src/storeWrites.ts
- size: function
- cause: a whole-value pin uses the edit path for a single selection
- confidence: sure

## Clearing one nested option drops other options' proposed values
- where: packages/prefs/src/storeWrites.ts:45 (dropCleared)
- scenario: A number defaults to 1, has a closed outer scope with a stored types branch, and its shared member is a nested layout scope proposing 3 for explorer and 5 for grid. Clear explorer under the shared outer option with set(path, undefined, { at }). The nested scope has no explicit members left, so dropCleared removes it entirely while retaining types. Grid now reads 1 instead of its unchanged proposed value of 5.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pruning considers only stored members and ignores schema-proposed members
- confidence: sure

## An older unmount can evict a shared cache before a later unmount's writes land
- where: packages/prefs/src/usePrefsStore.ts:76 (closeSharedOnceFlushed)
- scenario: Unmount while write A is flushing, remount on the same prefix, then write B and unmount again before A lands. When A lands, the first cleanup sees an empty bySchema and removes the shared cache although the second cleanup's flush is still pending. A third mount in that interval opens from storage and misses B on its first render.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cache retirement checks current holder count without checking for a newer cleanup
- confidence: sure

## Multi-selection reset can treat absent target properties as already at default
- where: packages/prefs/src/sources/selectionSource.ts:44 (createSelectionSource)
- scenario: A selection host supplies shown so one target without an optional property shows undefined, and the leaf's declared default is a number. With every target so absent, valueAt correctly shows no property. Reset planning passes that reading to readingIsAtReset, which applies prefValueOrDefault again and concludes every target already holds the default, so the host never receives the reset to that default.
- evidence: read
- severity: low
- fix: packages/prefs/src/autoReset.ts
- size: function
- cause: reset comparison defaults a reading after the host's shown policy
- confidence: likely

## A legacy object value can be mistaken for its own version envelope
- where: packages/prefs/src/stamp.ts:26 (isStampedRecord)
- scenario: Upgrade an unstamped object preference holding exactly { "$at": 2, "value": 15 }, where both names are application fields and the old store version is 0. Opening with one migration treats the object as a version-2 envelope, exposes only 15 for repair, and can force the entire store read-only because the supposed stamp is newer. The original object should reach the version-0 migration intact.
- evidence: read
- severity: low
- fix: packages/prefs/src/migrate.ts
- size: design
- cause: stamp shape overlaps valid unstamped application data
- confidence: sure

## A choice binding can return undefined through a non-optional value type
- where: packages/prefs/src/prefBindings.ts:60 (usePrefChoice)
- scenario: An encoded, non-clearable enum has a stored ID that its decoder no longer recognizes after an option is removed. PrefEnumEncoding.read expressly supports returning undefined to show no selection. The hook returns that undefined as value, although PrefChoiceBinding types it as the enum option union and useShown promises that a control never receives undefined.
- evidence: read
- severity: low
- fix:
- size: function
- cause: decoded value is asserted to the stored leaf type without representing a missing choice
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

<!-- done: 13 findings, files read: 22 -->
