## A hypothetical read ignores weights when reading a legacy scoped selector
- where: packages/prefs/src/store.ts:243 (get)
- scenario: A stored enum scope for theme still reads by mode after theme's scope declaration is removed. With mode at day, get('theme', { weights: { mode: { night: 1 } } }) reads the night member. Adding at: {} to that same read returns the day member because the selector shortcut skips the supplied weights. An empty selection override should preserve the weighted result.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: selector shortcut bypasses weight folding
- confidence: sure

## Reordering numeric preference keys silently preserves their original order
- where: packages/prefs/src/order.ts:27 (orderPrefGroup)
- scenario: A group of numbered presets has children '1' and '2'. Passing { '': ['2', '1'] } processes them in the requested order, but enumerating the returned children still yields '1', '2' because ordinary objects enumerate integer-index keys numerically.
- evidence: read
- severity: low
- fix:
- size: design
- cause: order represented by object insertion
- confidence: sure

## A permanently failed flush leaves an unmounted hook's cache subscribed
- where: packages/prefs/src/usePrefsStore.ts:81 (closeSharedOnceFlushed)
- scenario: A mounted settings screen makes a write that the storage adapter permanently rejects, then unmounts. If both retirement flushes return false, the prefix remains in the map keyed by the app's long-lived adapter, and the cache and version watch stay open indefinitely even though no component holds them or ever reopens that prefix. The unmount path should retire the cache and its listeners after handling the failed write.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failed flush aborts final teardown
- confidence: sure

## Closing a store retains its subscribers
- where: packages/prefs/src/store.ts:151 (createTeller)
- scenario: An app closes a prefs store while retaining the reference for session-only reads and writes, which the closed-store API supports. Subscribers registered for its open lifetime remain in the emitter and keep their captured state alive even though the store can never notify them again. Closing only flips a flag, and subscribing after close also retains a callback that cannot fire.
- evidence: read
- severity: low
- fix:
- size: function
- cause: closed emitter keeps listener table
- confidence: sure

## A hidden first partner prevents other visible partners from sharing their row
- where: packages/prefs/src/pair.ts:30 (pairRuns)
- scenario: A position leaf declares pair.with as ['y', 'z'], and a surface hides y while leaving the position leaf immediately followed by z. The pair map gives both visible leaves the same row, but the run compares z against the absent y and draws two rows. The remaining visible leaves are neighbors and can share the row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: absent partners remain in run order
- confidence: sure

## An empty scene scope list crashes the public unit helper
- where: packages/prefs/src/scopedUnit.ts:15 (unitScopedPrefUnit)
- scenario: A caller deriving a unit from a dynamically selected node passes its collected scopes when no unit scope encloses it. The supported array type admits an empty array, but reading system from its last element throws. The helper needs a nonempty input type if it requires an innermost system.
- evidence: read
- severity: low
- fix:
- size: design
- cause: nonempty scope requirement missing from signature
- confidence: sure

## React preference bindings use the stored type for the control
- where: packages/prefs/src/prefBindings.ts:7 (PrefPathHolding)
- scenario: With the encoded leaves exercised in prefBindings.test.tsx, Italic stores 'italic' or 'normal', so the toggle's boolean path constraint rejects it without the test's casts. Weight stores 400 or 700, so the choice binding advertises a numeric value even though it returns the decoded string 'regular' or 'bold'. The control signature should follow the decoded leaf type, including for auto leaves whose stored type also includes undefined.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: stored value type reused for decoded controls
- confidence: sure

## Fixing a broken imported schema dependency can leave the virtual stylesheet in error
- where: packages/prefs/src/vite.ts:98 (buildSheet)
- scenario: A schema imports its default colors from a separate TypeScript file that initially has a syntax error. runnerImport rejects before returning dependencies, so load's error path watches the schema entry without the broken import. Saving only the colors file after fixing the syntax does not invalidate the virtual stylesheet through the plugin's watch path.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: dependency discovery requires successful evaluation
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
