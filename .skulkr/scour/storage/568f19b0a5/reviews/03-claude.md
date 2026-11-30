## pickFile's focus fallback races `change` even in browsers that fire `cancel`, losing a slow pick
- where: packages/storage/src/fileIO.ts:46 (pickFile, onFocus)
- scenario: Chrome on Android (which fires `cancel`), the user picks a file from a cloud provider; the window regains focus, the provider downloads the file, and `change` arrives more than 500 ms later → the focus timer has already settled with `input.files?.[0] ?? null` = null, so the pick resolves null and the chosen file is dropped. The focus fallback is meant only for browsers with no `cancel`, but it is armed unconditionally, so it overrides a browser that would report the real outcome.
- evidence: read
- severity: medium
- size: function
- cause: fallback armed regardless of `cancel` support
- confidence: likely

## pickFile never resolves, and leaves its input and focus listener behind, when the click opens no dialog
- where: packages/storage/src/fileIO.ts:52 (pickFile)
- scenario: a caller does `await load(); const f = await pickFile('.json')` — the click is outside user activation, the browser ignores `input.click()`, no dialog opens, the window never blurs/refocuses, no `change`/`cancel` → the promise hangs forever and the hidden input stays in `document.body` with the window `focus` listener attached (a later unrelated refocus then resolves it null at a random time).
- evidence: read
- severity: low
- size: function
- cause: no settle path when the dialog never opens
- confidence: likely

## defaultStorage hangs forever when the IndexedDB open is blocked
- where: packages/storage/src/defaultStorage.ts:13 (fallbackStorage)
- fix: packages/storage/src/defaultStorage.ts, packages/storage/src/indexedDb.ts
- scenario: the 'weasel' database exists without the 'records' store, and another tab holds a connection that does not close on `versionchange` (an older build, or other code using the same database) → `request` in indexedDb.ts only warns on `onblocked`, `preferred.list(' ')` never settles, so `fallbackStorage` neither returns IndexedDB nor falls back to localStorage, and every `defaultStorage()` caller (cached promise) waits forever instead of falling back.
- evidence: read
- severity: low
- size: function
- cause: probe has no timeout / blocked open not treated as failure
- confidence: likely

## cloneEqual calls sparse arrays equal to arrays that differ at a hole
- where: packages/storage/src/cloneEqual.ts:36 (listEqual)
- scenario: `cloneEqual([ , 1], [2, 1])` → `a.every` skips the hole at index 0, so it answers true; structured clone keeps holes, so storage holding `[2, 1]` against a cache holding `[ , 1]` is judged alike and `reconcile` in remote.ts skips taking the stored value.
- evidence: read
- severity: low
- size: line
- cause: `Array.prototype.every` skips holes
- confidence: sure

## The remote taker's per-name `taken` counter is never pruned
- where: packages/storage/src/remote.ts:50 (createRemote, apply)
- scenario: a long-lived cache hearing another writer create and delete many transient record names (e.g. per-session or per-item keys) → `taken` gains one entry per name ever heard and never drops it, even after the record is deleted and no read is contested; memory grows without bound for the cache's life.
- evidence: read
- severity: low
- size: function
- cause: counter map with no eviction
- confidence: sure

## A leave-flush behind a batch already in flight does not leave in this tick
- where: packages/storage/src/writeQueue.ts:82 (flush)
- scenario: an IndexedDB batch is on its way when the user edits again and closes the tab → `onLeave` calls `flush`, which chains `sending.then(send)`; the newer write is only taken once the in-flight batch's IDB transaction completes, a later task the unloading page never runs, so the newest edit is lost. The comment relies on "nothing on its way", which this path does not hold.
- evidence: read
- severity: low
- size: function
- cause: pagehide flush serialized behind in-flight batch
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

<!-- done: 6 findings, files read: 18 -->
