# storage — blind review findings

## pickFile resolves null for a file the user did pick when `change` arrives more than 500 ms after focus returns
- where: packages/storage/src/fileIO.ts:46 (pickFile, onFocus)
- scenario: the focus fallback is armed in every browser, including ones that fire `cancel`. On iOS/macOS Safari, picking a large photo from the Photos library (HEIC transcode, iCloud download) returns focus to the window first and delivers `change` once the file is ready, often well past 500 ms. The timer settles with `input.files?.[0] ?? null`, which is still empty, so the pick resolves `null` and the input is removed; the later `change` is lost. Should: rely on `cancel` where the browser fires it, or keep waiting for `change` rather than treating an empty `files` at 500 ms as a cancel.
- evidence: read
- severity: medium
- fix: packages/storage/src/fileIO.ts
- size: function
- cause: fixed settle window treated as a cancel
- confidence: likely

## cloneEqual reads a sparse array as equal to one holding a value at the hole
- where: packages/storage/src/cloneEqual.ts:37 (listEqual)
- scenario: `cloneEqual([, 1], [5, 1])` is true: `Array.prototype.every` skips holes, so index 0 is never compared. Structured clone keeps holes, so a contested record whose stored value differs only there is judged unchanged in `remote.reconcile` and the cache keeps the stale value. Should compare by index (or `Object.keys`) so a hole matches only a hole.
- evidence: read
- severity: low
- size: line
- cause: `every` skips holes
- confidence: sure

## A contested Blob, File, Error or boxed primitive record is always re-applied as a remote change
- where: packages/storage/src/cloneEqual.ts:31 (cloneEqual), used at packages/storage/src/remote.ts:72 (reconcile)
- scenario: IndexedDB stores `Blob`s (the adapter's doc names them). After a contested write lands, `reconcile` reads the record back; `cloneEqual(heldBlob, readBlob)` is false for two distinct Blobs of identical content (and for `Error`, `new Number(1)` etc.), so the cache replaces its value and emits a `remote` change though nothing changed. Should treat these clone-supported types as equal by content (or at least not emit when storage holds what this cache last wrote).
- evidence: read
- severity: low
- size: function
- cause: equality covers only some structured-clone types
- confidence: likely

## A memory-adapter change notified during a first read's handoff is lost
- where: packages/storage/src/firstRead.ts:84 (attempt), with packages/storage/src/memory.ts:20 (notify)
- scenario: memory's `notify` snapshots the subscribers when the write happens and queues one microtask per subscriber that delivers only if that subscriber is still registered. A peer write landing after `list` took its snapshot but before `attempt` resumes queues delivery to the early subscription only; `attempt` then adds the `listen` subscription (not in the snapshot) and removes the early one (so its microtask drops the change). `take` gets a `listed` that lacks the write and no early entry for it, so the cache misses that peer change for good. The handoff assumes a change not yet delivered reaches whichever listener is registered at delivery, which BroadcastChannel and `storage` events satisfy but memory does not.
- evidence: read
- severity: low
- fix: packages/storage/src/memory.ts, packages/storage/src/firstRead.ts
- size: function
- cause: early/late listener handoff vs per-subscriber delivery snapshot
- confidence: likely

## A `clear()` in another tab does not report keys this tab wrote to localStorage outside the adapter
- where: packages/storage/src/webStorage.ts:78 (subscribe handler, `e.key === null` branch)
- scenario: a subscription learns which keys exist only at subscribe time and from `note` (adapter / `writeLocal` without `area`) and `storage` events. `writeLocal(key, v, localStorage)` (the documented `area` form, pointed at localStorage itself) or a direct `localStorage.setItem` adds a key under the prefix without `note`; another tab's `localStorage.clear()` then reports no delete for it, and a record cache keeps the cleared value. Should derive what went from the cache's own known keys, or note writes made through `writeLocal`'s `area` when it is localStorage.
- evidence: read
- severity: low
- size: function
- cause: known-key set misses writes outside writeNow
- confidence: likely

## Deleting the last record from the URL fragment leaves `#e30=` in the link
- where: packages/storage/src/urlHashAdapter.ts:31 (writeHashMap)
- scenario: a page holding one fragment record deletes it; `writeHashMap` encodes `{}` and writes `#e30=`, so the shared or bookmarked link still carries an (empty) state fragment instead of no fragment. Should drop the fragment (replaceState to the URL without hash) when the map is empty.
- evidence: read
- severity: low
- size: line
- cause: empty map encoded instead of cleared
- confidence: sure

## A stopped cache keeps its leave listeners until closed
- where: packages/storage/src/records.ts:231 (stopWriting)
- scenario: `stopWriting` discards the queue and unsubscribes, but leaves the `onLeave` `pagehide`/`visibilitychange` listeners registered; a stopped cache an opener drops without `close()` (it is read-only for good, so nothing prompts a close) stays reachable from `window`/`document` for the page's life, one pair per cache. Should call `stopFlushingOnLeave()` in `stopWriting` as `close` does.
- evidence: read
- severity: low
- size: line
- cause: teardown split between close and stopWriting
- confidence: likely

## defaultStorage never resolves, and never falls back, while an IndexedDB upgrade is blocked
- where: packages/storage/src/defaultStorage.ts:13 (fallbackStorage), packages/storage/src/indexedDb.ts:48 (request onblocked)
- scenario: the `weasel` database exists without the `records` store (another adapter created it with a different store) and another tab holds a connection that does not close on `versionchange` (code outside this adapter). The upgrade open blocks; `onblocked` only warns, so `preferred.list(' ')` stays pending and `defaultStorage()` never settles — the page never opens its records, though localStorage would have served. Should bound the probe (or treat blocked as a failed open for the fallback).
- evidence: read
- severity: low
- fix: packages/storage/src/defaultStorage.ts
- size: function
- cause: probe has no bound on a blocked open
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

<!-- done: 8 findings, files read: 18 -->
