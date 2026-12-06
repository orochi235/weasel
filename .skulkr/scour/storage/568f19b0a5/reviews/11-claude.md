## writeLocal with a custom area fails wherever reading `localStorage` throws, the case a custom area is for
- where: packages/storage/src/webStorage.ts:133 (writeLocal)
- scenario: site data blocked (Chrome "block third-party cookies" in an iframe, a sandboxed iframe without allow-same-origin) makes the `localStorage` getter throw `SecurityError`, and `typeof localStorage` evaluates that getter. A caller falling back to an in-memory or session area calls `writeLocal('k', 1, memoryArea)`: the identity check `typeof localStorage !== 'undefined' && area === localStorage` throws inside the `try`, so the write to `memoryArea` never happens and the call returns false. It should write to `memoryArea` and return true; `readLocal` with the same area works, so a read after the failed write reads nothing.
- evidence: read
- severity: medium
- fix: packages/storage/src/webStorage.ts
- size: line
- cause: identity probe of a throwing global inside the write's try
- confidence: likely

## A set made while `close()` is flushing is left unsent, yet `close` resolves true
- where: packages/storage/src/records.ts:211 (cache.close)
- scenario: `cache.close()` awaits `queue.flush()`, which sends the batch queued so far. A `cache.set('a', 2)` made during that await queues 'a' and arms a debounce timer, then `closed = true`. The timer's callback skips the flush because the cache is closed, so 'a' never reaches storage, and `close` resolves `sent` (true). The doc says `close` resolves "as `flush` does", where `flush` reports false while a write is still queued. Expected: either flush again until nothing is queued, or resolve false while `queue.size > 0`. A second `close()` returns `queue.size === 0`, which is false, so the two calls disagree.
- evidence: read
- severity: low
- size: function
- cause: closed flag set after the await, result ignores writes queued meanwhile
- confidence: likely

## A read-back retry timer outlives the cache's close
- where: packages/storage/src/remote.ts:118 (retry)
- scenario: a read-back of a contested record fails (storage throws on `get`). `retry` arms `after(wait, …)` and drops the cancel handle. `cache.close()` or `stopWriting()` cannot cancel it, so each such name holds a timer for up to `retryMaxMs` (30 s by default), keeping the cache's closure (its `values` map) alive. The callback only checks `live()`. Expected: close and stopWriting cancel it, as they cancel the write queue's and the first read's backoffs.
- evidence: read
- severity: low
- fix: packages/storage/src/remote.ts, packages/storage/src/records.ts
- size: function
- cause: cancel handle of `after` discarded
- confidence: sure

## cloneEqual reads an Error with a custom name as unequal to its own structured clone
- where: packages/storage/src/cloneEqual.ts:50 (walk, '[object Error]')
- scenario: a record holds `Object.assign(new Error('bad'), { name: 'ValidationError' })` or an instance of a `class ValidationError extends Error` with its `name` set. The structured clone that IndexedDB or memory keeps reads back with `name: 'Error'`, because serialization keeps a name only when it is one of the standard Error names. When the cache reads the record back after another writer's change, `same(held, read)` answers false and it takes the clone as a remote change, emitting a spurious `origin: 'remote'` change and replacing the held value. Expected: treat a non-standard name as `'Error'` when comparing, which is what the doc says cloneEqual tests: whether `b` is what a clone of `a` could read back as.
- evidence: read
- severity: low
- size: line
- cause: name compared verbatim, ignoring the clone's name normalization
- confidence: likely

## pickFile can report a chosen file as a cancel the first time, and on every pick in a browser where the user never cancels
- where: packages/storage/src/fileIO.ts:56 (pickFile, onFocus)
- scenario: `firesCancel` only becomes true after a pick sees `cancel`. Until then, in browsers that do fire `cancel` (Chrome, Firefox, Safari 16.4+), the window regaining focus starts a 500 ms timer that settles with `input.files?.[0] ?? null`. When `change` arrives more than 500 ms after focus returns (a large or cloud-backed file on Android or macOS that the OS must fetch first), the pick resolves null although a file was chosen. A user who has never canceled a pick in this page stays on the focus heuristic indefinitely. Expected: where `'oncancel' in input` (feature-detectable on the element), wait for `change`/`cancel` from the first pick instead of learning it from a cancel.
- evidence: read
- severity: low
- size: function
- cause: cancel support learned from an observed cancel instead of detected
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

<!-- done: 5 findings, files read: 18 -->
