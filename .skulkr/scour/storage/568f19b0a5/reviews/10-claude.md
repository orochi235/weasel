## An in-page anchor in the fragment reads as every URL-hash record deleted
- where: packages/storage/src/urlHashAdapter.ts:69 (urlHashAdapter.subscribe handler)
- scenario: a page persisting through `urlHashAdapter` (records under `lab:`) has an ordinary in-page link `<a href="#usage">`. Clicking it fires `hashchange`; `readHashMap()` decodes `usage` as no map and returns an empty map, so the handler reports `[key, undefined]` for every key in `sub.last`. A record cache takes these as remote deletes and drops all of its records; the next local write rebuilds the fragment from only what is left. `delete` already treats a fragment it cannot read as someone else's ("an anchor say, stays as it is"), so it should not be the store's contents; the handler should treat an unreadable fragment as "not ours" (no change), not as an empty map.
- evidence: read
- severity: medium
- fix: packages/storage/src/urlHashAdapter.ts
- size: function
- cause: unreadable fragment and empty store answered the same
- confidence: likely

## cloneEqual calls an array with a hole equal to one holding a value there
- where: packages/storage/src/cloneEqual.ts:36 (listEqual)
- scenario: `cloneEqual([1, , 3], [1, 2, 3])` is true: `Array.prototype.every` skips the hole in `a`, so index 1 is never compared (the reverse order answers false, so the check is also asymmetric). IndexedDB keeps holes, so in `remote.reconcile` a held `[1, , 3]` against storage's `[1, 2, 3]` is taken as already equal and the cache keeps the stale value. It should compare by index with a plain loop and treat `i in a` versus `i in b` as part of equality.
- evidence: read
- severity: low
- fix: packages/storage/src/cloneEqual.ts
- size: line
- cause: `every` skips holes
- confidence: sure

## A record holding a Blob or File is never cloneEqual to its read-back, so reconcile reports a spurious remote change
- where: packages/storage/src/cloneEqual.ts:31 (cloneEqual)
- scenario: two tabs on `indexedDbAdapter`, a record holding a `Blob` (which the adapter advertises). Tab B's write is heard while tab A's own write is on its way, so the name is contested; once A's write lands `reconcile` reads the record back, and `cloneEqual(heldBlob, readBlob)` is false (a clone is a new object, and Blob/File fall through to "equals only itself"). A then emits a remote change and swaps its value for an equal one, so listeners re-render or re-save for nothing. Same for boxed primitives and Error objects.
- evidence: read
- severity: low
- fix: packages/storage/src/cloneEqual.ts, packages/storage/src/remote.ts
- size: function
- cause: clone-equality lacks the Blob/File case
- confidence: likely

## pickFile resolves null for a chosen file whose change event comes more than 500 ms after focus returns
- where: packages/storage/src/fileIO.ts:46 (pickFile onFocus)
- scenario: the user picks a large file, or one on a slow or network volume. Some browsers return focus to the window first and fire `change` only after the file has been read in. When that takes longer than `PICK_SETTLE_MS` (500 ms), the focus timer settles with `input.files?.[0] ?? null` (still empty), removes the input and resolves null. The later `change` is lost, so the pick reads as canceled. The fallback runs even in browsers that fire `cancel`, where it is not needed at all.
- evidence: read
- severity: low
- fix: packages/storage/src/fileIO.ts
- size: function
- cause: fixed settle window races late change
- confidence: likely

## Files read
packages/storage/src/adapterContract.ts
packages/storage/src/cloneEqual.ts
packages/storage/src/defaultStorage.ts
packages/storage/src/fileIO.ts
packages/storage/src/firstRead.ts
packages/storage/src/index.ts
packages/storage/src/indexedDb.ts
packages/storage/src/json.ts
packages/storage/src/memory.ts
packages/storage/src/onLeave.ts
packages/storage/src/pbt.fixture.ts
packages/storage/src/records.ts
packages/storage/src/remote.ts
packages/storage/src/types.ts
packages/storage/src/urlHash.ts
packages/storage/src/urlHashAdapter.ts
packages/storage/src/webStorage.ts
packages/storage/src/writeQueue.ts

<!-- done: 4 findings, files read: 18 -->
