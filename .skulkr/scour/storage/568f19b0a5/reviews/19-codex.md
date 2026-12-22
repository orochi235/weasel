## Shared references bypass clone equality's identity check
- where: packages/storage/src/cloneEqual.ts:39 (walk)
- scenario: Compare `{a: shared, b: child}` with `{a: shared, b: {...child}}`, where `shared` contains `child`. The identical `a` skips traversal, so the comparison returns true even though the first value shares its child across properties and the second does not.
- evidence: read
- severity: medium
- size: function
- cause: identity shortcut skips descendant pair registration
- confidence: sure

## JSON loss checking misses shared object identity
- where: packages/storage/src/json.ts:68 (isJsonSafe)
- scenario: Write `{first: settings, second: settings}` through a JSON adapter. Reading it back produces two independent objects, but the loss checker visits the same object twice as if it were independent and gives no warning.
- evidence: read
- severity: low
- size: function
- cause: seen set tracks ancestors only
- confidence: sure

## A page-hide flush can hide an earlier failed write from close
- where: packages/storage/src/writeQueue.ts:84 (flush)
- scenario: Start a flush for record A, edit record B, then hide the page so B is sent beside A. Call close while both batches are pending. If A fails and B succeeds, A goes back into the queue but the combined promise returns B's success and close reports true.
- evidence: read
- severity: high
- size: function
- cause: overlap completion discards the earlier batch result
- confidence: sure

## A second close can report success while the first reports failure
- where: packages/storage/src/records.ts:209 (buildCache)
- scenario: Flush A, queue a newer value for A, and call close twice before the first write finishes. The earlier write rejects and the captured newer write succeeds. The first close combines both batch outcomes and returns false, while the second sees an empty queue and returns true for the same close operation.
- evidence: read
- severity: medium
- size: function
- cause: repeat close recomputes success from queue size
- confidence: sure

## Stopping writes leaves a captured close batch free to start
- where: packages/storage/src/writeQueue.ts:174 (createWriteQueue)
- scenario: While a slow save is on its way, queue a different record and call close, then call stopWriting before the slow save settles. The second batch still starts after the slow save because close already removed it from the queue that stopWriting discards.
- evidence: read
- severity: medium
- size: function
- cause: deferred close delivery bypasses stopped state
- confidence: sure

## A URL write outside the browser reports success without persisting
- where: packages/storage/src/urlHashAdapter.ts:52 (writeHashMap)
- scenario: Use the exported URL adapter on the server or in a worker and await set for an ordinary record. It fulfills and updates the module snapshot while get and list continue to return nothing. The adapter contract requires rejection when a write did not land, so a cache flush should report failure here.
- evidence: read
- severity: medium
- size: line
- cause: unavailable URL substrate silently accepts writes
- confidence: sure

## Failed IndexedDB read-back can deliver an obsolete value
- where: packages/storage/src/indexedDb.ts:253 (createSubscribe)
- scenario: One tab commits A and suspends before broadcasting. Another commits B for the same key and the subscriber reads and delivers B. The first tab resumes and broadcasts A while the subscriber cannot read IndexedDB. The rejection path emits A, reverting a subscriber that already saw the later commit.
- evidence: read
- severity: medium
- size: function
- cause: read failure falls back to unordered announcement payload
- confidence: sure

## Failed JSON writes leave warning keys in a module-wide set
- where: packages/storage/src/json.ts:45 (jsonLossWarner)
- scenario: On a full localStorage quota, repeatedly save distinct named records containing dates. Each rejected write inserts its name into the warning set. No record exists to remove later, so the set grows with attempted saves for the lifetime of the adapter.
- evidence: read
- severity: low
- fix: packages/storage/src/webStorage.ts, packages/storage/src/urlHashAdapter.ts
- size: function
- cause: warning state records attempts before persistence
- confidence: sure

## JSON equality disagrees with the adapter's null fallback
- where: packages/storage/src/json.ts:26 (sameStored)
- scenario: Set a root symbol, such as an application's sentinel for automatic mode, through a JSON adapter and read it back. The adapter warns and writes null. Comparing the original sentinel with the read-back null through the adapter's sameStored returns false even though writing either stores the same text.
- evidence: read
- severity: low
- size: function
- cause: equality bypasses the serializer's null fallback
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
packages/storage/src/localWrites.ts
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

<!-- done: 9 findings, files read: 19 -->
