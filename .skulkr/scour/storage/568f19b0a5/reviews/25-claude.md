## A page leaving while a cache closes never sends the closing batch
- where: packages/storage/src/writeQueue.ts:189 (close), packages/storage/src/writeQueue.ts:182 (leave)
- scenario: a batch is on its way to a slow store; `cache.set('a', 2)`, then `cache.close()` (a component unmounts), then the page hides or unloads. `close` has taken `a` out of the queue and holds it in `batches.whenIdle` until the earlier batch ends. The leave listener is still attached, but `leave()` calls `sendNow()`, which sees an empty queue and `closed()` and does nothing, so `a` is lost if the page dies before the earlier batch answers. Without the `close()`, the same leave sends `a` at once beside the batch on its way, which is what `leave` promises.
- evidence: read
- severity: medium
- size: function
- cause: closing batch waits for idle and leave cannot reach it
- confidence: sure

## Five or more IndexedDB stores opened at once in one new database: the last ones reject
- where: packages/storage/src/indexedDbConnection.ts:35 (openWithStore)
- scenario: five `createIndexedDbAdapter({ database: 'app', store: 's1'…'s5' })` are first used in the same tick on a new database. The first creates version 1. The other four all open, find no store, and ask for version 2; one creates its store there and the rest open version 2 successfully without theirs. They all ask for 3, then 4, one winning each round. The fifth has used its 3 tries and throws "would not take a store", though one more upgrade would have created it. Its `get`/`set`/`list` reject (a record cache opens empty and unwritable until its retry). Every loser made progress, so the count should not be a fixed 3.
- evidence: read
- severity: medium
- size: function
- cause: fixed retry count under contention that grows with the number of stores
- confidence: sure

## The first pick of a page resolves null when `change` comes over 500 ms after focus, losing the chosen file
- where: packages/storage/src/fileIO.ts:100 (pickFile, onFocus)
- scenario: in a browser that does fire `cancel`, no pick has been canceled yet in this page, so `firesCancel` is false. The user chooses a file the browser takes over 500 ms to hand over (a phone converting a photo or video, a cloud-drive file being fetched). Focus returns, the timer settles the pick with null and removes the input, and the later `change` is ignored: the user chose a file and the caller is told it was canceled. The same happens if the window regains focus while the picker is still open. The slow case is handled only after some earlier pick was canceled.
- evidence: read
- severity: low
- size: function
- cause: support for `cancel` is learned only from a cancellation
- confidence: likely

## A subscriber hears a stale value last when an earlier subscriber writes the record during the notice
- where: packages/storage/src/localWrites.ts:51 (set), packages/storage/src/remote.ts:112 (apply)
- scenario: two listeners on one cache, the first normalizing: on `a = 1` it calls `cache.set('a', 2)`. The nested emit tells the second listener `a = 2`, then the outer emit goes on and tells it `a = 1`. The cache and storage hold 2, but a listener that mirrors `change.value` ends on 1. It happens for local sets and for remote changes; `stillHeld` filters a batch only once, before the emit, so it covers a write by an overruled listener and not one by a change listener.
- evidence: read
- severity: low
- fix: packages/storage/src/records.ts, packages/storage/src/localWrites.ts, packages/storage/src/remote.ts
- size: function
- cause: re-entrant emit delivers out of order
- confidence: sure

## `cloneEqual` says an error with a custom name differs from its own structured clone
- where: packages/storage/src/cloneEqual.ts:71 (walk)
- scenario: `const e = new Error('x'); e.name = 'ParseError'; await cloneEqual(e, structuredClone(e))` answers false. A structured clone keeps only the built-in error names and reads any other back as `Error`, so `b` is exactly what a clone of `a` reads back as, which is what the function says it tests. A record cache over IndexedDB or memory holding such an error reports its own value as a `remote` change whenever the record is read back.
- evidence: read
- severity: low
- size: line
- cause: error name compared raw rather than as a clone writes it
- confidence: sure

## `cloneEqual` says a class instance with a `Symbol.toStringTag` differs from its own structured clone
- where: packages/storage/src/cloneEqual.ts:48 (walk)
- scenario: `class Doc { n = 1; get [Symbol.toStringTag]() { return 'Doc'; } }`: `cloneEqual(d, structuredClone(d))` compares `[object Doc]` with `[object Object]` and answers false. The clone is the plain `{ n: 1 }`, which the function accepts for a class without the tag ("an object by its own enumerable keys"). A record cache over a structured-clone store reports a false `remote` change when it reads such a record back.
- evidence: read
- severity: low
- size: function
- cause: a user-set tag taken for a platform type
- confidence: sure

## Comparing a held `ArrayBuffer` that has since been transferred throws
- where: packages/storage/src/cloneEqual.ts:68 (walk)
- scenario: a cache holds an `ArrayBuffer` by reference; once saved, the app transfers it to a worker, detaching it. Another tab then writes the record: `take` calls `sameNow`, and `new Uint8Array(detached)` throws a TypeError. `apply` stops partway, so that change, any later one in the batch, and the notice of those already applied are all lost. On the read-back path it is an unhandled rejection. A `DataView` on a detached buffer throws the same way at `byteOffset`. The answer should be false.
- evidence: read
- severity: low
- size: line
- cause: detached buffer not handled
- confidence: sure

## The first retry wait ignores `retryMaxMs`
- where: packages/storage/src/writeQueue.ts:339 (createBackoff), packages/storage/src/firstRead.ts:51 (createFirstRead), packages/storage/src/remote.ts:187 (createRetries)
- scenario: `openRecords({ storage, prefix, retryMs: 60_000 })`, with `retryMaxMs` left at 30 000, or `retryMaxMs: 500` with the default `retryMs` of 1000. The first retry waits the whole `retryMs`, longer than "the longest wait between those tries", and later ones wait less, so the backoff shrinks. Only the doubled wait is clamped, never the first.
- evidence: read
- severity: low
- fix: packages/storage/src/records.ts
- size: line
- cause: initial wait not clamped to the maximum
- confidence: sure

## `downloadBlob` leaves a leading dot or space, which browsers change
- where: packages/storage/src/fileIO.ts:7 (savableName)
- scenario: `downloadBlob(blob, '.gitignore')` or `' notes.txt'`. The name is passed as it is, but browsers alter a leading dot or space in a download's name (Chromium replaces or drops it), each in its own way, so the file is not saved under one name everywhere. The doc comment promises "every browser saves the same name" and names only the trailing case.
- evidence: read
- severity: low
- size: line
- cause: only trailing dots and spaces are normalized
- confidence: likely

## Files read
packages/storage/src/adapterContract.ts
packages/storage/src/cloneEqual.ts
packages/storage/src/defaultStorage.ts
packages/storage/src/fileIO.ts
packages/storage/src/firstRead.ts
packages/storage/src/index.ts
packages/storage/src/indexedDb.ts
packages/storage/src/indexedDbConnection.ts
packages/storage/src/json.ts
packages/storage/src/localWrites.ts
packages/storage/src/memory.ts
packages/storage/src/onLeave.ts
packages/storage/src/pbt.fixture.ts
packages/storage/src/recent.ts
packages/storage/src/records.ts
packages/storage/src/remote.ts
packages/storage/src/types.ts
packages/storage/src/urlHash.ts
packages/storage/src/urlHashAdapter.ts
packages/storage/src/urlHashRecords.ts
packages/storage/src/webStorage.ts
packages/storage/src/writeQueue.ts

<!-- done: 9 findings, files read: 22 -->
