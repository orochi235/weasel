## A pair run accepts partners in the wrong order
- where: packages/prefs/src/pair.ts:28 (pairRuns)
- scenario: A declares its partners as [B, C], and a saved order puts the fields in A, C, B order → all three still form one paired row even though PrefPair requires each named partner to follow the preceding one in declaration order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the run compares row keys without checking partner order
- confidence: sure

## Pinning an empty clearable preference can replace it with its default
- where: packages/prefs/src/store.ts:201 (createPrefsStore)
- scenario: A clearable number has default 8 and starts auto without an auto value → turning Auto off changes its read from undefined to 8, although setAuto promises to pin a clearable leaf reading nothing empty.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unconditional default fallback for an undefined auto value
- confidence: sure

## Hypothetical reads keep migrated selectors on their original option
- where: packages/prefs/src/store.ts:211 (createPrefsStore)
- scenario: A legacy mode enum still stores light and dark branches under density, and gap splits by mode → get('gap', { at: { density: 'roomy' } }) uses the mode selected by the real density. Reading mode itself with the same at also returns that stale option, and setting gap with that at edits the real density's mode branch. These operations should use the mode that resolves under roomy.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts, packages/prefs/src/storeWrites.ts
- size: function
- cause: hypothetical selection patches the resolved current selection without refolding legacy selector scopes
- confidence: sure

## A chain of legacy selector scopes can resolve to inconsistent choices
- where: packages/prefs/src/snapshot.ts:177 (createSnapshots)
- scenario: Current density selects a branch of legacy theme, and the saved layout enum still has branches under theme → selectionOf computes layout using no theme weight, while the later public read of layout does use theme. A gap split by layout can therefore use a different option than get('layout') reports.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: all legacy selectors resolve independently against only plain selectors
- confidence: sure

## A whole-scope write can lose Infinity on reload
- where: packages/prefs/src/storeWrites.ts:99 (prefWrites)
- scenario: A number with no declared scopes gets set to a scope by an existing enum → nested Infinity reaches JSON without encoding and reloads as null. The same scope on a number with declared scopes preserves Infinity.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: whole-scope encoding is gated on current scope declarations
- confidence: sure

## A write immediately after close can still persist
- where: packages/prefs/src/store.ts:254 (createPrefsStore)
- scenario: An openPrefs store has a write in flight. Call close() and immediately set another value while the close promise is pending → the store reports closed and warns that the new write will not persist, but the underlying cache remains writable and drains writes added during close.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: design
- cause: the public store closes before its cache stops accepting persistent writes
- confidence: sure

## An encoded choice can return undefined in place of its default
- where: packages/prefs/src/prefBindings.ts:29 (useShown)
- scenario: A weight enum has default 'regular' and an encoding that reads 400 as 'regular', 700 as 'bold' and other inputs as undefined. A fresh store or an auto leaf with no auto value → usePrefChoice passes the default string to the decoder and returns undefined, although the choice should show 'regular'.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the declared fallback is passed through the stored-value decoder
- confidence: sure

## Failed schema validation leaves entries in the shared hook registry
- where: packages/prefs/src/usePrefsStore.ts:85 (acquire)
- scenario: A hook render passes a generated schema with a prohibited dotted key and an error boundary handles the throw → the shared entry already holds the schema, and the failure exits before cleanup is scheduled. Repeated attempts with new schema objects accumulate retained schemas for a long-lived adapter and prefix.
- evidence: read
- severity: low
- fix:
- size: function
- cause: registry insertion precedes validation and abandoned-render cleanup
- confidence: sure

## Changes to a newly imported CSS dependency can be lost during a build
- where: packages/prefs/src/vite.ts:105 (buildSheet)
- scenario: An edited schema adds a dependency. The runner reads that dependency, then awaits another import or top-level work. The new dependency changes before runnerImport resolves → watchChange cannot match it in either the old watch set or the pending set, so the stale result can become the cached virtual stylesheet.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dependencies are recorded only after the entire import resolves
- confidence: sure

## A disabled row can advertise a reset that does nothing
- where: packages/prefs/src/sources/policy.ts:37 (sourceLeafIsAtReset)
- scenario: A field has a nondefault value when enableIf becomes false → the row reset predicate reports that it needs a reset, while the reset planner skips it. The Prefs row builds a reset handler that cannot make any writes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: row reset availability ignores the enabled check used during execution
- confidence: sure

## An admitted selector can bypass validation after a real preference takes its name
- where: packages/prefs/src/splitCheck.ts:58 (admittedSelectors)
- scenario: An app adds a real mode enum but leaves mode in admits from the older schema → the store warns about the collision and still admits arbitrary mode strings. A caller passing a stale option through at can get a mode that the enum does not offer, or write a scoped branch that normal reads discard.
- evidence: read
- severity: low
- fix: packages/prefs/src/snapshot.ts, packages/prefs/src/store.ts
- size: function
- cause: diagnosed admission collisions remain active during reads and writes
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
<!-- done: 11 findings, files read: 22 -->
