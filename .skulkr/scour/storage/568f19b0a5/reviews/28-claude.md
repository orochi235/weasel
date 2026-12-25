## A page that leaves while a cache is closing loses the closing writes, which `leave` cannot see
- where: packages/storage/src/writeQueue.ts:156 (createWriteQueue `leave` / `close`)
- scenario: a write to `a` is on its way (slow store), `b` is queued, and the owner unmounts and calls `cache.close()`. `close` takes `b` out of `queued` into a local `batch` that waits in `batches.whenIdle` for the first batch to end. The page then hides or unloads: the leave listener is still attached (it is removed only when closing finishes) and calls `queue.leave()`, but `sendNow` finds `queued` empty and `closed()` true and sends nothing, so `b` is lost. Without the `close()`, the same leave sends `b` at once beside the batch on its way, as `leave`'s contract says. It should send the waiting closing batch then.
- evidence: read
- severity: medium
- size: function
- cause: closing batch held only in a closure that `leave` never sends
- confidence: sure

## `cloneEqual` says a custom-named Error differs from its own structured clone
- where: packages/storage/src/cloneEqual.ts:66 (walk)
- scenario: `const e = new Error('x'); e.name = 'FetchError'` (or a subclass setting `name`, or an `AggregateError`). A structured clone keeps only the standard names and reads any other back as `'Error'`, so `cloneEqual(e, structuredClone(e))` is false, though the doc promises whether `b` is what a clone of `a` could read back as. A record cache over IndexedDB or memory holding such a value takes the read-back of its own write as another writer's change: it replaces the held value and emits a spurious `remote` change.
- evidence: read
- severity: low
- size: line
- cause: raw `name` compared, not the name a clone keeps
- confidence: sure

## `cloneEqual` says an object with its own or inherited `Symbol.toStringTag` differs from its clone
- where: packages/storage/src/cloneEqual.ts:44 (walk)
- scenario: a class instance with `get [Symbol.toStringTag]() { return 'Point'; }`, holding `{x, y}`. A structured clone reads back as a plain object with the same keys, tagged `[object Object]`, so the tag check returns false before `keysEqual` runs. The code's own comment says a clone reads any object's keys back onto a plain one "whatever its prototype was", and an instance without the tag does compare equal. Same consequence in a cache: a spurious `remote` change on read-back.
- evidence: read
- severity: low
- size: function
- cause: `Object.prototype.toString` trusted as the type, though user code can set it
- confidence: sure

## The first retry ignores `retryMaxMs`, so a `retryMs` above the cap waits longer than "the longest wait"
- where: packages/storage/src/writeQueue.ts:341 (createBackoff)
- scenario: `openRecords({ retryMs: 60_000 })` with the default `retryMaxMs` of 30 000, or `{ retryMs: 5000, retryMaxMs: 1000 }`. The first wait is the uncapped `retryMs` (60 s), and the waits after it are the cap (30 s), so the backoff shrinks after a failure, and the first wait exceeds what `retryMaxMs` documents as "the longest wait between those tries". The first read (firstRead.ts:47) and the read-back retries (remote.ts:183) do the same.
- evidence: read
- severity: low
- fix: packages/storage/src/writeQueue.ts, packages/storage/src/firstRead.ts, packages/storage/src/remote.ts
- size: line
- cause: only the doubled wait is clamped, not the first one
- confidence: sure

## With `retryMaxMs: Infinity`, a cache remembers every name it ever wrote and never again takes a heard change directly
- where: packages/storage/src/remote.ts:56 (createRemote)
- scenario: `retryMaxMs: Infinity` is the natural way to ask for an uncapped backoff. It is also the lifetime of `written`, and `after(Infinity)` never fires, so no name is ever forgotten: the map grows with every distinct record written, deleted ones included, until the cache closes, and every later change heard for any of them costs a storage read. With `retryMs: false` such a change is dropped outright if that read fails, however long ago our write was.
- evidence: read
- severity: low
- size: line
- cause: retry cap reused as the lifetime of the recently-written set, with no finite bound
- confidence: sure

## A listener that writes the same record during a change leaves later listeners holding the older value
- where: packages/storage/src/localWrites.ts:51 (createLocalWrites `set`)
- scenario: listener A normalizes a record: on `{name:'w', value: 500}` it calls `cache.set('w', 300)`. The nested `emit` runs inside the outer one, so listener B, subscribed after A, hears 300 first and 500 second. B, mirroring `change.value`, ends on 500 while the cache and storage hold 300. `remote.apply` drops changes the cache no longer holds, but only before its emit starts, so a remote change A corrects reaches B in the same wrong order.
- evidence: read
- severity: low
- fix: packages/storage/src/localWrites.ts, packages/storage/src/remote.ts, packages/storage/src/records.ts
- size: function
- cause: re-entrant emit delivers value-carrying changes out of order
- confidence: sure

## URL fragment writes the browser silently throttles are reported as landed
- where: packages/storage/src/urlHashRecords.ts:201 (writeFragment, called from `edit`)
- scenario: Chrome ignores `history.replaceState` past its navigation rate limit (about 200 calls in 10 s) with a console warning and no throw. A record cache sends one `set` per dirty record and each is its own `replaceState`, so dragging something that changes a few dozen records, flushed about once a second, reaches it. `edit` never checks that the fragment took: it sets `records = next`, `set` resolves, and `flush()` answers true. The next `read()` parses the old fragment, so the write is gone from the link and from storage and is never retried. An adapter's `set` must reject when the value did not land.
- evidence: read
- severity: low
- size: function
- cause: no check that `location.href` changed after `replaceState`, and one call per record
- confidence: likely

## `downloadBlob` passes through names starting with a dot or space, which browsers change differently
- where: packages/storage/src/fileIO.ts:8 (savableName)
- scenario: `downloadBlob(blob, '.weaselrc.json')`. `savableName` cleans dots and spaces only at the end, but Chrome also replaces a leading dot or space (saving `_weaselrc.json`) where other browsers keep or strip it. The doc promises the name is changed "so every browser saves the same name". An empty `filename` also passes through, and each browser then makes up its own name.
- evidence: read
- severity: low
- size: line
- cause: sanitizer covers the trailing end only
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

<!-- done: 8 findings, files read: 22 -->
