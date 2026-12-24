## Numeric child keys ignore saved group order
- where: packages/prefs/src/order.ts:22 (orderPrefGroup)
- scenario: A group with children keyed "2025" and "2026" is given the saved order ["2026", "2025"]. The sorted loop inserts them in that order, but Object.keys and Object.entries on the returned children put the integer keys back in ascending order. The surface still displays 2025 first.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/groups.ts
- size: design
- cause: object enumeration sorts integer keys
- confidence: sure

## Explicit selector reads and weighted selector reads disagree when combined
- where: packages/prefs/src/store.ts:243 (createPrefsStore.get)
- scenario: An older record holds an enum selector as a scope by another enum. Its branches select different valid options. After the schema removes that enum's own scopes, read it with weights selecting the other branch and at set to {}. The presence of at bypasses weighting and returns the current branch's option. The same weights without at return the weighted branch, though an empty at changes no selector.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selector shortcut discards weights even without a selector override
- confidence: sure

## A hypothetical write uses the live option of a dependent legacy selector
- where: packages/prefs/src/storeWrites.ts:117 (prefWrites.set)
- scenario: Keep an old mode record split by theme, mapping light to basic and dark to advanced, after removing mode's own scopes. A size pref is split by mode. With theme currently light, get('size', { at: { theme: 'dark' } }) reads the advanced member. The matching set with that at writes the basic member because it overlays theme onto the live selection without recomputing mode. Theme can remain a read selector even if no leaf still declares it.
- evidence: read
- severity: medium
- fix: packages/prefs/src/store.ts
- size: function
- cause: write selection skips hypothetical dependency resolution
- confidence: sure

## Closing a store retains its subscribers and can continue notifying them
- where: packages/prefs/src/store.ts:151 (createTeller.close)
- scenario: Two listeners subscribe in order. The first closes the store during a notification. The second still runs because close only gates future emits. Both callbacks also stay in the emitter for as long as the caller keeps the closed store for its in-memory reads.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: close leaves the listener table populated
- confidence: sure

## A store cache can remain subscribed after its last component unmounts
- where: packages/prefs/src/usePrefsStore.ts:81 (closeSharedOnceFlushed)
- scenario: Unmount the last component after an edit while the storage adapter is failing writes. Both flush attempts return false. Retirement returns with the cache, version watcher, and storage listeners intact. Even if the queued write later succeeds, nothing attempts retirement again, so the prefix remains open with no holders.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failed flush abandons retirement
- confidence: sure

## A concurrent dependency change can be missed by the stylesheet build
- where: packages/prefs/src/vite.ts:105 (buildSheet)
- scenario: During a rebuild, a schema starts importing a new defaults module. Save the new dependency after the runner has read it but before runnerImport resolves, for example while another top-level import finishes. The dependency is in neither the last sheet's watch set nor the pending read set when watchChange runs, so the older defaults can be published and cached.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dependency tracking starts after module evaluation
- confidence: likely

## Toggle binding rejects supported encoded and initially Auto booleans
- where: packages/prefs/src/prefBindings.ts:43 (usePrefToggle)
- scenario: Open the schema from prefBindings.test.tsx while preserving its literal types. The italic leaf stores strings and the initially Auto snap leaf can read undefined. Neither stored type extends boolean, so the hook rejects both paths at compile time. Its implementation handles both, and the existing test bypasses the signature with casts.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: toggle eligibility uses the stored type
- confidence: sure

## Choice binding exposes the stored type for a decoded option
- where: packages/prefs/src/prefBindings.ts:58 (usePrefChoice)
- scenario: Use the Weight schema from prefBindings.test.tsx with literal types and an encoding whose write returns number. The binding declares value as a number, but selecting Bold makes value equal to the decoded string "bold". A choice control typed for the enum's string options cannot consume the binding with its actual type.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: decoded output is cast to the storage representation
- confidence: sure

## Choice binding excludes the clearable and Auto enums its read path handles
- where: packages/prefs/src/prefBindings.ts:58 (usePrefChoice)
- scenario: Bind a choice control to the initially Auto order leaf from prefBindings.test.tsx while preserving its literal types. Its value type includes undefined until pinned, so the path fails the string-or-number constraint. The hook already supplies the displayed default in this state. A clearable enum's path fails the same constraint when a control needs to display its empty selection.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: choice eligibility excludes unset values
- confidence: sure

## Building a display unit for a scene with no declared unit scope throws
- where: packages/prefs/src/scopedUnit.ts:15 (unitScopedPrefUnit)
- scenario: A display caller passes the enclosing unit scopes returned by sceneDeclaredScopes for a node with no unit-bearing ancestor. The result is an ordinary empty UnitScope array accepted by the helper's signature. The helper dereferences an absent last scope and throws before rendering. The signature should require a nonempty chain if a display unit cannot be produced from an empty one.
- evidence: read
- severity: low
- fix:
- size: design
- cause: nonempty input invariant missing from the type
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

<!-- done: 10 findings, files read: 24 -->
