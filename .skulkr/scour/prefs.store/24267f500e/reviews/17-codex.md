## Cyclic legacy selectors disagree between ordinary and contextual reads
- where: packages/prefs/src/snapshot.ts:156 (createSnapshots)
- scenario: Persist two enum selectors with legacy scopes over each other, then open a schema where both are plain enums with default "a" and both stored scopes have shared value "b". Cycle resolution records "a" for the first selector it reenters, but the ordinary snapshot folds that same selector's scope again and returns "b". A contextual read with an empty at map returns "a", and dependent values follow "a" while the selector itself displays "b".
- evidence: read
- severity: medium
- size: line
- cause: snapshot refolds selector values after cycle resolution
- confidence: sure

## A failed migration can permanently retain a later shared store cache
- where: packages/prefs/src/usePrefsStore.ts:84 (acquire)
- scenario: A migration throws while a component opens schema A. An error boundary recovers by rendering schema B with the same storage and prefix and a migration that succeeds. A's zero-holder entry was installed before the throw and never scheduled for cleanup. When B unmounts, the stale A entry keeps bySchema nonempty, preventing cache retirement and keeping its listeners attached.
- evidence: read
- severity: medium
- size: function
- cause: schema entry published before fallible open
- confidence: sure

## The store treats the root path as an empty subtree
- where: packages/prefs/src/store.ts:350 (leavesUnder)
- scenario: Change view.grid and call store.isAtReset('') and store.reset(''), using the schema's empty string root path. The check answers true and the reset warns and leaves the edit intact. The same path means the whole schema to the shared source reset planner.
- evidence: read
- severity: medium
- size: line
- cause: subtree matching handles only an omitted root path
- confidence: sure

## An encoded toggle can discard a change that encodes to an absent field
- where: packages/prefs/src/prefBindings.ts:69 (usePrefToggle)
- scenario: Bind a boolean that defaults to true and uses the documented encoding convention where write(false) returns undefined. Have its decoder treat true as on and undefined as off. Turning it off passes undefined to store.set, which removes the non-clearable leaf's record. The store reads the default true immediately and after reopening, so the control cannot stay off.
- evidence: read
- severity: medium
- fix: packages/prefs/src/storeWrites.ts, packages/prefs/src/snapshot.ts, packages/prefs/src/prefBindings.ts
- size: design
- cause: encoded absence and resetting to default share one storage representation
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

<!-- done: 4 findings, files read: 24 -->
