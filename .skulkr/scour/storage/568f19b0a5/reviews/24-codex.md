## Closing an unread cache can still let its first read land
- where: packages/storage/src/records.ts:137 (buildCache)
- scenario: After an initial storage failure, start a manual read and call close while its list is pending. Resolve the list before the close continuation sets closed. The read can install the lasting subscription, change records, and resolve whenRead even though close already began and canceled the first-read listener. The pending read should be barred when closing starts.
- evidence: read
- severity: medium
- size: line
- cause: first-read liveness omits closing
- confidence: sure

## An older Web Storage event can echo a local write
- where: packages/storage/src/webStorage.ts:83 (webStorage)
- scenario: Another tab stores a value, then this tab writes the same key before the foreign storage event is delivered. The handler reads and emits this tab's own value as a foreign change. A direct subscriber hears its own write even though the adapter contract excludes it.
- evidence: read
- severity: medium
- size: function
- cause: foreign event is relabeled with the current value without checking local writes
- confidence: sure

## A delayed URL hash event can restore a record already deleted by the adapter
- where: packages/storage/src/urlHashAdapter.ts:98 (subscribe)
- scenario: While subscribed, navigate to a fragment carrying one record and then to an ordinary anchor before the queued hashchange events run. Read the records while the first fragment is current so it becomes the fallback, then delete its last record while the anchor is current. The deletion keeps the anchor and clears the fallback. The delayed event for the first fragment repopulates the fallback from event.newURL, and the record appears again.
- evidence: read
- severity: medium
- size: function
- cause: obsolete event URL overrides newer local state
- confidence: sure

## Flush can report success while an older write remains queued
- where: packages/storage/src/writeQueue.ts:75 (flush)
- scenario: Flush a write to A that is still in flight, set B, and flush again with retries disabled. A fails and is requeued. The second flush sends both records, A fails again, and B lands. The second flush returns true because it only recorded B, even though pending(A) is still true.
- evidence: read
- severity: medium
- size: line
- cause: any queued entry makes flush ignore all in-flight entries
- confidence: sure

## The same IndexedDB adapter can deliver its own value as a foreign change
- where: packages/storage/src/indexedDb.ts:254 (createSubscribe)
- scenario: A peer writes a key and sends its announcement. Before the receiving adapter's read-back transaction, the receiving adapter writes the same key. Its subscriber receives the receiving adapter's own value from readStored, although subscribe promises changes by other writers.
- evidence: read
- severity: medium
- size: design
- cause: keyed read-back loses the identity of the writer whose value it returns
- confidence: sure

## Warning state survives removal by other writers
- where: packages/storage/src/json.ts:38 (jsonLossWarner)
- scenario: One tab saves lossy JSON records under successive document IDs and another tab deletes or clears them. The writing tab's warning set retains every discarded ID indefinitely. If a deleted ID is used again for a lossy write, the old entry also suppresses the promised new warning.
- evidence: read
- severity: low
- fix: packages/storage/src/webStorage.ts, packages/storage/src/urlHashAdapter.ts
- size: design
- cause: module-lived warning state is only cleared by local writes
- confidence: sure

## Structured-clone equality discards record property order
- where: packages/storage/src/cloneEqual.ts:89 (keysEqual)
- scenario: Two clients use a plain object to hold a named ordered palette. A writer replaces {red: 1, blue: 2} with {blue: 2, red: 1}. A structured-clone adapter preserves the new Object.keys order, but the receiving cache suppresses the change and still enumerates the old order. A JSON-backed cache distinguishes the same two writes.
- evidence: read
- severity: medium
- size: function
- cause: comparisons check key membership without comparing enumeration order
- confidence: sure

## Synchronous and asynchronous opening disagree when subscription setup fails
- where: packages/storage/src/records.ts:178 (buildCache)
- scenario: A synchronous adapter can list cached records while its subscription transport is unavailable and throws during setup. openRecords handles the subscription error as a failed first read and gives the caller a cache that can retry. openRecordsSync propagates the exception and gives the caller no cache, although it documents the same recovery.
- evidence: read
- severity: low
- size: function
- cause: synchronous opening only guards listSync
- confidence: sure

## A second flush can finish before the retry it covered in a closing batch
- where: packages/storage/src/writeQueue.ts:79 (flush)
- scenario: A failed write is queued for manual retry while another key has an in-flight write. Call flush and then close before the in-flight write completes. Close takes the failed entry and arranges its retry. As soon as the older batch completes, flush's send sees closing and does nothing. The covered retry is still marked failed from its earlier attempt, so flush returns false without waiting for the active closing retry, which can land successfully.
- evidence: read
- severity: medium
- size: function
- cause: a new attempt inherits the terminal outcome of the previous attempt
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
