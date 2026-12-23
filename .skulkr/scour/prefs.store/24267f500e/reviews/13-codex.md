## A chain of declared scene scopes can crash unit lookup
- where: packages/prefs/src/scopedUnit.ts:15 (unitScopedPrefUnit)
- scenario: Pass sceneDeclaredScopes for a node outside any scoped container → the returned UnitScope[] is empty and reading the innermost system throws. The signature should require a nonempty chain if it cannot produce a unit without one.
- evidence: read
- severity: low
- size: design
- cause: unchecked requirement for an innermost scope
- confidence: sure

## The first write to a multi-axis pref can overwrite an entire outer option
- where: packages/prefs/src/storeWrites.ts:120 (prefWrites)
- scenario: Declare a size with open scopes for theme and density, with neither an existing record nor a split default. Write size 24 at dark and compact → writeDeclared stores a scalar at the dark branch because that branch had no inner scope. Dark and comfortable now also reads 24 instead of keeping its default.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/scope.ts
- size: function
- cause: recursion requires an existing inner scope
- confidence: sure

## Scoped writes ignore an override for a retained legacy selector
- where: packages/prefs/src/storeWrites.ts:117 (prefWrites)
- scenario: Remove a leaf's theme scope declaration while keeping its old scoped record and the theme enum. Use a read with at to preview another theme, then edit a different still-scoped leaf whose selector is itself a legacy split by theme → the read resolves selector dependencies under the requested theme, but the write uses the current selection and filters at through declared selectors only, so it edits the current branch.
- evidence: read
- severity: medium
- fix: packages/prefs/src/store.ts, packages/prefs/src/snapshot.ts
- size: function
- cause: writes and hypothetical reads resolve selections differently
- confidence: sure

## Closing a store hides pending persistence from a subsequent flush
- where: packages/prefs/src/store.ts:279 (createPrefsStore)
- scenario: Queue a preference edit through an asynchronous adapter, call close, then await flush while the closing write is still in flight → flush uses the new empty memory cache and can report true before the original write completes or even when it fails.
- evidence: read
- severity: medium
- size: function
- cause: flush switches to the detached cache during close
- confidence: sure

## A hook leaves the shared cache open permanently after failed retirement
- where: packages/prefs/src/usePrefsStore.ts:81 (closeSharedOnceFlushed)
- scenario: Unmount the final holder after a write while the adapter is failing. Both flushes return false, then the adapter recovers and the queue retries successfully → there is no remaining holder or retirement callback to close the cache, unsubscribe its version watch, or release its lifecycle listeners.
- evidence: read
- severity: medium
- size: function
- cause: failed retirement has no completion path
- confidence: sure

## A hidden first partner breaks a row for its remaining visible partner
- where: packages/prefs/src/pair.ts:30 (pairRuns)
- scenario: Width names height and depth as its partners and the surface hides height, leaving width and depth adjacent → depth is already assigned to width's row by prefPairRows, but pairRuns compares it with the absent height and draws two separate rows.
- evidence: read
- severity: medium
- size: function
- cause: adjacency check includes absent partners
- confidence: sure

## A failed schema import loses the dependency watch needed to recover
- where: packages/prefs/src/vite.ts:99 (buildSheet)
- scenario: Start development with a schema that imports a helper containing a syntax error. The runner rejects before returning dependencies, and load only registers the schema module itself. Fixing the helper alone cannot invalidate the failed virtual stylesheet through that dependency.
- evidence: read
- severity: medium
- size: design
- cause: dependency discovery is only returned on successful import
- confidence: likely

## Record-source updates omit the siblings supplied by other source implementations
- where: packages/prefs/src/sources/valuesSource.ts:117 (createRecordSource)
- scenario: Bind a field in a standalone bar to a record with both width and height, then use PrefsSource.update to derive width from the current height through the callback's siblings argument → the record source only passes the old width. The values source passes the containing record for the equivalent top-level field.
- evidence: read
- severity: low
- size: line
- cause: update drops the record argument
- confidence: sure

## An unrelated selection override disables blending for a legacy scoped selector
- where: packages/prefs/src/store.ts:243 (createPrefsStore)
- scenario: Use the retained legacy style selector from store.scopeRead.test.ts, whose dark member is bold and whose light member is plain. With mode currently dark, read style with weights giving light all the weight → the result is plain. Add at: {} to the same read → the result becomes bold because any at object bypasses weighting for selector paths, even though no option for style was supplied.
- evidence: read
- severity: medium
- size: function
- cause: presence of an at object bypasses weighted resolution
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

<!-- done: 9 findings, files read: 24 -->
