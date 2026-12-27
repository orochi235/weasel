## File-picker guard can stay held across a fresh assistive activation
- where: packages/storage/src/fileIO.ts:57 (holdGesture)
- scenario: In a browser that omits the file-input cancel event, cancel a pick and then activate the import button again through an assistive trusted click that delivers neither pointerdown nor keydown. The prior pick holds the guard, so the fresh activation resolves null without opening a picker.
- evidence: read
- severity: low
- fix:
- size: function
- cause: guard only observes pointerdown and keydown
- confidence: likely

## Windowless URL storage opens a writable cache
- where: packages/storage/src/urlHashRecords.ts:56 (read)
- scenario: Open a cache with urlHashAdapter during server rendering. The first list succeeds with an empty map, the cache reports writable and whenRead resolves, and the first set fails later with StorageAbsentError. A delete of an absent key also succeeds. The adapter contract requires methods to signal absent storage, so the first read should leave the cache unread and hold writes.
- evidence: read
- severity: medium
- fix: packages/storage/src/urlHashAdapter.ts
- size: function
- cause: absent window is treated as empty storage on reads and some deletes
- confidence: sure

## A late first read replays interleaved edits out of order
- where: packages/storage/src/localWrites.ts:87 (land)
- scenario: While the cache is unread, edit A, edit B, then edit A with a different edit key. Make the last edit to A derive a field from B using the documented records map. Recovery replays both A edits before B, so the last A edit uses storage's old B and persists the wrong field. The replay map should include the B edit by then.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: replay groups operations by record
- confidence: sure

## Recovery replay omits whole-record writes from the edit input map
- where: packages/storage/src/localWrites.ts:88 (land)
- scenario: While unread, set a settings record to a new value, then edit a second record whose onto function derives a field from those settings. On recovery the first write is represented only by a null marker and replay proceeds with storage's old settings in the records map. The derived field is persisted from the old settings despite the preceding local write.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: whole-record markers do not replay into the shared input map
- confidence: sure

## A throwing edit leaves first-read recovery permanently half-complete
- where: packages/storage/src/firstRead.ts:91 (land)
- scenario: After an initial list failure, queue an edit whose onto callback throws when it decodes the recovered record. The later successful list flips unread to false before invoking the callback. The attempt rejects, whenRead remains pending, the first-read notification buffer keeps intercepting changes, and subsequent read calls report success without recovery. The prefs edit callback invokes the configured migration path, so replay also runs application code.
- evidence: read
- severity: medium
- fix: packages/storage/src/localWrites.ts, packages/storage/src/records.ts
- size: design
- cause: first-read state is committed before fallible replay
- confidence: sure

## Closed unread caches retain deferred edit callbacks
- where: packages/storage/src/localWrites.ts:55 (createLocalWrites)
- scenario: An unavailable store leaves a cache unread while a user makes repeated scoped preference edits. Close the cache or call stopWriting and keep it alive for memory reads as the API allows. The queued replay closures remain reachable in held, including any state they captured, because only a successful first read clears that map and teardown prevents such a read.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: function
- cause: teardown never clears the deferred edit log
- confidence: sure

## Remote read-back keeps retrying after storage reports it is absent
- where: packages/storage/src/remote.ts:127 (readBack)
- scenario: With an adapter whose backing store can detach, let a write reach storage, receive an overlapping peer notification, and have the resulting get reject with StorageAbsentError after detachment. The cache keeps creating retry timers despite the adapter contract exempting this error from automatic retries.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: remote recovery ignores the absent-storage error
- confidence: sure

## An absent write suppresses retries for unrelated transient failures in the same batch
- where: packages/storage/src/writeQueue.ts:109 (deliver)
- scenario: A server adapter routes keys to different backends. One queued key rejects with StorageAbsentError after its backend is removed and another rejects on a transient service failure. The second write stays queued with no retry timer even after its backend recovers. The absence exemption applies to the first write.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: an entry-level retry decision is applied to the whole batch
- confidence: sure

## A refused URL replay loses the records it was trying to merge
- where: packages/storage/src/urlHashRecords.ts:117 (receive)
- scenario: Navigate to a records link containing a new key, then to an anchor, and set a local key before either hashchange arrives. The initial local replaceState succeeds. The replay over the records link is then rate-limited, throwing in writeFragment. The catch discards the merged map, and the following anchor event supplies no records to replay, leaving the link's new key missing with no retry or notification.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failed replay drops the only copy of the merge input
- confidence: sure

## Structured-clone equality ignores ArrayBuffer resize limits
- where: packages/storage/src/cloneEqual.ts:110 (walk)
- scenario: Compare a fixed-length ArrayBuffer to a resizable ArrayBuffer with the same current bytes, or two resizable buffers with different maximum lengths. IndexedDB preserves that metadata. The comparer returns true, so a record cache can keep the old buffer after another writer changes its resize capability.
- evidence: read
- severity: low
- fix:
- size: function
- cause: buffer equality only checks current bytes
- confidence: sure

## A custom tag that matches a built-in tag can hide a record change
- where: packages/storage/src/cloneEqual.ts:87 (walk)
- scenario: Use a document class like the tagged Doc covered by cloneEqual's tests, with Symbol.toStringTag returning 'Date' and an enumerable title. Comparing two instances with different titles takes the Date branch because both tags are known. Their inherited Object.valueOf results are distinct so equal-title instances also compare unequal, although both clone to equal plain records. A class tagged 'RegExp' is worse: String(a) and String(b) are both '[object RegExp]', so a title change compares equal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: equal known string tags bypass verification of clone kind
- confidence: sure

## Web Storage warning state keeps deleted keys when no adapter subscription is active
- where: packages/storage/src/webStorage.ts:70 (heard)
- scenario: Use writeLocal to write Date values under successive document keys while another tab removes those records. With no live adapter subscription, the module-wide warning set never sees the deletions. Every new key adds an entry even if storage holds only one record at a time. The same issue affects a caller-supplied StorageArea whose owner removes records directly.
- evidence: read
- severity: low
- fix: packages/storage/src/json.ts
- size: design
- cause: warning-key cleanup depends on live storage-event subscribers
- confidence: sure

## Recent-write detection keeps expired names while timers are throttled
- where: packages/storage/src/recent.ts:17 (createRecent)
- scenario: A background page receives a delayed notification more than 30 seconds after its own write, before the browser runs the expiration timer. The record cache still treats the name as recent and starts a read-back, which can leave the old value visible during a transient read failure. The specified age cutoff calls for taking the notification directly at that point.
- evidence: read
- severity: low
- fix:
- size: function
- cause: expiration is checked only by timer delivery
- confidence: sure

## Fresh empty caches share a revision
- where: packages/storage/src/records.ts:304 (HeldRecords)
- scenario: Open two empty caches and use revision to recognize cache replacement, as the revision contract permits. Both revisions are zero until the first mutation, so a caller memoizing by that revision can reuse the earlier cache's result across replacement.
- evidence: read
- severity: low
- fix:
- size: line
- cause: initial revisions bypass the shared sequence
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
