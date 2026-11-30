# storage — blind review findings

## pickFile reports a cancel for a file whose `change` arrives more than 500 ms after focus returns, even where the browser fires `cancel`
- where: packages/storage/src/fileIO.ts:45 (pickFile, onFocus)
- scenario: the window's `focus` handler always arms a 500 ms timer that settles with `input.files?.[0] ?? null`. On a picker that hands the file over late after the dialog closes (Android Chrome choosing from a cloud provider, which fetches the file first; a large file on a slow or network volume), focus returns at once and `change` lands seconds later. The timer fires first, resolves `null` (a cancel), and removes the input, so the user's pick is lost. The fallback runs even in browsers that fire `cancel` (Chrome 113+, Firefox 91+, Safari 16.4+), where it isn't needed. Expected: where `cancel` is supported, only `change`/`cancel` settle the pick. Elsewhere the focus timer should not beat a pending `change`.
- evidence: read
- severity: medium
- fix: packages/storage/src/fileIO.ts
- size: function
- cause: focus heuristic armed unconditionally with a short fixed window
- confidence: likely

## pickFile never settles when the dialog does not open, leaving the input in the DOM and a focus listener on the window
- where: packages/storage/src/fileIO.ts:51 (pickFile)
- scenario: `input.click()` opens nothing when the call has no transient user activation, for example `pickFile` called after an `await` that outlasted the activation window, or from a timer. No `change`, `cancel` or window `focus` follows, so the promise stays pending forever. The hidden input stays attached to `document.body`, and the `focus` listener stays on the window until some unrelated focus later resolves it as `null`, at a moment unrelated to the call. Expected: settle `null` (or reject) when no picker opened, and remove the input.
- evidence: read
- severity: low
- fix: packages/storage/src/fileIO.ts
- size: function
- cause: settle depends only on events that a non-opened dialog never fires
- confidence: likely

## defaultStorage never resolves, and never falls back, while the IndexedDB open is blocked
- where: packages/storage/src/defaultStorage.ts:12 (fallbackStorage); packages/storage/src/indexedDb.ts:51 (request, onblocked)
- scenario: the default database `'weasel'` is shared by every weasel app on the origin. Suppose a tab holds a connection that does not close on `versionchange`: an older build, or other code on the database. Then `openWithStore`'s upgrade to add a missing store is blocked. A blocked request stays pending, so `fallbackStorage`'s `await preferred.list(' ')` stays pending too. `defaultStorage()` and every `openRecords` on it hang for as long as that tab stays open, with only a console warning. localStorage is never chosen, though falling back is the function's whole purpose. Expected: a blocked open (or a time limit on the probe) counts as "would not open" for `fallbackStorage`.
- evidence: read
- severity: low
- fix: packages/storage/src/defaultStorage.ts, packages/storage/src/indexedDb.ts
- size: function
- cause: fallback triggers only on rejection; a blocked open never rejects
- confidence: likely

## stopWriting leaves the cache's pagehide and visibilitychange listeners attached
- where: packages/storage/src/records.ts:221 (stopWriting)
- scenario: `stopWriting()` discards the queue, stops retrying and unsubscribes, but does not call `stopFlushingOnLeave()`, so its window/document listeners stay. A caller that stops a cache instead of closing it leaks those listeners and the closure over the whole cache (values map, queue, remote) for the page's lifetime. An opener that stops caches repeatedly (one per document opened read-only, say) piles them up, and each runs a no-op `flush` on every tab hide. Expected: once writing is off for good, nothing listens to flush.
- evidence: read
- severity: low
- fix: packages/storage/src/records.ts
- size: line
- cause: teardown split between close and stopWriting; stopWriting misses one step
- confidence: sure

## onLeave registers the caller's `fn` itself as the pagehide listener, so two registrations of one function share it and the first stop removes both
- where: packages/storage/src/onLeave.ts:22 (onLeave)
- scenario: `onLeave(save)` twice with the same function and `capture`. `addEventListener('pagehide', save, capture)` dedupes, so only one listener exists. The visibility listener is a fresh closure per call, so there are two of those. Calling the first stop removes the shared pagehide listener, and the second registration, still live, no longer runs on `pagehide`, only on hidden. Before any stop, `fn` also runs once on pagehide where two registrations expect two calls. Expected: each call owns its own listeners. Wrap `fn` in a closure as the visibility path already does.
- evidence: read
- severity: low
- size: line
- cause: caller's function used directly as the listener identity
- confidence: sure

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
