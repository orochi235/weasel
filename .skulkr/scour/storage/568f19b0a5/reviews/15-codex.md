## Structured-clone equality skips alias checks inside shared subtrees
- where: packages/storage/src/cloneEqual.ts:39 (walk)
- scenario: Compare { group, selected: group.item } with { group, selected: { ...group.item } }, where group is the same object on both sides and item is an ordinary nested object. The shared group is skipped, so its item is never paired with itself and the detached selection compares equal. Structured cloning preserves the first graph's alias and the second graph's separate objects.
- evidence: read
- severity: medium
- size: function
- cause: identity shortcut bypasses descendant pairing
- confidence: sure

## JSON equality disagrees with the adapter on values stored as null
- where: packages/storage/src/json.ts:22 (sameStored)
- scenario: Persist a top-level symbol such as Symbol.for('automatic') through localStorageAdapter and read it back. toJson saves null, but comparing the original symbol with the read-back null returns false, so the adapter denies that the value is what it stored.
- evidence: read
- severity: low
- size: function
- cause: comparison omits the serializer's null fallback
- confidence: sure

## Closing after a page-leave flush can report success with an unsaved record
- where: packages/storage/src/writeQueue.ts:84 (flush)
- scenario: A server adapter is still saving record A when visibilitychange flushes a queued write to B alongside it. Close the cache before either result arrives. A fails and is requeued, B succeeds, and close returns true because the combined in-flight result remembers only B. A is left pending in a closed cache.
- evidence: read
- severity: high
- size: function
- cause: overlapping batches discard the earlier result
- confidence: sure

## Repeated close calls can disagree about the same closing operation
- where: packages/storage/src/records.ts:209 (buildCache)
- scenario: While a write of A is in flight, queue a replacement value for A and call close twice. The original write fails and the replacement succeeds. The write queue's close result is false because it includes the earlier failure, but the second caller independently checks the empty queue and gets true for the same operation.
- evidence: read
- severity: medium
- size: line
- cause: second close recomputes success using different criteria
- confidence: sure

## Stop-writing can leave a closing batch scheduled to write later
- where: packages/storage/src/writeQueue.ts:174 (createWriteQueue)
- scenario: Start a slow write of A, queue B, call close, then call stopWriting before A finishes. Closing took B out of the queue, so stopWriting cannot discard it. When A settles, B is sent despite the cache having been marked read-only for good.
- evidence: read
- severity: medium
- size: function
- cause: deferred close batch bypasses the stopped check
- confidence: sure

## Successful remote reconciliation can retain a failed read's contest indefinitely
- where: packages/storage/src/remote.ts:111 (readBack)
- scenario: Open a cache with retryMs false against a remote adapter. After a local save, a peer notification prompts a read-back that fails during a brief disconnect. A second peer notification arrives after connectivity returns and the read-back succeeds. The value is current but the name stays in contested until another local write to that name or teardown. Doing this on distinct records grows retained state even though every read-back recovered.
- evidence: read
- severity: medium
- size: function
- cause: successful read does not clear prior contest or retry timer
- confidence: sure

## Writing sessionStorage through writeLocal hides later clear notifications
- where: packages/storage/src/webStorage.ts:126 (writeLocal)
- scenario: Subscribe to an empty prefix through sessionStorageAdapter, then create a matching key through writeLocal(key, value, sessionStorage). A same-origin frame clears the session store. The subscriber never learned the key from the local write, so it emits no deletion for the foreign clear.
- evidence: read
- severity: medium
- size: function
- cause: explicit session storage bypasses the adapter's key tracking
- confidence: sure

## A delayed foreign delete can make a later clear lose a deletion
- where: packages/storage/src/webStorage.ts:76 (webStorage)
- scenario: A peer removes a known key, and this tab recreates it before the queued storage event runs. The old delete removes it from the subscription's known keys even though it exists again. A subsequent peer clear removes the recreated key, but the clear handler cannot report it. A record cache that read back its recreated value after the stale delete keeps that value after the clear.
- evidence: read
- severity: medium
- size: function
- cause: event payload overwrites key tracking for a newer local write
- confidence: sure

## Initial reads accumulate every notification while the adapter is slow
- where: packages/storage/src/firstRead.ts:82 (attempt)
- scenario: Open a cache over a server adapter whose initial list is stalled while its subscription remains active. A peer keeps editing one record. Every version is retained until listing returns, even though only that record's key is needed for the read-back. A stalled opening can consume memory without bound even for a single key.
- evidence: read
- severity: medium
- size: function
- cause: unbounded notification history during the initial snapshot
- confidence: sure

## Failed JSON writes can permanently grow the warning cache
- where: packages/storage/src/json.ts:42 (jsonLossWarner)
- scenario: With localStorage at quota, attempt to save new records under fresh keys, each containing a Date. The adapter warns and remembers each key before setItem rejects. Even though none of the keys exists in storage and the caller can abandon each failed record, the module-level warning set retains them for the page lifetime.
- evidence: read
- severity: low
- fix: packages/storage/src/webStorage.ts, packages/storage/src/urlHashAdapter.ts
- size: function
- cause: warning state is committed before the write succeeds
- confidence: sure

## A queued navigation to a record fragment is lost if an anchor follows it
- where: packages/storage/src/urlHashAdapter.ts:103 (subscribe)
- scenario: The fragment holds saved record A. External code assigns a shared record fragment containing B and then assigns an anchor in the same turn, before hashchange runs. Both handlers read the current anchor and ignore it, so the subscription keeps A and the next adapter write restores A. The anchor-preservation behavior should retain B, the last records the fragment held.
- evidence: read
- severity: low
- size: function
- cause: hashchange ignores the event's destination URL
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
<!-- done: 11 findings, files read: 19 -->
