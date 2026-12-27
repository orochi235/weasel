## Long document names exceed filesystem filename limits after sanitization
- where: packages/storage/src/fileIO.ts:15 (savableName)
- scenario: Export a document whose title is 100 Japanese characters with a .json suffix. Every character survives sanitization, but the basename exceeds the 255-byte component limit on common Linux filesystems. The browser or OS has to truncate or reject the name despite the helper's cross-browser filename guarantee.
- evidence: read
- severity: low
- fix:
- size: function
- cause: no filename length budget
- confidence: sure

## Clone equality treats resizable and fixed buffers as interchangeable
- where: packages/storage/src/cloneEqual.ts:110 (walk)
- scenario: Compare a fixed four-byte buffer with a resizable four-byte buffer holding the same bytes and a larger maximum. Equality returns true, even though a structured clone preserves resizability and maximum length and a caller can grow only the resizable clone. Views over the two buffers inherit the same false equality.
- evidence: read
- severity: low
- fix:
- size: function
- cause: buffer comparison omits resize metadata
- confidence: sure

## Replaying edits after a failed read changes their cross-record order
- where: packages/storage/src/localWrites.ts:87 (land)
- scenario: While the cache is unread, edit A's title, edit B to copy A's title from the replay map, then edit A's title again. The replay runs both edits to A before it runs B, so B copies the later title. The documented replay map includes edits made before the current edit, so B should copy the first title.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: replay groups edits by record
- confidence: sure

## A rebased edit cannot see an earlier whole-record write to another record
- where: packages/storage/src/localWrites.ts:88 (land)
- scenario: After a first read fails, set a default style record to blue and edit a document with an onto callback that reads the default style. When the read recovers with a red default style on disk, the replay skips the whole-record set and writes red into the document, despite the documented inclusion of earlier edits in the replay map.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: whole-record writes are discarded from replay history
- confidence: sure

## Closing an unread cache retains edits it can never replay
- where: packages/storage/src/localWrites.ts:54 (createLocalWrites)
- scenario: After an initial read fails, make partial document edits and then call stopWriting or close while retaining the cache for display. The cache permanently retains every saved edit callback and whatever each captured, although land is now unreachable. The replay history should be released on teardown.
- evidence: read
- severity: low
- fix: packages/storage/src/records.ts
- size: function
- cause: replay state has no teardown path
- confidence: sure

## One absent write disables retries for unrelated transient failures in its batch
- where: packages/storage/src/writeQueue.ts:109 (deliver)
- scenario: A routing StorageAdapter sends document records to a temporarily unavailable server and view records to a browser store absent in the current environment. A batch contains a transiently rejected document write and an absent view write. The absent result cancels the entire retry, so the document never saves when the server recovers without another edit or explicit flush.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: absence is handled at batch scope
- confidence: sure

## Reconciliation retries indefinitely when storage reports that it is absent
- where: packages/storage/src/remote.ts:127 (readBack)
- scenario: A connected adapter reports a peer change to a recently written record, then its read returns StorageAbsentError because the backing store is gone. With default retry options the cache keeps scheduling reads at the backoff cap. The StorageAdapter contract says absence is never retried automatically.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reconciliation ignores absence errors
- confidence: sure

## An initial read can launch more storage requests after a listener stops the cache
- where: packages/storage/src/remote.ts:101 (readKeys)
- scenario: A slow initial list and its three read-back rounds leave a peer notification still buffered. The cache reports the initial records, and a listener calls stopWriting. The first-read completion then hands the remaining key to readKeys, which starts a new storage.get even though the cache has already stopped.
- evidence: read
- severity: low
- fix: packages/storage/src/firstRead.ts
- size: line
- cause: late reconciliation lacks a liveness check before I/O
- confidence: sure

## URL storage reports an empty store and successful deletes on the server
- where: packages/storage/src/urlHashRecords.ts:56 (read)
- scenario: During server rendering, openRecords over urlHashAdapter lists an empty store and makes the cache writable. Flushing a delete for a name in a client's link can then appear to succeed without any access to the fragment. The adapter contract requires unavailable storage to report StorageAbsentError, which keeps the first read unresolved and writes held.
- evidence: read
- severity: medium
- fix: packages/storage/src/urlHashAdapter.ts
- size: function
- cause: absence is interpreted as an empty store
- confidence: sure

## First use between two queued hash changes can overwrite linked records
- where: packages/storage/src/urlHashRecords.ts:50 (listen)
- scenario: Before the adapter has been used, navigate to a fragment holding a document and then to an anchor in the same turn. Write a view setting before either hashchange is delivered. The adapter initializes settled to the anchor, writes the setting over its empty map, and keeps no early edit to replay. Both events then read the setting-only fragment, losing the linked document.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: first observed URL is assumed settled
- confidence: sure

## A query-string update starts an edit history that never expires
- where: packages/storage/src/urlHashRecords.ts:77 (edit)
- scenario: With URL storage active, update a search parameter using history.replaceState while preserving the fragment. This queues no hashchange, but comparing the full href marks the next record write as early. Subsequent sets and deletes keep adding keys and tombstones to that same early entry indefinitely, even if the fragment holds only a few live records.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: full URL comparison assumes every change queues hashchange
- confidence: sure

## Dropped IndexedDB adapters keep their connections open
- where: packages/storage/src/indexedDbConnection.ts:76 (createTransactions)
- scenario: Repeatedly create an adapter, open a cache, close it, and drop both. Draw's openSession and closeSession test helpers exercise this lifecycle. Cache close drops the subscription but leaves the database connection open with a versionchange listener, which keeps the connection alive under IndexedDB's garbage collection rules. Each cycle can leave another live connection until an upgrade, deletion, or page teardown.
- evidence: read
- severity: medium
- fix: packages/storage/src/indexedDb.ts
- size: design
- cause: open database connections have no owner release
- confidence: sure

## Equal custom objects are misclassified when they use a known clone tag
- where: packages/storage/src/cloneEqual.ts:87 (walk)
- scenario: Compare two otherwise identical plain-record class instances with a Symbol.toStringTag getter returning Map. Each structured clone is the same plain record, but the matching known tag bypasses cloneTag and sends both instances to the Map branch. Spreading the noniterable objects throws internally and equality returns false.
- evidence: read
- severity: low
- fix:
- size: design
- cause: matching known tags bypass kind validation
- confidence: sure

## Empty caches share a revision despite the exposed uniqueness guarantee
- where: packages/storage/src/records.ts:304 (HeldRecords)
- scenario: Open two empty stores and switch a reader that memoizes by revision from one cache to the other. Both report revision zero, so the reader's documented revision-only validation treats the replacement as the same cache. The uniqueness guarantee also covers an empty cache and its detached copy.
- evidence: read
- severity: low
- fix:
- size: line
- cause: all new maps start with the same revision
- confidence: sure

## Files read

packages/storage/src/absent.ts
packages/storage/src/adapterContract.ts
packages/storage/src/backoff.ts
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
packages/storage/src/sendTimer.ts
packages/storage/src/types.ts
packages/storage/src/urlHash.ts
packages/storage/src/urlHashAdapter.ts
packages/storage/src/urlHashRecords.ts
packages/storage/src/webStorage.ts
packages/storage/src/writeQueue.ts

<!-- done: 14 findings, files read: 25 -->
