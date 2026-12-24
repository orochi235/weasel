## A queued hashchange can resurrect a record deleted from an anchor
- where: packages/storage/src/urlHashAdapter.ts:97 (subscribe handler)
- scenario: Subscribe while the fragment holds one record. Navigate to a different encoded value for that record and then to an anchor before the hashchange callbacks run. Delete the record while on the anchor, using the retained record map. The deletion leaves the anchor in place and updates the subscriber baseline. Delivery of the earlier event falls back to its encoded newURL and restores the deleted record in lastRecords and in the subscriber.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: queued URL snapshots have no ordering against adapter writes
- confidence: sure

## A peer notification can report the adapter's own subsequent Web Storage write
- where: packages/storage/src/webStorage.ts:85 (webStorage subscription handler)
- scenario: A peer tab sets a key, queuing a storage event. Before delivery, this adapter sets the same key to a different value. The handler reads the newer local value and emits it as a foreign change despite writeNow already recording the local write. The callback should never report the adapter's own value as a peer write.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: event reconciliation tracks existence without write provenance
- confidence: sure

## JSON loss warnings stay keyed after another writer clears the store
- where: packages/storage/src/webStorage.ts:76 (webStorage subscription handler)
- scenario: Write a Date under a record ID, then clear storage from another tab while subscribed. The clear updates subscription state but retains the warning entry. Writing another Date under the same ID fails to warn after deletion. Repeating this with new record IDs also retains warning entries for records that are gone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: only local deletes reset loss warnings
- confidence: sure

## First-read recovery can apply a stale notice after reading a newer value
- where: packages/storage/src/firstRead.ts:105 (attempt)
- scenario: A peer repeatedly changes a record during startup, keeping readHeard busy for all three rounds. In the final round, a peer notice for value 3 arrives before the read returns value 4. Value 4 can come from another caller using the same adapter, whose notification is suppressed, as in firstRead.test.ts's startup race. The final read records 4, but the leftover early entry for 3 is appended after it and wins. No subsequent notification has to arrive to correct the cache.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unordered notices override authoritative reads at handoff
- confidence: sure

## Repeated debounce expirations retain flush chains behind a stuck write
- where: packages/storage/src/writeQueue.ts:71 (flush)
- scenario: Back a record cache with IndexedDB whose open is blocked by another tab during an upgrade. Start a write after a connection must reopen, then keep editing the same record. Every debounce or max-wait expiration chains a new send and completion handlers behind the unresolved write. The queue coalesces the record, but the promise chain grows throughout the blocked period.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: timer flushes are serialized individually without coalescing
- confidence: sure

## A synchronous adapter callback can enqueue writes after close starts
- where: packages/storage/src/records.ts:215 (buildCache close)
- scenario: Close a cache with a queued write through a custom adapter whose set method synchronously publishes an application state change before returning its promise. If that notification calls cache.set, queue.close has already taken its final batch but closing has yet to be assigned. The new write enters the queue and close can return true while that write remains pending forever.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: closing state is published after invoking adapter code
- confidence: sure

## Filename sanitization leaves Windows device names intact
- where: packages/storage/src/fileIO.ts:10 (downloadBlob)
- scenario: Download a document titled CON as CON.json. The sanitizer leaves that reserved Windows filename intact, so the browser or operating system must rename or reject it. The documented consistent filename guarantee fails for this document title.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sanitization checks characters without checking reserved basenames
- confidence: likely

## A Web Storage subscriber can throw when browser storage becomes inaccessible
- where: packages/storage/src/webStorage.ts:74 (webStorage subscription handler)
- scenario: Subscribe while localStorage is available, then have the browser deny site storage. A queued storage event with a non-null area makes the handler access the localStorage getter for comparison, which can now throw out of the event listener instead of dropping the unavailable read.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unguarded storage access during notification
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
