## Stored order cannot move numeric group keys
- where: packages/prefs/src/order.ts:30 (orderPrefGroup)
- scenario: A schema uses child keys "1" and "2" for numbered entries and the stored order is ["2", "1"]. The function inserts the children in that order, but enumerating the returned children still yields "1", "2" because object enumeration sorts integer keys.
- evidence: read
- severity: low
- fix:
- size: design
- cause: object enumeration cannot represent the requested order
- confidence: sure

## A repeated partner can cut off the rest of a paired row
- where: packages/prefs/src/pair.ts:32 (pairRuns)
- scenario: Four adjacent controls are ordered a, b, c, d. The first declares b and c as partners, and b also declares c and d. All four resolve to a's row, but expanding b queues c a second time. After consuming c once the walk expects c again and puts d on its own row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: repeated partners remain in the pending order
- confidence: sure

## An enum starting Auto can get stuck in Auto when pinned
- where: packages/prefs/src/storeWrites.ts:126 (prefWrites.pin)
- scenario: Use an enum that starts Auto with no auto.value, has default undefined, and omits clearable. This is a valid plain enum with no default selection. Calling setAuto(path, false) falls back to that undefined default and deletes the already absent record. isAuto stays true after the explicit pin.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts, packages/prefs/src/store.ts
- size: design
- cause: storage cannot represent this pinned default distinctly from unset
- confidence: sure

## Failed persistence keeps an unmounted hook's cache alive
- where: packages/prefs/src/usePrefsStore.ts:68 (closeUnheldSoon)
- scenario: Edit a preference and unmount the last holder while the storage adapter continually rejects writes, for example with a full localStorage quota. The unmount only flushes, and retirement depends on the queue reaching zero. The failed write is continually requeued, leaving the cache's listeners and retry timer active without any mounted holder.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: teardown depends on a successful drain
- confidence: sure

## Shared stores can return stale reads inside a local change subscriber
- where: packages/prefs/src/store.ts:196 (createPrefsStore)
- scenario: Mount two different schemas over one usePrefsStore prefix, with both describing density. Mount A first, read density from B to cache its snapshot, and read B again inside A's change subscriber after writing density through A. A's cache callback immediately calls its subscribers while B's cache callback has yet to invalidate B's snapshot. The read sees the old density even though the shared record has changed.
- evidence: read
- severity: medium
- fix: packages/prefs/src/usePrefsStore.ts
- size: design
- cause: snapshot invalidation and user notification occur in the same per-store callback
- confidence: sure

## The first scoped edit loses default alternatives after a schema stops allowing empty pins
- where: packages/prefs/src/storeWrites.ts:115 (prefWrites.set)
- scenario: A clearable number was explicitly cleared and persisted as an empty pin. A later schema makes it nonclearable and gives it a light/dark defaultScope with distinct values, such as 4 and 8. The store initially shows those defaults because the empty pin is invalid for the new leaf. Editing just the light value starts from recordValue(emptyPin), which is undefined, so the dark value falls back to the plain default instead of retaining its scoped default of 8.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: scoped write base accepts an empty pin that snapshot reads ignore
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
