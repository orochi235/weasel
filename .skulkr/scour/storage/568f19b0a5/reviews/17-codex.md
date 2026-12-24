## Structured-clone comparison misses aliases inside shared subtrees
- where: packages/storage/src/cloneEqual.ts:39 (walk)
- scenario: Compare two records that reuse the same nested wrapper object, where the first record also points to the wrapper's child and the second points to a separate but equal copy of that child. The shared wrapper short-circuit skips mapping its child, so comparison returns true even though cloning preserves the different alias patterns.
- evidence: read
- severity: medium
- fix: packages/storage/src/cloneEqual.ts
- size: function
- cause: identity short-circuit skips descendant mappings
- confidence: sure

## A subscriber opened on an anchor misses records restored by the next write
- where: packages/storage/src/urlHashAdapter.ts:61 (writeHashMap)
- scenario: Save p:a, navigate to an anchor, and open a new record cache on p:. Its initial read sees no records. Setting p:b restores p:a to the URL along with p:b, but replaceState dispatches no hashchange and the adapter only updates subscription baselines for p:b. The cache keeps missing p:a even though it is now available to a fresh read.
- evidence: read
- severity: medium
- fix: packages/storage/src/urlHashAdapter.ts
- size: function
- cause: restoring remembered records bypasses subscription delivery
- confidence: sure

## Stopping writes during close can still send the waiting batch
- where: packages/storage/src/writeQueue.ts:174 (close)
- scenario: Start a slow write, queue a second record, call close(), then call stopWriting() before the first write settles. Close already removed the second record from the queue, so discard cannot drop it. Once the first write finishes, close sends the second despite the cache having been stopped for good.
- evidence: read
- severity: medium
- fix: packages/storage/src/writeQueue.ts, packages/storage/src/records.ts
- size: function
- cause: detached close batch bypasses the stopped check
- confidence: sure

## Concurrent close callers can receive opposite results
- where: packages/storage/src/records.ts:210 (close)
- scenario: Start flushing a record, edit that record again during the write, and call close twice. The first storage request rejects and the newer value lands. The first close reports false because the queue combines both batch results, while the second reports true because the queue is empty. Both calls waited for the same close operation.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts, packages/storage/src/writeQueue.ts
- size: function
- cause: repeated close recomputes success from queue size
- confidence: sure

## Startup buffers every notification while a listing is stalled
- where: packages/storage/src/firstRead.ts:83 (attempt)
- scenario: A server-backed adapter's initial list is slow or stalls while its subscription continues delivering edits to the same record. The cache saves every payload until the listing settles, although reconciling that record only needs the fact that its key changed and, for final handoff, the latest payload. Memory grows with repeated edits to one key.
- evidence: read
- severity: medium
- fix: packages/storage/src/firstRead.ts
- size: function
- cause: startup buffer accumulates redundant changes
- confidence: sure

## Successful reconciliation retains a completed contest and its retry
- where: packages/storage/src/remote.ts:111 (readBack)
- scenario: A notification shortly after a local write triggers a failed read-back, then a second notification triggers a successful read-back. The successful read updates the cache but leaves the contest and any retry timer in place. With retryMs false, each affected record stays tracked until a later local write or teardown even after it has been reconciled. With retries enabled, the timer rereads the resolved record.
- evidence: read
- severity: low
- fix: packages/storage/src/remote.ts
- size: function
- cause: success clears delay metadata without clearing the contest
- confidence: sure

## IndexedDB can deliver an obsolete value when notification read-back fails
- where: packages/storage/src/indexedDb.ts:252 (createSubscribe)
- scenario: A writer commits value A and is suspended before announcing it. Another writer commits B and a third tab receives B. The first writer resumes and announces A. If the third tab's read-back fails during database reopening, the subscription delivers A from the announcement, and a cache that has never written the key accepts A. With no new writes it stays stale even after storage recovers.
- evidence: read
- severity: medium
- fix: packages/storage/src/indexedDb.ts
- size: design
- cause: failed read-back falls back to an unordered payload
- confidence: sure

## IndexedDB continues processing its notification backlog after unsubscribe
- where: packages/storage/src/indexedDb.ts:245 (createSubscribe)
- scenario: A subscription accumulates notifications while a database open is blocked by another tab. Unsubscribe before the blocker closes. When the database becomes available, every queued read still opens a transaction even though none can deliver a result. Until then, the pending chain retains the queued notifications and the subscription closure.
- evidence: read
- severity: low
- fix: packages/storage/src/indexedDb.ts
- size: function
- cause: cancellation guards delivery only
- confidence: sure

## JSON loss warnings for custom storage areas share one key namespace
- where: packages/storage/src/webStorage.ts:131 (writeLocal)
- scenario: Write a date to the same settings key in two different custom StorageArea objects. Both stores lose the date type, but only the first store warns. Deleting that key in one area also resets the warning for the other, even though its lossy record still exists.
- evidence: read
- severity: low
- fix: packages/storage/src/webStorage.ts
- size: function
- cause: global warning state ignores the storage area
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
