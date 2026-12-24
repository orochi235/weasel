## Flush can report success while an earlier write remains queued after failure
- where: packages/storage/src/writeQueue.ts:75 (flush)
- scenario: Send A in a first flush, queue B while A is in flight, and call flush again. With retries disabled, A can fail both its initial attempt and its second attempt while B succeeds. The second flush returns true because its coverage captured B alone, even though its own batch also sent A and A remains pending.
- evidence: read
- severity: medium
- fix: packages/storage/src/writeQueue.ts
- size: function
- cause: flush coverage omits in-flight writes whenever another write is queued
- confidence: sure

## A failed close keeps unsent record payloads in the write queue
- where: packages/storage/src/writeQueue.ts:133 (close)
- scenario: Close a cache with a failed first read and queued edits. Close captures the edits but cannot send them, returns false, and leaves the queue holding them. The closed cache stays readable and later memory-only edits cannot replace or remove the queued payloads. Pending status is intentional, but retaining superseded payloads is unnecessary to preserve it.
- evidence: read
- severity: low
- fix: packages/storage/src/writeQueue.ts
- size: function
- cause: terminal queue retains values alongside pending status
- confidence: sure

## Opening an IndexedDB cache can miss the only notice of a committed edit
- where: packages/storage/src/firstRead.ts:103 (attempt)
- scenario: An IndexedDB list transaction reads A=1. A peer commits A=2, and the temporary subscription receives the broadcast while the list is still pending and starts its own IndexedDB read. The list completes before the subscription's read. Its buffer is empty, so the cache takes A=1, installs a new subscription, and stops the temporary one. Stopping suppresses the pending callback, and the new subscription never receives the already dispatched broadcast. The cache can hold A=1 until another edit.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts, packages/storage/src/firstRead.ts
- size: design
- cause: subscription handoff drops notifications awaiting adapter read-back
- confidence: likely

## A queued hashchange can replace a newer record saved before navigation to an anchor
- where: packages/storage/src/urlHashAdapter.ts:98 (subscribe)
- scenario: With a subscriber active, set location.hash to a record fragment with A=1, immediately save A=2 through the adapter, then set location.hash to an anchor before the queued hashchange runs. The first event uses its old record URL as the fallback and replaces lastRecords with A=1. The anchor event then has no record map. Reads and the next save over the anchor start from A=1 even though A=2 was the last record value saved.
- evidence: read
- severity: medium
- fix: packages/storage/src/urlHashAdapter.ts
- size: design
- cause: queued event fallback has no ordering relative to synchronous record writes
- confidence: sure

## Clone equality can suppress a change that replaces an enumerable field
- where: packages/storage/src/cloneEqual.ts:89 (keysEqual)
- scenario: Compare a plain record with enumerable x=1 against an object with nonenumerable x=1 and enumerable y=2, as in a comparison of a saved record against a model with a hidden property. Both have one enumerable key and the second owns x, so the function returns true even though their clones hold different fields. Swapping the operands returns false.
- evidence: read
- severity: low
- fix: packages/storage/src/cloneEqual.ts
- size: line
- cause: key membership checks all own properties instead of the enumerable key set
- confidence: sure

## Failed remote reconciliation can retain one contested entry per record indefinitely
- where: packages/storage/src/remote.ts:144 (retry)
- scenario: With retryMs false, keep editing distinct records in a long-lived cache while a peer also edits them and the backend rejects reconciliation reads. Delete the records locally after their last failed read, or use deletes as the contested writes. Once the final read for each absent record fails, no timer removes its contested name. The recent-write timers expire but the contested set can grow with every such record, even when the cache holds none.
- evidence: read
- severity: low
- fix: packages/storage/src/remote.ts
- size: design
- cause: disabled retries retain contested names without expiration
- confidence: sure

## IndexedDB lists foreign non-string keys as records that cannot be retrieved
- where: packages/storage/src/indexedDb.ts:199 (list)
- scenario: Configure the adapter to use an existing object store that contains a numeric-array key such as [1, 2]. Listing the empty prefix includes that key because the lower-bound range also admits IndexedDB array keys. The result reports a string key "1,2", but get("1,2") addresses a distinct key and can return undefined. If both keys exist, listing can even return two records with the same name.
- evidence: read
- severity: low
- fix: packages/storage/src/indexedDb.ts
- size: line
- cause: open-ended string range admits higher key types and listing coerces them
- confidence: sure

## Web Storage remembers obsolete JSON loss warnings after another tab deletes records
- where: packages/storage/src/webStorage.ts:78 (storage event handler)
- scenario: A long-lived tab writes records containing bigint values and another tab deletes each record after processing it. Even with an active subscription receiving every deletion, the JSON loss warner retains each key because only this tab's writes update its warning state. Recreating a deleted key with a lossy value also suppresses the promised new warning.
- evidence: read
- severity: low
- fix: packages/storage/src/webStorage.ts, packages/storage/src/json.ts
- size: design
- cause: loss-warning state tracks only local mutations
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
<!-- done: 8 findings, files read: 19 -->
