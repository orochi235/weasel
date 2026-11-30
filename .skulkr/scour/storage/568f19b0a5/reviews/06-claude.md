# storage — blind review findings

## pickFile reports a cancel when a chosen file's `change` arrives more than 500 ms after the window regains focus
- where: packages/storage/src/fileIO.ts:46 (pickFile, onFocus)
- scenario: the user picks a file in a browser that does fire `cancel` (Chrome 113+, Firefox, Safari 16.4+), but the file is slow to hand over (a cloud-backed file on macOS that has to download, a large file on a network drive), so `change` arrives more than `PICK_SETTLE_MS` after `focus`. The focus timer settles with `input.files?.[0] ?? null`, which is still null, the promise resolves null as if canceled, and the later `change` is ignored because `done` is set. The pick should resolve with the file. The focus fallback is meant only for browsers with no `cancel` event, but it runs everywhere and overrides a real `change`.
- evidence: read
- severity: medium
- fix: packages/storage/src/fileIO.ts
- size: function
- cause: focus heuristic armed even where `cancel` exists
- confidence: likely

## The memory adapter picks a write's subscribers when the write happens, so a subscriber added before delivery never hears it, and a record cache's first read misses a peer's write
- where: packages/storage/src/memory.ts:17 (createMemoryAdapter, notify)
- scenario: `openRecords({ storage: a, prefix: 'p:' })` is called without awaiting, and then `b.set('p:x', 1)` runs on a peer adapter over the same backing. `attempt` (firstRead.ts:72) subscribes its early listener and `list` takes its snapshot (no `x`). `b.set` then queues delivery to the early listener only. attempt's continuation runs first: `listen()` adds the cache's real subscription, `stopEarly()` removes the early one, and `take` applies the snapshot. Delivery then finds the early sub gone and drops the change, and the real subscription was never in the list. The cache holds no `x` though storage does, and nothing corrects it until `x` changes again. IndexedDB and Web Storage choose listeners when the event is dispatched, so the handoff works for them. The memory adapter should do the same: choose its subscribers at delivery time.
- evidence: read (traced microtask order)
- severity: low
- fix: packages/storage/src/memory.ts
- size: function
- cause: subscriber set snapshotted at write, not at delivery
- confidence: sure

## defaultStorage never resolves, and never falls back, when the IndexedDB open behind its probe is blocked
- where: packages/storage/src/defaultStorage.ts:12 (fallbackStorage)
- scenario: database `weasel` exists without the store `records` (for example, it was made by `createIndexedDbAdapter({ store: 'other' })` or by another library), and another tab holds a connection that does not close on `versionchange`. `openWithStore`'s upgrade request stays blocked (indexedDb.ts:50 only warns), so `preferred.list(' ')` stays pending forever. `fallbackStorage` catches rejections but has no timeout, so `defaultStorage()` hangs for the whole page and every cache opened on it hangs too, instead of falling back to localStorage as its doc promises for storage that "will not open". The same hang hits an engine whose `indexedDB.open` never fires success or error.
- evidence: read
- severity: low
- fix: packages/storage/src/defaultStorage.ts, packages/storage/src/indexedDb.ts
- size: function
- cause: probe has no deadline for a pending open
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

<!-- done: 3 findings, files read: 18 -->
