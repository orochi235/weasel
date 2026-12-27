## Structured-clone equality collapses fixed and resizable buffers
- where: packages/storage/src/cloneEqual.ts:111 (walk)
- scenario: Compare a fixed four-byte ArrayBuffer to a resizable four-byte ArrayBuffer with maximum length eight and the same bytes → matches, although IndexedDB preserves resizability and the reader can resize only one of the results. Views over those buffers also match.
- evidence: read
- severity: low
- fix: packages/storage/src/cloneEqual.ts
- size: line
- cause: byte-only buffer comparison
- confidence: sure

## Replaying a late first read changes the order of edits across records
- where: packages/storage/src/localWrites.ts:87 (land)
- scenario: While a first read is pending, edit A, then edit B based on A, then edit A again. The replay applies both edits to A before B, so B reads the later A value. A whole-record set to A before B also fails to reach B's replay because whole writes are skipped. RecordEdit.onto receives the complete records with earlier edits applied, as used by the prefs migration in packages/prefs/src/storeWrites.ts.
- evidence: read
- severity: medium
- fix: packages/storage/src/localWrites.ts
- size: design
- cause: replay grouped by record name and whole writes omitted from replay state
- confidence: sure

## Stopping an unread cache retains edit closures that can never run
- where: packages/storage/src/localWrites.ts:56 (createLocalWrites)
- scenario: A prefs cache keeps accepting edits while its first storage read fails, then the opener stops writing or closes it. That cancels first-read recovery but leaves every held edit closure in the still-accessible cache indefinitely. Closing the queue drops or scrubs writes without clearing this separate collection.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: function
- cause: teardown omits deferred replay state
- confidence: sure

## An edit throwing during first-read replay leaves the cache half initialized
- where: packages/storage/src/firstRead.ts:91 (land)
- scenario: A caller registers an edit whose onto function rejects an unexpected stored schema by throwing. When storage recovers, the read rejects after setting unread to false and before clearing the notice buffer or resolving whenRead. Explicit reads then report success, remote changes still go into the first-read buffer, and a flush can persist provisional values over the unread data.
- evidence: read
- severity: medium
- fix: packages/storage/src/localWrites.ts, packages/storage/src/records.ts
- size: design
- cause: read marked complete before fallible replay
- confidence: sure

## Remote reconciliation retries an explicitly absent store
- where: packages/storage/src/remote.ts:125 (readBack)
- scenario: A watched record with a recent local write receives a queued cross-tab notice after its adapter becomes unavailable and get rejects with StorageAbsentError. Every reconciliation attempt schedules another one and retains the name. The same cache suppresses automatic retries for that error during its first read and write delivery.
- evidence: read
- severity: medium
- fix: packages/storage/src/remote.ts
- size: line
- cause: reconciliation catch ignores the absence signal
- confidence: sure

## Replaying a delete can erase an unrelated URL anchor
- where: packages/storage/src/urlHashRecords.ts:102 (recordsAfter)
- scenario: The adapter knows records a and b. The browser navigates to a fragment holding only a, then to #section before either event dispatches. Deleting a over #section initially writes stale b into the URL. When the first event arrives, replay correctly produces no records but clears the URL fragment instead of restoring #section. Deleting a after the events have arrived preserves the anchor.
- evidence: read
- severity: medium
- fix: packages/storage/src/urlHashRecords.ts
- size: function
- cause: replay discards the original anchor when a provisional edit rewrote it
- confidence: sure

## URL storage reports success for reads and deletes without a window
- where: packages/storage/src/urlHashRecords.ts:56 (read)
- scenario: A server opens a record cache with urlHashAdapter. list answers an empty map and the cache becomes writable, then delete reports success for any absent key, while set rejects with StorageAbsentError. The StorageAdapter contract calls for the absence error on an unavailable substrate, so the cache should stay unread and hold writes.
- evidence: read
- severity: medium
- fix: packages/storage/src/urlHashRecords.ts, packages/storage/src/urlHashAdapter.ts
- size: function
- cause: inconsistent missing-window handling
- confidence: sure

## Web Storage retains warning keys removed by other tabs when no one subscribes
- where: packages/storage/src/webStorage.ts:70 (heard)
- scenario: A page uses localStorageAdapter directly to write Date values under distinct draft IDs, while another tab deletes expired drafts. With no subscriptions on the writing page, the warning set retains every deleted draft ID for the page lifetime even if the backing store stays small.
- evidence: read
- severity: low
- fix: packages/storage/src/json.ts
- size: function
- cause: pruning relies on a subscription listener
- confidence: sure

## Long document names bypass download filename normalization
- where: packages/storage/src/fileIO.ts:16 (savableName)
- scenario: Export a drawing whose stem is 100 ordinary CJK characters, as apps/draw/src/saveSvg.ts passes it to downloadBlob. The resulting name exceeds a 255-byte filename limit before the SVG extension, yet savableName returns it unchanged. A browser or filesystem must truncate or reject it, breaking the promised normalized filename.
- evidence: read
- severity: low
- fix: packages/storage/src/fileIO.ts
- size: function
- cause: filename normalization omits component length
- confidence: sure

## Recent-write detection can exceed its documented deadline in a suspended tab
- where: packages/storage/src/recent.ts:17 (createRecent)
- scenario: A tab is suspended for more than 30 seconds after committing a record. If its queued cross-tab notification runs before the expiration timer when it resumes, the name still counts as recently written and the cache performs a reconciliation read, even though the deadline has passed and this notice should be applied directly. If the extra read fails, the notification can be delayed further or lost with retries disabled.
- evidence: read
- severity: low
- fix: packages/storage/src/recent.ts
- size: function
- cause: timer delivery is used as the deadline check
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

<!-- done: 10 findings, files read: 25 -->
