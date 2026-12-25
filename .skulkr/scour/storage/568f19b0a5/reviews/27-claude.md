## A listener that writes to the cache makes later listeners hear the newer change first and the stale one last
- where: packages/storage/src/records.ts:182 (buildCache, `changed.emit` used by local writes and `remote.apply`)
- scenario: listeners A and B subscribe to one cache. `cache.set('x', 1)` emits; A normalizes with `cache.set('x', 2)`, which emits at once inside the first pass. B hears `{x: 2}` and then `{x: 1}`, so a B that applies `change.value` ends on 1 while the cache and storage hold 2. The same happens for a remote batch: A answers a remote `x` with its own write, and B then hears the superseded remote value last. `remote.ts` already guards the overruled-listener form of this (`stillHeld`), but not a change listener. Changes should reach every listener in the order they were made, for example by queueing a nested emit until the pass ends.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts, packages/storage/src/localWrites.ts, packages/storage/src/remote.ts
- size: function
- cause: re-entrant emit
- confidence: sure

## Closing a cache behind a batch on its way takes its last writes out of reach of the page-leave flush
- where: packages/storage/src/writeQueue.ts:203 (createWriteQueue, `close`; also `leave` at :198)
- scenario: a batch is on its way to a slow store, `set('x', 2)` is queued, and `close()` is called (an unmount as the user navigates). `close` takes the queued writes and holds them in a `whenIdle` closure until the first batch ends. If `pagehide` fires before then, the leave listener is still attached, but `leave` finds `queued` empty and `closed()` true, so it sends nothing and `x` is lost with the page. Without the `close()` call, the same leave would have sent `x` beside the batch, which is what `leave` exists for. A leave during a close should send the held closing batch at once.
- evidence: read
- severity: medium
- fix: packages/storage/src/writeQueue.ts
- size: function
- cause: closing batch waits for idle outside the queue `leave` reads
- confidence: sure

## Opening five or more stores of one IndexedDB database at once rejects with "would not take a store"
- where: packages/storage/src/indexedDbConnection.ts:36 (openWithStore)
- scenario: five adapters over one new database, each with its own `store`, are first used in the same tick. The first open creates version 1 with its own store and the other four find theirs missing. Each round of `db + 1` lets exactly one connection run the upgrade; the others open at that version with no upgrade (or get a `VersionError`), and use up a try. After three tries one adapter still has no store, so its `get`/`set`/`list` rejects, though nothing is wrong and one more try would succeed. With a database that already exists without any of the stores, four at once are enough. `fallbackStorage` over such an adapter silently moves to localStorage for the page. Losing a race makes progress for somebody, so it should not count toward a fixed limit.
- evidence: read
- severity: medium
- fix: packages/storage/src/indexedDbConnection.ts
- size: function
- cause: fixed retry count under contention
- confidence: sure

## IndexedDB writes sent as the page leaves are not committed explicitly, so they can be aborted with the page
- where: packages/storage/src/indexedDbConnection.ts:101 (createTransactions, the returned runner)
- scenario: the user edits and closes the tab inside the 300 ms debounce. `onLeave` sends the write, which begins a readwrite transaction and issues `put`, and then relies on auto-commit. Auto-commit needs the request's success event to be delivered back to a page that is being torn down, and a browser may abort a transaction still waiting for that, losing the edit. `IDBTransaction.commit()`, called right after `body` issues its requests, removes that round trip; every body here issues all its requests synchronously, so it is safe.
- evidence: read
- severity: medium
- fix: packages/storage/src/indexedDbConnection.ts
- size: line
- cause: no explicit `tx.commit()` on writes
- confidence: likely

## `retryMs` above `retryMaxMs` waits longer than "the longest wait between those tries"
- where: packages/storage/src/writeQueue.ts:335 (createBackoff; the same in firstRead.ts:44 and remote.ts:172)
- scenario: `openRecords({ storage, prefix, retryMs: 60_000 })` with the default `retryMaxMs` of 30 000. The first retry of a rejected write, a failed first read, or a failed read-back waits 60 s, past the documented maximum, and later ones wait 30 s, so the backoff shrinks after a failure. Only the doubled wait is clamped, never the first one.
- evidence: read
- severity: low
- fix: packages/storage/src/writeQueue.ts, packages/storage/src/firstRead.ts, packages/storage/src/remote.ts, packages/storage/src/records.ts
- size: line
- cause: first wait not clamped to the maximum
- confidence: sure

## `flush()` and `close()` answer true after `stopWriting` dropped queued writes
- where: packages/storage/src/writeQueue.ts:213 (`discard`); packages/storage/src/localWrites.ts:55 (`flush`)
- scenario: `cache.set('x', 1); cache.stopWriting(); await cache.flush()` resolves true, though `x` never reached storage and the cache still holds it in memory. The same calls with `set` after `stopWriting` resolve false, since `lost` is set, and a `close()` already under way when `stopWriting` drops its batch also resolves false. `flush` is documented to answer false when writing is off and writes were queued. `discard` clears the queue without marking the loss.
- evidence: read
- severity: low
- fix: packages/storage/src/writeQueue.ts, packages/storage/src/localWrites.ts, packages/storage/src/records.ts
- size: function
- cause: discarded writes not recorded as lost
- confidence: sure

## `cloneEqual` says an error with a custom name differs from its own structured clone
- where: packages/storage/src/cloneEqual.ts:72 (walk, `[object Error]`)
- scenario: a record holds an error whose `name` is not one of the built-in ones (`class ParseError extends Error { name = 'ParseError' }`). A structured clone reads any such name back as `'Error'`, so `cloneEqual(e, structuredClone(e))` compares `'ParseError'` with `'Error'` and answers false, against the documented contract ("whether `b` is what a structured clone of `a` could read back as"). `RecordCache.sameStored` then reports a stored value as unsaved, and a read-back of the cache's own write is reported to listeners as a remote change.
- evidence: read
- severity: low
- fix: packages/storage/src/cloneEqual.ts
- size: line
- cause: clone's error-name normalization not applied
- confidence: sure

## `cloneEqual` says an object with its own `Symbol.toStringTag` differs from its structured clone
- where: packages/storage/src/cloneEqual.ts:50 (walk, the tag comparison)
- scenario: a stored value is an instance of a class with `get [Symbol.toStringTag]() { return 'Point'; }`. A structured clone drops the prototype and symbol keys and gives a plain object with the same own keys, tagged `[object Object]`. `walk` rejects the pair on the tag mismatch, though the `[object Object]` case below says any object matches a plain one "whatever its prototype was". Two separate instances with equal keys also fail, falling through to `a === b`. The effect on `sameStored` and on read-backs is the same as for custom errors.
- evidence: read
- severity: low
- fix: packages/storage/src/cloneEqual.ts
- size: function
- cause: user-controlled tag read as the platform type
- confidence: sure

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

<!-- done: 8 findings, files read: 22 -->
