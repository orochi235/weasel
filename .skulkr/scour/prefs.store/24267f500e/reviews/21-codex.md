## Reordering a group cannot move a numeric child key
- where: packages/prefs/src/order.ts:25 (orderPrefGroup)
- scenario: A group has children keyed `'1'` and `'2'` and its stored order is `['2', '1']`. The function computes that order, but consumers enumerating the returned children still see `['1', '2']`, because ordinary objects enumerate integer index keys in numeric order.
- evidence: read
- severity: low
- size: design
- cause: requested order represented by object insertion order
- confidence: sure

## A nested proposal reads as the leaf default until an edit materializes it
- where: packages/prefs/src/repairedOverrides.ts:15 (repaired)
- scenario: Read `size` before the first write in the nested proposal example in `store.scopeSpec.test.ts`. Dark mode proposes a split with compact 2 and roomy 8, but both read 1. The repair passes the entire split object to the number validator. Writing compact materializes the nested split, at which point roomy starts reading 8 even though that option was untouched.
- evidence: read
- severity: medium
- size: function
- cause: scalar repair applied to the scope envelope
- confidence: sure

## A selector used only by a proposal can change a reading without notifying subscribers
- where: packages/prefs/src/snapshot.ts:170 (createSnapshots)
- scenario: A custom leaf with a pass-through kind has a closed mode override that proposes a density split, and the caller replaces the held value with a mode scope containing an empty `$in`. Reading in the proposed mode follows density through the proposal. Setting density changes the result of `get`, but subscribers hear only about density, because the held scope contains no density branch for the dependency walk to find.
- evidence: read
- severity: medium
- size: function
- cause: dependency collection skips schema proposals
- confidence: sure

## An encoded selection field still offers reset after being reset
- where: packages/prefs/src/sources/selectionSource.ts:52 (createSelectionSource)
- scenario: Reset Italic on a selected text node. The panel writes the encoded reset value `undefined`, removing `fontStyle` so it renders upright. The panel source preserves absence for this leaf and the reset check compares that absence with the boolean default `false`. Reset remains available and plans the same removal again.
- evidence: read
- severity: medium
- size: function
- cause: encoded reset writes and reset comparisons use different representations
- confidence: sure

## An overlay alias can reset a different leaf from the one it shows
- where: packages/prefs/src/sources/policy.ts:26 (sourceResetPlan)
- scenario: The overlay has an alias at `shortcut` pointing to `view.grid`. The form declares its own numeric leaf at `shortcut` and an alias `gridRow` whose `of` is `shortcut`. The alias renderer follows the overlay chain and shows the grid toggle. Resetting that alias stops at the form's numeric leaf and can write its numeric default at `shortcut`, leaving the grid untouched.
- evidence: read
- severity: medium
- size: function
- cause: reset interleaves form lookups with overlay alias traversal
- confidence: sure

## A removed selector option prevents clearing the last readable value
- where: packages/prefs/src/storeWrites.ts:88 (prefWrites)
- scenario: A clearable numeric pref with default 8 has a stored mode scope containing `light: 5` and `classic: 7`. The new schema removes Classic from the plain mode enum. Clearing Light leaves a stamped scope containing only Classic. The read drops Classic and returns 8 instead of pinning the pref empty, because the clear counted the unreadable Classic member as a surviving value.
- evidence: read
- severity: medium
- size: function
- cause: write validation discards the filtered scope and keeps the original
- confidence: sure

## Editing a nested proposal can persist its untouched infinite number as null
- where: packages/prefs/src/storeWrites.ts:138 (prefWrites)
- scenario: Use a number with `endless: 'max'` and a mode override proposing a density scope with compact 2 and roomy Infinity. Set compact to 3. The nested scope copied into the record carries raw Infinity for roomy. JSON-backed storage writes it as null, so Roomy reads Infinity in the open store and the leaf default after reopening.
- evidence: read
- severity: medium
- size: function
- cause: proposed members enter storage after infinity encoding
- confidence: sure

## A cache can stay registered after its last hook unmounts and storage disappears
- where: packages/prefs/src/usePrefsStore.ts:68 (closeUnheldSoon)
- scenario: A synchronous adapter opens successfully, then its backing store disappears and pending writes reject with the documented `StorageAbsentError`. Unmount the last holder with a pending edit. The cache flush leaves that edit queued and deliberately schedules no retry. Retirement depends entirely on the drained callback, so the cache and its listeners remain attached with no owner.
- evidence: read
- severity: medium
- fix: packages/prefs/src/usePrefsStore.ts, packages/storage/src/writeQueue.ts
- size: design
- cause: retirement only handles a drained queue
- confidence: sure

## Converting weights to axes and back can erase an omitted selector's current choice
- where: packages/prefs/src/weightAxes.ts:30 (createWeightAxes)
- scenario: Current mode is Dark and a scoped gap has Dark 12 and default 4. Pass weights for a different selector through the documented axes conversion. Before conversion the omitted mode keeps Dark and gap reads 12. After conversion, mode has an explicit all-zero weight row. The store replaces the Dark weight with that empty contribution and gap reads 4.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts
- size: function
- cause: zero-filled axis rows suppress the fallback for omitted selectors
- confidence: sure

## A flat record source passes flat siblings to root-level updates
- where: packages/prefs/src/sources/valuesSource.ts:98 (recordParent)
- scenario: Create a record source with `{ 'mode': 'auto', 'view.zoom': 2 }`. An update of Mode that derives its next value from the root sibling object sees `siblings['view.zoom']` and cannot read `siblings.view.zoom`. An update below a dotted parent receives a nested object for its siblings, as does an update of the same root field through `createValuesSource`.
- evidence: read
- severity: low
- size: line
- cause: the root branch skips nesting the flat values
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
