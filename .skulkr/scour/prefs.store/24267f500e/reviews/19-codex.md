## A failed migration leaves a schema registered as if it still used the shared cache
- where: packages/prefs/src/usePrefsStore.ts:84 (acquire)
- scenario: A component opens schema A with a migration that throws. After the app handles the error, a component opens schema B on the same adapter and prefix with a corrected migration, then unmounts. A was entered in bySchema before the throw and never got a cleanup. B's cleanup leaves A in the map, so the cache and its storage listeners stay alive after the last holder leaves.
- evidence: read
- severity: medium
- size: function
- cause: registration precedes a fallible open and has no rollback
- confidence: sure

## A closed store reports a pending initial storage read as complete
- where: packages/prefs/src/store.ts:263 (createPrefsStore)
- scenario: Open a store while its adapter cannot read and confirm read() returns false. Close it before the adapter recovers, then call read() or whenRead(). Both use the detached memory cache, whose initial records are only a copy of whatever the unread store held. The calls report successful initialization even though the preference records were never loaded from storage.
- evidence: read
- severity: low
- size: function
- cause: read readiness follows the detached value cache
- confidence: sure

## Reset can resolve an overlay alias to a different leaf than the form displays
- where: packages/prefs/src/sources/policy.ts:27 (sourceResetPlan)
- scenario: Give a PrefsForm an overlay that declares gap with default 8 and a layout that declares its own gap with default 4 plus an alias spacing pointing to gap. At a held value of 12 the alias displays the overlay leaf. Resetting spacing instead resolves gap to the layout leaf through sourceRootAt and writes 4 on a values source, where the displayed target's reset value is 8. The target exists in the overlay and involves no chain of layout aliases.
- evidence: read
- severity: medium
- size: function
- cause: alias reset uses local-first target lookup
- confidence: sure

## Overlapping pair declarations strand the last adjacent partner
- where: packages/prefs/src/pair.ts:30 (pairRuns)
- scenario: Render adjacent controls A, B, C, D. A declares partners B and C, and B declares partners C and D. Both lists follow the sibling order and prefPairRows assigns all four controls to A's row. pairRuns appends C and D after the original B and C, so after consuming C it expects C a second time and leaves D on its own row.
- evidence: read
- severity: low
- size: function
- cause: partner expansion queues an existing member twice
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
