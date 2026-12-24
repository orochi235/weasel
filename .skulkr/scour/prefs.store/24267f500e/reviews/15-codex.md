## A scope cycle can display a different selector option from the one the store uses
- where: packages/prefs/src/snapshot.ts:156 (createSnapshots)
- scenario: Define two enums A and B, both with options light and dark and default light. Use the documented whole-scope setter to store A split by B and B split by A, with each scope mapping light to dark and dark to light. With A visited first, cycle resolution fixes A to light and B to dark. Change A's dark branch to dark as well. The store still uses light for A internally, but its ordinary get folds the A scope again under B=dark and returns dark. A dependent preference split by A reads its light branch, and get(A, { at: {} }) reads light too.
- evidence: read
- severity: medium
- fix: packages/prefs/src/store.ts
- size: line
- cause: snapshot folds selectors again after choosing a cycle fallback
- confidence: sure

## Breaking one link in a pair chain also breaks the intact pair after it
- where: packages/prefs/src/pair.ts:27 (pairRuns)
- scenario: A pairs with B, B pairs with C, and a user reorders the rows to A, an unrelated row, B, C. The run starting at A correctly ends at the unrelated row, but the precomputed row key for B still points to A. B therefore cannot start a row with C even though B declares the pair and C immediately follows it.
- evidence: read
- severity: medium
- size: function
- cause: row membership is assigned before adjacency splits runs
- confidence: sure

## A clearable enum encoding can turn a stored empty pin back into a visible selection
- where: packages/prefs/src/prefBindings.ts:53 (useShown)
- scenario: A clearable enum uses an encoding whose read maps an absent stored value to its regular option, for example to support an omitted field in the object's stored shape. Bind the same leaf to a choice control and deselect. The hook writes undefined and the store correctly pins the leaf empty, but the hook sends that undefined through the decoder and immediately displays the regular option again instead of null.
- evidence: read
- severity: medium
- size: function
- cause: empty pins are decoded as ordinary stored values
- confidence: sure

## An offset in a unit scope changes the inspector's displayed widths and heights
- where: packages/prefs/src/scopedUnit.ts:43 (prefLeafInUnitScopes)
- scenario: Put a node inside a unit scope whose boundary scale is { factor: 2, offset: 10 }. The inspector's measure: 'length' width field uses that same affine conversion as its position fields, so typing a width of 3 stores a world width of 16. A span of 3 local units is 6 world units, regardless of the local origin. The built-in pose width and height and the text node's padding all use this path.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/number.ts, packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts
- size: design
- cause: the schema and conversion use one measure for positions and lengths
- confidence: sure

## An empty auto value falls through to the pinned scope when the user edits one option
- where: packages/prefs/src/storeWrites.ts:113 (prefWrites.set)
- scenario: Make a clearable numeric preference start auto with no auto.value, and give it a pinned defaultScope with different light and dark values. Both options read undefined while auto. Set only the dark value. The first write takes the pinned defaultScope as its starting point and brings back the light value, even though the light option was empty before the edit. An auto scope holding actual values preserves its other options on this same path.
- evidence: read
- severity: medium
- size: function
- cause: undefined auto values and absent auto state share the write fallback
- confidence: sure

## Retiring an unread React store can leave its cache retrying indefinitely
- where: packages/prefs/src/usePrefsStore.ts:63 (closeUnheldSoon)
- scenario: The synchronous adapter fails its initial read, a mounted component edits a preference while unread, then the last holder unmounts while storage remains unavailable. The lent store only flushes, the shared cache cannot send the queued write until the first read lands, and retirement requires an empty queue. An abandoned prefix therefore keeps its cache and read retry timer indefinitely, even though no holder can use the store anymore.
- evidence: read
- severity: low
- size: design
- cause: retirement waits for writes that depend on an unread cache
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

<!-- done: 6 findings, files read: 24 -->
