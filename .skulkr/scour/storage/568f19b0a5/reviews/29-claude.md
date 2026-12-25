## A closing cache holds its last writes behind a batch on its way, and leaving the page no longer sends them
- where: packages/storage/src/writeQueue.ts:161 (close)
- scenario: record `a` is on its way to storage (a slow or server-backed adapter), the user edits `b`, and the owner calls `cache.close()` (an unmount, or a session switch), then the page is hidden or unloaded before `a` lands. `close` has taken `b` out of the queue into a batch that waits in `batches.whenIdle`; `leave()` then finds the queue empty and `closed()` true and sends nothing, so `b` is lost with the page. Without the `close`, `leave()` would have sent `b` at once beside the batch on its way, which is what `leave` and `StorageAdapter.set`'s ordering contract exist for. `leave` should send the waiting closing batch in the same tick.
- evidence: read
- severity: medium
- size: function
- cause: closing batch waits for idle, and `leave` cannot see it
- confidence: sure

## The first pick in a page loses a file whose `change` comes more than 500 ms after focus returns
- where: packages/storage/src/fileIO.ts:99 (pickFile, onFocus)
- scenario: a browser that does fire `cancel`, but has not yet done so in this page (every first pick), regains window focus while the chosen file is still being prepared (an iCloud or network file being fetched, a phone photo being converted), or the window is refocused with the picker still open. After `PICK_SETTLE_MS` the pick resolves `null` and removes its input, and the file the user chose is dropped with no error. The next pick, once one `cancel` has been seen, waits correctly, so the same choice gives two answers depending on history.
- evidence: read
- severity: medium
- size: function
- cause: focus is read as a cancel until a `cancel` event happens to be seen
- confidence: likely

## `cloneEqual` says an Error with a custom name differs from its own structured clone
- where: packages/storage/src/cloneEqual.ts:66 (walk, `[object Error]`)
- scenario: `const e = new Error('x'); e.name = 'ValidationError'; await cloneEqual(e, structuredClone(e))` answers false. A structured clone keeps `name` only when it is one of the standard error names and writes `'Error'` otherwise, so the comparison `x.name === y.name` can never hold. The function promises "whether `b` is what a structured clone of `a` could read back as". A record cache over IndexedDB holding such an error reports its own write as a remote change on each read-back, and replaces the held value.
- evidence: read
- severity: low
- size: line
- cause: compares the raw name rather than the name a clone keeps
- confidence: sure

## `cloneEqual` says an object with its own `Symbol.toStringTag` differs from its structured clone
- where: packages/storage/src/cloneEqual.ts:44 (walk, the tag comparison)
- scenario: `class Point { x = 1; get [Symbol.toStringTag]() { return 'Point'; } }`, then `cloneEqual(new Point(), structuredClone(new Point()))`: the tags are `[object Point]` and `[object Object]`, so it answers false; two such instances with equal fields also answer false, falling through to `a === b`. The switch's own comment says a clone reads any object's enumerable keys back onto a plain one whatever its prototype was, and an untagged class instance does compare equal. A cache holding one reports a false remote change on read-back.
- evidence: read
- severity: low
- size: function
- cause: a user-definable tag is trusted as the object's internal type
- confidence: sure

## A cache opened where `localStorage` does not exist retries its first read forever and keeps the process alive
- where: packages/storage/src/firstRead.ts:60 (failed)
- scenario: `openRecordsSync({ storage: localStorageAdapter, prefix })` (or `openPrefsSync`, which passes no `retryMs`) during a server render. `area()` throws a ReferenceError, the failure is treated as transient, and `after` schedules a read every 1 s doubling to 30 s with no end. Each render leaves a timer chain holding its cache, and a one-shot render script never exits. The other browser-only parts (`onLeave`, `subscribe`) do nothing without a `window`; a substrate that is absent should not be retried.
- evidence: read
- severity: low
- fix: packages/storage/src/firstRead.ts, packages/storage/src/webStorage.ts
- size: function
- cause: an absent substrate is treated as a transient read failure
- confidence: likely

## `flush()` and `close()` resolve true after `stopWriting` threw queued writes away
- where: packages/storage/src/records.ts:235 (stopWriting)
- scenario: `cache.set('a', 1); cache.stopWriting(); await cache.close()` resolves true, though `a` was discarded and never reached storage. The same `set` made just after `stopWriting` marks the cache `lost` and resolves false, and a `close` begun just before `stopWriting` resolves false too. `stopWriting` calls `queue.discard()` without recording that anything was dropped, nor does the queue record an in-flight write that fails once stopped, so a caller using the answer to decide whether its data is safe is told it is.
- evidence: read
- severity: low
- fix: packages/storage/src/records.ts, packages/storage/src/localWrites.ts, packages/storage/src/writeQueue.ts
- size: function
- cause: discarded writes are not counted as lost
- confidence: likely

## With `retryMaxMs: Infinity` a cache remembers every name it ever wrote
- where: packages/storage/src/remote.ts:56 (createRemote, `written`)
- scenario: a caller sets `retryMaxMs: Infinity`, a natural value for "no cap on the backoff". `createRecent(Infinity)` adds each written name with `after(Infinity, …)`, which never fires, so the map gains an entry per record name ever written, deleted ones included, until the cache closes; and every later remote change to one costs a storage read. `Recent` documents its set as bounded. The backoff cap and how long a write is remembered are two settings sharing one option.
- evidence: read
- severity: low
- fix: packages/storage/src/remote.ts, packages/storage/src/recent.ts, packages/storage/src/records.ts
- size: design
- cause: retry cap reused as a memory window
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

<!-- done: 7 findings, files read: 22 -->
