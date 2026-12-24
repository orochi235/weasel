## Closing a store retains its subscriber callbacks
- where: packages/prefs/src/store.ts:151 (createTeller)
- scenario: Subscribe a component, close the store, and retain the store for its documented local reads and writes after close. The teller can never notify again, but its emitter still holds the component callback and accepts further subscriptions. Closing should release those listeners.
- evidence: read
- severity: medium
- fix: packages/registry/src/emitter.ts
- size: function
- cause: close disables delivery without clearing subscriptions
- confidence: sure

## Control bindings use the persisted type to type the displayed value
- where: packages/prefs/src/prefBindings.ts:43 (usePrefToggle), packages/prefs/src/prefBindings.ts:58 (usePrefChoice)
- scenario: Bind the schema builders' encoded Italic boolean that stores a string and encoded Mode enum that stores a number, as demonstrated in packages/prefs-schema/src/paths.test.ts. The toggle path is rejected because the persisted type is string. The choice path passes but its value is typed as the persisted number even though the hook returns the decoded option string. The hooks also reject ordinary Auto toggles and choices with no Auto value because their persisted types include undefined, despite implementing a display fallback for them.
- evidence: read
- severity: medium
- size: design
- cause: stored value type used in place of the control value type
- confidence: sure

## The choice binding selects a default when the encoding reports no selection
- where: packages/prefs/src/prefBindings.ts:31 (useShown)
- scenario: Bind a numeric-encoded enum whose decoder returns undefined on an older stored number that no longer maps to an option. The store preserves encoded values and the decoder's documented answer means select nothing, but the binding selects the default option. This displays an option the decoder explicitly did not select.
- evidence: read
- severity: medium
- size: line
- cause: fallback applied after decoding
- confidence: sure

## A failed final flush can leave an unheld React cache open indefinitely
- where: packages/prefs/src/usePrefsStore.ts:81 (closeSharedOnceFlushed)
- scenario: Update a preference and unmount the last holder while two consecutive write attempts fail. Retirement exits. The storage queue can retry successfully later, but nothing then retires the prefix, so the cache and its version and storage subscriptions remain held for the lifetime of the adapter. A stopped read-only cache with queued writes can also reach this branch.
- evidence: read
- severity: medium
- size: function
- cause: retirement abandoned after two failed flushes
- confidence: sure

## A reset skips local alias chains when an overlay schema is present
- where: packages/prefs/src/sources/policy.ts:27 (sourceResetPlan)
- scenario: A layout alias at `shortcut` points to another layout alias at `secondary`, which points to the actual `view.grid` pref in the over schema. Resetting just `shortcut` looks up `secondary` only in the over schema because the local node is an alias. That lookup fails, so no reset is written and sourceIsAtReset reports true even with a changed grid value. The alias resolver supports following alias chains when the lookup returns the intermediate alias.
- evidence: read
- severity: medium
- size: function
- cause: overlay lookup shadows a local intermediate alias
- confidence: sure

## An absent record entry can report reset while displaying a different value
- where: packages/prefs/src/sources/valuesSource.ts:120 (createRecordSource)
- scenario: Create a record source for a boolean with default true and pass an empty values record. The source explicitly reads the field as undefined and does not supply defaults, but the reset planner substitutes true when comparing and decides there is no reset to write. The reset operation should be able to write true to that empty entry.
- evidence: read
- severity: low
- size: function
- cause: reset comparison applies a fallback omitted by the source read
- confidence: sure

## A typed empty scope list throws while building a display unit
- where: packages/prefs/src/scopedUnit.ts:15 (unitScopedPrefUnit)
- scenario: Pass the scope list returned by sceneDeclaredScopes for a node without a unit-declaring ancestor. That scene API ordinarily returns an empty array. The helper accepts the array type but dereferences a nonexistent innermost scope. A signature requiring at least one scope would catch the missing context before this call.
- evidence: read
- severity: low
- size: design
- cause: array type does not express the required innermost scope
- confidence: sure

## A failed schema import leaves its failing dependencies unwatched by the CSS plugin
- where: packages/prefs/src/vite.ts:99 (buildSheet)
- scenario: Start dev with a prefs schema that imports a local defaults module containing a syntax error. The entry path is registered before import, but dependencies are added only after runnerImport succeeds. The plugin's failure handler therefore watches the schema entry and misses the broken dependency. Fixing only the defaults module leaves the virtual CSS without the dependency edge needed to reload it.
- evidence: read
- severity: medium
- size: design
- cause: dependency collection only runs after successful evaluation
- confidence: likely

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

<!-- done: 8 findings, files read: 24 -->
