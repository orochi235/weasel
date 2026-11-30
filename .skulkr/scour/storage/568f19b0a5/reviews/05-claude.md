# storage — blind review findings

## A cross-tab change heard after this cache's own later write has landed overwrites it, so the cache disagrees with storage
- where: packages/storage/src/remote.ts:47 (createRemote → apply)
- scenario: tabs A and B share a record on `localStorageAdapter` or `indexedDbAdapter`. A writes `x = 1`; B writes `x = 2` just after, so storage ends at 2. A's notification (the `storage` event, or the BroadcastChannel message posted from A's `oncomplete`) is delivered to B only after B's own write has resolved, so B's queue no longer `owns('x')`. `apply` takes `1` into B's cache as a remote change. B now shows 1 while storage and A hold 2, and nothing ever reads storage back to correct it. The `contested` read-back only covers a change heard while our write is still in flight; a change that arrives after our write lands is never contested. It should be: a change heard for a name we wrote recently, or any change, is checked against storage (or ordered by a version) before it is taken.
- evidence: read
- severity: medium
- fix: packages/storage/src/remote.ts, packages/storage/src/writeQueue.ts
- size: design
- cause: notification order taken as write order
- confidence: likely

## `pickFile` loses a chosen file whose `change` arrives more than 500 ms after the window regains focus
- where: packages/storage/src/fileIO.ts:45 (pickFile → onFocus)
- scenario: the user picks a file that the OS has to fetch or copy first, such as an iCloud Drive or other cloud-provider file on macOS or iOS, or a large file on Android. The picker closes and the window gets `focus`, but `change` fires only after the fetch, which takes seconds. The 500 ms timer has already settled the promise with `input.files?.[0] ?? null`, which is null, and removed the input. The caller sees a cancel and the pick is lost. The focus fallback is needed only where no `cancel` fires, but it runs in every browser, including ones that fire `cancel`.
- evidence: read
- severity: low
- size: function
- cause: focus heuristic races `change` unconditionally
- confidence: likely

## `fallbackStorage` never falls back when the IndexedDB open is blocked
- where: packages/storage/src/defaultStorage.ts:12 (fallbackStorage)
- scenario: the `weasel` database exists without the `records` store, and another connection that does not close on `versionchange` holds it open (another library on the same database, or a tab running a build without the handler). `openWithStore`'s upgrade request stays blocked, so `preferred.list(' ')` never settles. Every caller of `defaultStorage()` then waits forever with no fallback, and the cached promise keeps it that way for the life of the page. Only a console warning is printed. The probe needs a deadline: past it, use the fallback, or at least resolve.
- evidence: read
- severity: low
- fix: packages/storage/src/defaultStorage.ts, packages/storage/src/indexedDb.ts
- size: function
- cause: probe awaits a blocked open with no timeout
- confidence: likely

## `stopWriting` leaves the cache's `pagehide` and `visibilitychange` listeners attached
- where: packages/storage/src/records.ts:216 (buildCache → stopWriting)
- scenario: an opener calls `stopWriting()` (a read-only fold, say) and then drops the cache without calling `close()`. `stopWriting` unsubscribes from storage and stops the retries, but never calls `stopFlushingOnLeave()`. Two window/document listeners stay attached for the life of the page, each holding the whole cache, and they run a no-op flush on every tab hide. Only `close()` removes them.
- evidence: read
- severity: low
- size: line
- cause: teardown split between stopWriting and close
- confidence: sure

## `cloneEqual` treats an array hole and `undefined` as equal
- where: packages/storage/src/cloneEqual.ts:37 (listEqual)
- scenario: `cloneEqual([, 1], [undefined, 1])` returns true, because `Array.prototype.every` skips holes in `a`. A structured clone keeps the hole, so the two are not what a clone of each other reads back as, which contradicts the function's doc. In `remote.reconcile` this means a record whose stored value differs only by a hole versus `undefined` is not taken.
- evidence: read
- severity: low
- size: line
- cause: `every` skips holes
- confidence: sure

## A first read that lands on a seeded cache reports every seeded record as a remote change, even unchanged ones
- where: packages/storage/src/firstRead.ts:91 (attempt → take), packages/storage/src/records.ts:146 (take)
- scenario: an opener `seed()`s records into an unread cache, and the read lands holding the same values. `remote.apply` sets each one again and emits `{ origin: 'remote' }` for every record, though nothing changed. A listener that reacts to remote edits (a reload, a "changed in another tab" prompt) fires for the whole set. Unchanged values should be skipped (the `cloneEqual` check `reconcile` already does).
- evidence: read
- severity: low
- fix: packages/storage/src/remote.ts
- size: function
- cause: apply has no unchanged-value check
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
