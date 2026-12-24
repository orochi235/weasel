## IndexedDB can list a binary key as a string that get cannot read
- where: packages/storage/src/indexedDb.ts:202 (createIndexedDbAdapter)
- scenario: Open the adapter over an existing out-of-line object store where a native IndexedDB caller previously stored a value under Uint8Array.of(1). Listing the empty prefix includes the binary key because the range has no upper bound. String(key) turns the returned ArrayBuffer into "[object ArrayBuffer]", and get on that string misses the listed record. A string-prefix listing should exclude non-string keys.
- evidence: read
- severity: low
- size: function
- cause: open-ended IndexedDB range admits key types that sort after strings
- confidence: sure

## JSON loss warnings retain keys after another writer deletes them
- where: packages/storage/src/json.ts:45 (jsonLossWarner)
- scenario: One tab repeatedly creates uniquely named temporary records containing Dates via localStorageAdapter, while another tab consumes and deletes each record. The first tab keeps every name in its warning set for the rest of the session even if storage itself stays nearly empty. If a name is reused, its first lossy write after the external deletion also incorrectly skips the warning.
- evidence: read
- severity: low
- fix: packages/storage/src/webStorage.ts, packages/storage/src/urlHashAdapter.ts
- size: design
- cause: warning lifecycle follows only local writes
- confidence: sure

## Flush reports success after an earlier batch leaves a failed write queued
- where: packages/storage/src/writeQueue.ts:75 (flush)
- scenario: Start flushing A. Queue B and call flush again before A finishes. A fails, so the second flush sends both B and the requeued A. If B succeeds and A fails again, the second flush reports true even though a write it sent is still pending. It should report false for the failed retry.
- evidence: read
- severity: medium
- size: function
- cause: flush captures queued entries before the preceding batch requeues failures
- confidence: sure

## A throwing drain callback creates an unhandled rejection
- where: packages/storage/src/writeQueue.ts:89 (track)
- scenario: An openRecordsSync caller supplies an onWritesDrained callback that throws while updating its own bookkeeping. A successfully persisted write still resolves flush true, but the promise returned by finally rejects without a handler, and the caller cannot catch that failure by awaiting flush.
- evidence: read
- severity: low
- size: function
- cause: detached finally promise runs user callback
- confidence: sure

## A write over an anchor can drop the records from the preceding fragment
- where: packages/storage/src/urlHashAdapter.ts:35 (readHashMap)
- scenario: With one saved fragment already observed, navigate to a different saved fragment and then to an ordinary anchor in the same task. Before the queued hashchange events run, call urlHashAdapter.set to save another key. It builds on the older observed records and replaces the anchor. When the events arrive, their handlers prefer the now-valid fragment over event.newURL, so the records from the intervening saved fragment never reach storage or subscribers. The write should build on the last valid fragment the page held.
- evidence: read
- severity: medium
- size: design
- cause: fallback state tracks observed fragments and queued transitions can be masked by a local write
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

<!-- done: 5 findings, files read: 19 -->
