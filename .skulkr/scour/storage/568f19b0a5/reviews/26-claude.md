## A page that goes away while a cache is closing loses the writes `close` took, because `leave` cannot see them
- where: packages/storage/src/writeQueue.ts:161 (close, leave)
- scenario: batch `{a}` is on its way to a slow store; `set('b', 2)`; `cache.close()` (an unmount, or an app's own leave handler). `close` calls `take()`, which empties `queued`, and parks the batch in `batches.whenIdle` behind `{a}`. The page then fires `pagehide` or turns hidden before `{a}` ends. The leave listener is still attached (`detach` runs only after `queue.close()` ends), but `leave()` → `sendNow()` finds `queued.size === 0` and sends nothing, so `b` is never handed to storage. Without the `close`, the same `leave` sends `b` in that tick beside `{a}`, as the queue promises for a page going away. It should send the parked closing batch at once.
- evidence: read
- severity: medium
- size: function
- cause: closing batch held only in a whenIdle closure that leave does not reach
- confidence: sure

## `flush` and `close` resolve true after `stopWriting` has dropped queued writes
- where: packages/storage/src/writeQueue.ts:170 (discard)
- scenario: `cache.set('a', 1)`, then within the debounce another tab writes a newer version record and the opener calls `cache.stopWriting()` (prefs' version watch does this from a remote listener). `discard` clears `queued` and records nothing, so `await cache.close()` and `await cache.flush()` have nothing wanted and resolve true, though `a` never reached storage and never will. A write made one line later sets `lost` and makes both resolve false, a flush already waiting on `a` resolves false, and a close over an unread cache resolves false: the same loss is answered two ways. Discarding a non-empty queue should count as lost.
- evidence: read
- severity: medium
- fix: packages/storage/src/writeQueue.ts, packages/storage/src/records.ts, packages/storage/src/localWrites.ts
- size: function
- cause: discarded writes not counted as lost
- confidence: sure

## `decodeUrlHash` returns garbage text rather than null for an ordinary anchor that happens to be base64
- where: packages/storage/src/urlHash.ts:13 (decodeUrlHash)
- scenario: `decodeUrlHash('home')` (or any anchor of base64 letters whose length is not 1 mod 4: `about-us` fails, `features`, `top`, `intro1` do not). `atob` succeeds and gives bytes such as `\x86\x89\x9e`; `decodeURIComponent` passes any character other than `%` through, so the exported function answers that binary string. `encodeUrlHash` only ever encodes percent-encoded ASCII, so a decoded byte outside its output alphabet means the fragment is malformed, and the documented answer is `null`. A caller testing for `null` takes a page anchor for saved state.
- evidence: read
- severity: low
- size: line
- cause: decoded bytes not checked against what the encoder can write
- confidence: sure

## `cloneEqual` says an Error with a custom name differs from its own structured clone
- where: packages/storage/src/cloneEqual.ts:63 (walk, `[object Error]`)
- scenario: a record holds an error whose `name` is not one of the standard ones (`class ParseError extends Error { name = 'ParseError' }`, or `err.name = 'TimeoutError'`). A structured clone keeps only the standard names and reads any other back as `'Error'`, so `x.name === y.name` fails and `cloneEqual(err, structuredClone(err))` is false, against the function's contract ("whether `b` is what a structured clone of `a` could read back as"). In a record cache over IndexedDB or memory, a read-back of the cache's own write is then taken as another writer's change: listeners hear a spurious `remote` change and the held error is replaced.
- evidence: read
- severity: low
- size: line
- cause: clone's name normalization not modeled
- confidence: sure

## `cloneEqual` says an object with a `Symbol.toStringTag` differs from its own structured clone
- where: packages/storage/src/cloneEqual.ts:44 (walk)
- scenario: a stored class instance defines `get [Symbol.toStringTag]() { return 'Model'; }`. Structured clone goes by internal slots, so it reads the instance back as a plain object of its own enumerable keys. `walk` compares `Object.prototype.toString` tags first, `[object Model]` against `[object Object]`, and answers false, though the file says a clone reads any object's own keys back onto a plain one "whatever its prototype was" and an untagged instance does compare equal. The cache's read-back of its own write then reports a spurious `remote` change and swaps the held value.
- evidence: read
- severity: low
- size: function
- cause: spoofable toString tag used as the object's kind
- confidence: sure

## The IndexedDB subscription keeps every announced value while its read is failing or waiting
- where: packages/storage/src/indexedDb.ts:193 (createSubscribe, remember)
- scenario: this tab's read of the database hangs (its open is blocked by another connection) or keeps rejecting, while another tab autosaves one large record every second. Each message appends the whole announced value to `pending.get(key)`, and a failed read puts all of them back, so the list for one key grows by a full copy of the record per announcement for as long as the read does not land. When it does land, `isAnnounced` may compare against every one of them. The list has no bound, and values the store can no longer hold are never dropped.
- evidence: read
- severity: low
- size: function
- cause: unbounded per-key list of announced values
- confidence: sure

## `downloadBlob` with an empty filename leaves the name to the browser
- where: packages/storage/src/fileIO.ts:7 (savableName)
- scenario: `downloadBlob(blob, '')`, as from an untitled document whose title is the name. `savableName('')` returns `''`, and an empty `download` attribute means "no suggested name", so each browser makes up its own, typically the blob URL's UUID. The function promises "every browser saves the same name" and replaces every other name a file system would refuse; the empty one needs a stand-in too.
- evidence: read
- severity: low
- size: line
- cause: empty name not handled as unsavable
- confidence: sure

## A rejected write is reported as "trying again" when nothing will try again
- where: packages/storage/src/writeQueue.ts:201 (createWriter, send)
- scenario: a cache opened with `retryMs: false`, or one that is closing or has stopped writing, has a write rejected. The console says `could not write "p:a"; trying again`, but `retry()` returns without starting a timer in all three cases, and after a close or a stop the write is never sent again. The one message a developer gets about a lost write says the opposite of what happened.
- evidence: read
- severity: low
- size: line
- cause: warning text ignores retryMs, closed and stopped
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
