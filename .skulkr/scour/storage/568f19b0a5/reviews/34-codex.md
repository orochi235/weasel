## A missing window is reported as empty URL storage
- where: packages/storage/src/urlHashAdapter.ts:16 (urlHashAdapter)
- scenario: Open URL-backed records during a server render. The adapter's list resolves to an empty array, so the cache marks itself read and writable. A subsequent set fails as absent. The adapter contract calls for an absent-storage error on the read, so the cache keeps writes blocked until it can read the fragment. A server-side delete of a missing key also reports success.
- evidence: read
- severity: medium
- fix: packages/storage/src/urlHashRecords.ts
- size: function
- cause: no-window reads and empty deletes return normally
- confidence: sure

## Closing an unread cache retains every abandoned edit callback
- where: packages/storage/src/localWrites.ts:54 (createLocalWrites)
- scenario: A first read fails, then a preferences editor makes partial edits before its cache is closed or stops writing. The cache still retains the replay callbacks and their captured data for as long as the closed cache is referenced. Only a successful first read clears the edit log, and teardown makes such a read impossible.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: function
- cause: teardown omits the partial-edit log
- confidence: sure

## First-read edit replay exposes stale records to later edits
- where: packages/storage/src/localWrites.ts:83 (land)
- scenario: While the first read is blocked, set record a to 10, then edit record b using an onto callback that reads a. If storage holds a=1, replay computes b from 1 even though the queued set persists a=10. The callback contract gives it the records with earlier edits applied. The same replay loop groups partial edits by record, so a later edit to a can also be visible to an intervening edit to b.
- evidence: read
- severity: medium
- size: design
- cause: per-record edit groups omit whole writes and discard inter-record order
- confidence: sure

## A throwing edit replay leaves the cache permanently half-open
- where: packages/storage/src/firstRead.ts:91 (land)
- scenario: After a failed list, an edit callback throws on an older record shape during the next successful list. The retry rejects after clearing unread. Later read calls report success, whenRead stays pending, and the queue can send the provisional values over the records the failed replay was meant to preserve.
- evidence: read
- severity: high
- fix: packages/storage/src/localWrites.ts, packages/storage/src/records.ts
- size: design
- cause: readiness published before fallible replay
- confidence: sure

## Deleting an absent record after close reports a successful flush
- where: packages/storage/src/localWrites.ts:66 (remove)
- scenario: Create a cache without an initial read over a backing store that already holds a record. Close the cache and call delete for that record, or set it to undefined. The cache has never held the name, so the call skips the lost-write flag and flush resolves true even though the stored record remains. A set to a defined value after the same close makes flush return false.
- evidence: read
- severity: medium
- size: line
- cause: absent-in-memory shortcut bypasses the stopped-write check
- confidence: sure

## A failed late write can retain its full payload after close
- where: packages/storage/src/writeQueue.ts:120 (sendClosing)
- scenario: Start a write of a large document, queue a write under a different name, and close. Dispatch pagehide while the document write is pending. The closing batch sends the other name immediately and finishes first, stripping the payloads of any failures queued by then. If the document write rejects afterward, its full payload is put back in the closed queue. Close resolves false, and the payload stays retained even after the cache's in-memory document changes.
- evidence: read
- severity: medium
- size: function
- cause: one-time payload cleanup can precede later rejection
- confidence: sure

## A retryable write loses its automatic retry beside an absent write
- where: packages/storage/src/writeQueue.ts:105 (deliver)
- scenario: Use a typed adapter that routes different records to different stores. In one batch a send to unavailable storage rejects with StorageAbsentError and a send to an available store rejects with a transient error. Both are put back in the queue, but the absent outcome cancels retry for the entire batch. The transient write stays unsaved without an explicit flush or a new edit.
- evidence: read
- severity: medium
- size: design
- cause: absence is tracked per batch instead of per queued write
- confidence: sure

## Silent history updates accumulate abandoned URL edit batches
- where: packages/storage/src/urlHashRecords.ts:81 (noteEarly)
- scenario: A same-document router repeatedly uses pushState or replaceState to navigate to an anchor, then the page saves URL-backed records. Every anchor makes a new base-less early entry. These History API calls do not dispatch hashchange, so the singleton retains each old edit and its serialized payload indefinitely even though later saves supersede them.
- evidence: read
- severity: medium
- size: design
- cause: every URL mismatch is treated as a pending hashchange
- confidence: sure

## Deleting over a pending anchor transition can leave bookmarkable state behind
- where: packages/storage/src/urlHashRecords.ts:94 (recordsAfter)
- scenario: The cache knows {a:1}. Navigate to a fragment carrying {a:2,b:2}, then to an anchor before either event arrives. Delete a immediately. The provisional delete sees no records left and leaves the anchor. Replay later computes {b:2}, but skips rewriting the fragment because it still holds the anchor. The same delete after the navigation events writes b into the URL, since there is still a record to save.
- evidence: read
- severity: medium
- size: function
- cause: replay bases persistence on the provisional fragment rather than the final records
- confidence: sure

## Lossy Web Storage warning keys survive foreign deletion without subscribers
- where: packages/storage/src/webStorage.ts:12 (webStorage)
- scenario: Use writeLocal or localStorageAdapter directly to save non-JSON records under transient keys while another tab deletes those records. With no adapter subscription the module never processes the deletes, so its warning set retains every historical key even when the backing store is empty.
- evidence: read
- severity: low
- fix: packages/storage/src/json.ts
- size: design
- cause: foreign-deletion pruning depends on an unrelated subscription
- confidence: sure

## DOMQuad comparison treats its component points as shared clone references
- where: packages/storage/src/cloneEqual.ts:193 (platformParts)
- scenario: Store an object with both a DOMQuad and one of its corner points as separate fields. The browser clones the quad by serializing point coordinates and reconstructing its points, so the separately stored corner clones to a different object. cloneEqual enters the quad's corner into the shared identity table and then rejects the correctly cloned standalone point.
- evidence: read
- severity: low
- size: function
- cause: serialized quad coordinates are compared as graph references
- confidence: likely

## Recent-write suppression extends past its deadline in suspended tabs
- where: packages/storage/src/recent.ts:17 (createRecent)
- scenario: A tab writes a key, then is suspended for longer than the 30-second recent-write window. A peer notification runs when the tab resumes before the expiry timer gets its turn. The key still counts as recently written, so the cache rereads the store instead of taking the notification as required after the cutoff. If that read fails with retryMs disabled, the cache discards the notification and stays stale.
- evidence: read
- severity: medium
- size: function
- cause: expiry depends on timer delivery instead of elapsed time
- confidence: sure

## Stopping a cache during an adapter callback still sends unsent records from the batch
- where: packages/storage/src/writeQueue.ts:105 (deliver)
- scenario: A batch contains writes to two keys. The first adapter call synchronously notifies application code that invokes stopWriting, such as a storage bridge reporting that ownership was revoked. The batch has been removed from the queue already, so discard cannot remove the second write. The map proceeds to call the adapter for that write after stopWriting returns.
- evidence: read
- severity: medium
- size: function
- cause: the send loop bypasses stop checks once records are taken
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
<!-- done: 13 findings, files read: 25 -->
