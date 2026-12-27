## Replaying edits groups them by record and changes their cross-record order
- where: packages/storage/src/localWrites.ts:87 (land)
- scenario: While the first read is pending, edit A, edit B using A's current value, then edit A again under a different edit key. Each edit can read the other records through onto. Replay applies both A edits before B, so B uses the final A instead of the A that existed at B's edit. The same replay also skips whole-record writes, so a set of A followed by the edit of B leaves B reading the old A from storage.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: replay ordered by first occurrence of each record
- confidence: sure

## A detached cache shares mutable record values with its source
- where: packages/storage/src/records.ts:273 (detachedCopy)
- scenario: Create a cache with a record containing a nested object or Uint8Array, call detached(), then mutate the value returned by the copy's get(). The source's get() now shows the mutation even though the detached cache promises that writes cannot reach the source.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: copies entry pairs while sharing their values
- confidence: sure

## A failed retained edit leaves a first read half completed
- where: packages/storage/src/firstRead.ts:92 (land)
- scenario: After storage recovers from a failed startup read, an edit's onto callback encounters an old record shape it cannot interpret and throws. read() rejects after clearing unread, whenRead() remains pending forever, and a subsequent read() reports success without finishing the first read or scheduling the queued writes.
- evidence: read
- severity: medium
- fix: packages/storage/src/localWrites.ts, packages/storage/src/records.ts
- size: design
- cause: marks the read complete before replay succeeds
- confidence: sure

## First-read snapshots are reported as overruled foreign writes
- where: packages/storage/src/records.ts:162 (buildCache)
- scenario: Storage already holds a record before startup. The first list fails, the caller queues a replacement and registers onOverruled, then a retry lists the unchanged old record. The listener is told another writer's change was overruled even though no other writer changed it while the cache was open.
- evidence: read
- severity: medium
- fix: packages/storage/src/remote.ts
- size: function
- cause: initial hydration uses the foreign-notification path
- confidence: sure

## Remote read-backs retry indefinitely when the adapter is absent
- where: packages/storage/src/remote.ts:125 (readBack)
- scenario: A server-backed adapter reports a change while a cache write to that key is in flight, then the backing service is removed and get() rejects with StorageAbsentError. The ensuing read-back retries indefinitely even though the adapter contract says absence disables automatic retries.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: read-back catch ignores the absence sentinel
- confidence: sure

## One absent write suppresses retries of unrelated transient failures
- where: packages/storage/src/writeQueue.ts:109 (deliver)
- scenario: An adapter routes records to separate substrates. In one flush, the permanently unavailable substrate rejects one key with StorageAbsentError and the other rejects a second key temporarily. The second key remains unpersisted until further activity or an explicit flush because absence anywhere disables backoff for the whole batch.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: classifies absence per batch instead of per queued write
- confidence: sure

## URL storage silently opens as empty on the server
- where: packages/storage/src/urlHashRecords.ts:57 (read)
- scenario: Open a record cache with urlHashAdapter in a server render. get() and list() report a missing record or an empty successful read and the cache becomes writable. In the same environment set() reports StorageAbsentError. The adapter contract requires the unavailable storage to be reported on reads as well.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no-window checks disagree across operations
- confidence: sure

## Early URL edit history grows across History API navigation
- where: packages/storage/src/urlHashRecords.ts:85 (noteEarly)
- scenario: A page first reads URL storage, then repeatedly navigates to ordinary anchors through history.pushState and writes one URL record at each anchor. pushState emits no hashchange. Each write appends another retained early entry because the base is an anchor and settled never catches up.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: log retirement assumes every intervening URL change emits hashchange
- confidence: sure

## Expiration of recently written keys depends on timer delivery
- where: packages/storage/src/recent.ts:17 (createRecent)
- scenario: A background tab's timers are throttled, then an incoming storage notification is delivered after the 30-second recent-write window but before the expiry timer has run. The key is still treated as recent and the notification takes the reconciliation path instead of the documented expired path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: membership tracks a pending timeout instead of checking its deadline
- confidence: sure

## Unread cache teardown retains edit callbacks that can never run
- where: packages/storage/src/localWrites.ts:54 (createLocalWrites)
- scenario: A prefs owner queues partial edits after a failed read and calls stopWriting() or close() before storage recovers. The cache can stay in use for reads or memory-only writes, but retains the accumulated onto closures and whatever they captured. Only a successful first read clears that map, which teardown makes impossible.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: function
- cause: teardown clears the write queue without clearing the first-read replay log
- confidence: sure

## Clone equality ignores a resizable buffer's capacity
- where: packages/storage/src/cloneEqual.ts:110 (walk)
- scenario: Compare two four-byte ArrayBuffers with identical bytes, one fixed and one created with { maxByteLength: 8 }. Reading back a structured clone preserves whether the buffer can resize and its maximum length. cloneEqual and cloneEqualNow return true, so a cache can suppress a remote replacement and leave the caller with a buffer that cannot resize as stored.
- evidence: read
- severity: low
- fix:
- size: function
- cause: compares buffer bytes alone
- confidence: sure

## Storage absence from another browser realm is treated as transient
- where: packages/storage/src/absent.ts:14 (isStorageAbsent)
- scenario: Pass a same-origin iframe's storage adapter to a parent cache. A StorageAbsentError constructed by the iframe has the documented name but does not inherit from the parent's Error.prototype. The parent retries the unavailable storage instead of recognizing the sentinel.
- evidence: read
- severity: low
- fix:
- size: line
- cause: name check is gated by same-realm instanceof
- confidence: sure

## Download name sanitization leaves long document names for the browser to truncate
- where: packages/storage/src/fileIO.ts:15 (savableName)
- scenario: Save a Draw document named with 100 ordinary Japanese characters. saveSvgFile passes the title plus .svg without a length limit. savableName passes it through even though it exceeds a 255-byte filename component limit, so the final name depends on the browser and filesystem despite the documented normalization.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sanitizes characters without accounting for filename length
- confidence: likely

## Replayed edits see deleted keys as present
- where: packages/storage/src/firstRead.ts:165 (readHeard)
- scenario: While a recovering cache lists records, another tab deletes A. The read-back gets undefined, but the first-read map still has A as a key. A held edit of B whose onto callback checks records.has('A') or enumerates the records acts on a record that no longer exists. An ordinary first read after the delete would omit A.
- evidence: read
- severity: medium
- fix: packages/storage/src/localWrites.ts
- size: function
- cause: read-back and replay use tombstones in a map documented to hold existing records
- confidence: sure

## Web Storage loss warnings retain externally deleted keys without subscriptions
- where: packages/storage/src/webStorage.ts:70 (webStorage)
- scenario: One page uses the documented writeLocal helper to write successive temporary keys holding Dates, while another tab deletes each key. If the writing page has no adapter subscriptions, it never prunes its warning set. The page retains every deleted key despite the store holding none of them.
- evidence: read
- severity: low
- fix: packages/storage/src/json.ts
- size: design
- cause: loss-warning cleanup depends on unrelated subscriptions
- confidence: sure

## Picker calls without activation can hang on browsers without the activation API
- where: packages/storage/src/fileIO.ts:77 (pickFile)
- scenario: On a browser that provides file inputs but lacks navigator.userActivation, call pickFile from a timer. The guard falls through, the browser refuses the synthetic file picker click, and no change or cancel event settles the promise or removes the hidden input. The documented no-gesture path resolves null immediately.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing activation information is treated as permission to open
- confidence: likely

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

<!-- done: 16 findings, files read: 25 -->
