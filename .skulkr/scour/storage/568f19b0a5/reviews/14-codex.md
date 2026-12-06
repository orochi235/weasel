## Structured-clone equality drops changes to custom array properties
- where: packages/storage/src/cloneEqual.ts:37 (walk)
- scenario: A peer changes an array record with the same indexed elements from an enumerable `label` of "draft" to "final" → structured clone preserves the label, but the cache compares only indices and keeps "draft".
- evidence: read
- severity: medium
- fix:
- size: function
- cause: index-only array comparison
- confidence: sure

## Structured-clone equality drops changes to shared references
- where: packages/storage/src/cloneEqual.ts:33 (walk)
- scenario: A peer replaces `{left: child, right: child}` with two independent objects with the same fields → the cache suppresses the change and still returns a record where left and right are the same object. Structured clone preserves reference identity within the graph.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pair tracking without one-to-one object correspondence
- confidence: sure

## Closing a cache leaves a hung initial read subscribed
- where: packages/storage/src/firstRead.ts:71 (attempt)
- scenario: An initially failed cache retries against a blocked IndexedDB open, then the owner closes it → the temporary subscriber survives close and keeps appending peer changes to its buffer for as long as the list remains pending.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: design
- cause: temporary unsubscribe is local to the suspended attempt
- confidence: sure

## A failed subscription handoff permanently strands whenRead
- where: packages/storage/src/firstRead.ts:85 (attempt)
- scenario: A custom adapter can list and open one feed but rejects a second simultaneous subscription → the handoff throws with the temporary feed still live. On a retry after an initial list failure, subsequent read calls answer true while whenRead remains pending and the records were never taken.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: function
- cause: unprotected second subscription after marking the read complete
- confidence: sure

## IndexedDB broadcasts collide for distinct database and store names
- where: packages/storage/src/indexedDb.ts:143 (createIndexedDbAdapter)
- scenario: Subscribe to database "app:alice", store "records", and write through database "app", store "alice:records" → the first database's subscriber hears a write to the second because both use the same channel name.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unescaped delimiter between namespace components
- confidence: sure

## IndexedDB can reject a write after it has committed
- where: packages/storage/src/indexedDb.ts:171 (createIndexedDbAdapter)
- scenario: The database transaction commits but broadcasting fails, for example when the document becomes inactive before the transaction's completion and the channel constructor throws → the set rejects and the cache treats committed data as pending to be written again. Delete has the same problem.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: notification errors escape the committed write
- confidence: likely

## A throwing memory subscriber prevents delivery to healthy peers
- where: packages/storage/src/memory.ts:23 (createMemoryAdapter)
- scenario: Two memory subscribers listen to the same backing map and the first throws when notified → the second never hears the change because both callbacks run in one microtask. Browser event dispatch on the other adapters isolates listeners.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unguarded callback in shared dispatch loop
- confidence: sure

## JSON loss warnings retain an unbounded history of deleted keys
- where: packages/storage/src/json.ts:36 (jsonLossWarner)
- scenario: A long-running session writes lossy values, such as dates, under new record IDs and later deletes those records → each key lives forever in the module-wide warning sets even when the underlying store is empty.
- evidence: read
- severity: low
- fix:
- size: function
- cause: permanent per-key warning history
- confidence: sure

## A blocked localStorage getter breaks writes to a caller-supplied store
- where: packages/storage/src/webStorage.ts:134 (writeLocal)
- scenario: In an opaque-origin sandbox where accessing localStorage throws, pass an available custom StorageArea backed by a Map → writeLocal returns false without calling it, although readLocal can read from it successfully.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: localStorage identity check invokes a throwing getter
- confidence: sure

## Writing the hash can silently hide a pasted link's changes
- where: packages/storage/src/urlHashAdapter.ts:55 (writeHashMap)
- scenario: A script replaces the fragment with a valid shared link changing record A, then sets unrelated record B through the adapter in the same turn → the adapter merges A into the URL but advances all subscriber snapshots before hashchange fires. An open cache never hears that A changed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: own write acknowledges unreported foreign changes
- confidence: sure

## Writes can start after the cache has finished closing
- where: packages/storage/src/writeQueue.ts:112 (send)
- scenario: Start close with a slow write, queue another value, and call flush while close is awaiting its batch → the second flush attaches to that batch. Close marks the cache closed first, but send checks only writable, whose internal predicate excludes the closed flag, so the second batch can write afterward.
- evidence: read
- severity: high
- fix: packages/storage/src/records.ts
- size: function
- cause: batch eligibility omits close state
- confidence: sure

## Close can persist edits made after it started
- where: packages/storage/src/records.ts:202 (close)
- scenario: Close starts while a write is already in flight, then a caller sets a second value before that write finishes → close's deferred send takes the new edit too. The same edit is excluded when close starts with no flight because the queue snapshot is taken immediately.
- evidence: read
- severity: medium
- fix: packages/storage/src/writeQueue.ts
- size: design
- cause: no closing state or close-time queue boundary
- confidence: sure

## Closed and stopped caches accumulate writes they will never send
- where: packages/storage/src/records.ts:192 (buildCache)
- scenario: A consumer calls stopWriting and keeps using the cache in memory, adding and deleting distinct records → each deletion leaves a tombstone in the write queue forever even when the cache itself is empty. The same happens with writes made after close.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: permanent write disable does not gate enqueuing
- confidence: sure

## Page-leave flush can persist an older value over the latest one
- where: packages/storage/src/writeQueue.ts:78 (flush)
- scenario: A server-backed adapter takes longer to commit its first request than its second. Flush value 1, queue value 2, and hide the page before 1 lands → the urgent send commits 2 first and the earlier request later overwrites it with 1. StorageAdapter does not require ordered commits.
- evidence: read
- severity: high
- fix: packages/storage/src/types.ts
- size: design
- cause: urgent parallel writes assume commit ordering
- confidence: sure

## A slow reconciliation read can undo a subsequent successful local write
- where: packages/storage/src/remote.ts:101 (readBack)
- scenario: A peer notification starts a read-back of B and the adapter delays its response. Set and flush C before the read returns → pending is now false and settled never invalidated the read, so B replaces C in the cache while storage keeps C.
- evidence: read
- severity: high
- fix:
- size: function
- cause: stale-read guard sees only present ownership
- confidence: sure

## The remote tracker retains every locally written name forever
- where: packages/storage/src/remote.ts:112 (settled)
- scenario: A long-running editor creates and deletes many uniquely named records and successfully flushes both operations → written retains the name of each deleted record for the cache's lifetime, even when storage and the cache are empty.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: lifetime history used to detect delayed notifications
- confidence: sure

## Remote read retries survive cache teardown
- where: packages/storage/src/remote.ts:124 (retry)
- scenario: A reconciliation read fails and schedules a retry, then the cache closes or stops writing → the timer still retains the remote and its cache state until it fires, potentially much later with a custom backoff. Bursts of failed reads can each leave a timer because no cancellation handle is kept.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: design
- cause: untracked per-failure timers
- confidence: sure

## An out-of-date failed reconciliation schedules another read after recovery
- where: packages/storage/src/remote.ts:97 (readBack)
- scenario: Two peer notifications start reads for the same name. The second succeeds with the current value before the first rejects → the superseded failure still marks the name contested and schedules another read. With retry disabled the obsolete contest is retained until another local write.
- evidence: read
- severity: low
- fix:
- size: function
- cause: failure path does not check whether the read was overtaken
- confidence: sure

## Hash encoding cannot round-trip an empty string
- where: packages/storage/src/urlHash.ts:14 (decodeUrlHash)
- scenario: Call decodeUrlHash(encodeUrlHash('')) → the encoder returns valid empty base64 and the decoder returns null instead of the original empty string.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty base64 treated as malformed
- confidence: sure

## Distinct typed-array views can compare as the same stored value
- where: packages/storage/src/cloneEqual.ts:72 (walk)
- scenario: A peer changes a one-byte view over a larger image buffer to a same-byte view at a different offset → the cache keeps the original view. Structured clone preserves the byte offset and backing buffer, both of which callers can read.
- evidence: read
- severity: low
- fix:
- size: function
- cause: comparison ignores view metadata and backing bytes
- confidence: sure

## A valid JSON object with non-string entries is accepted as a record fragment
- where: packages/storage/src/urlHashAdapter.ts:24 (parseHashMap)
- scenario: Navigate from a saved record fragment to an encoded JSON fragment owned by another feature, such as {"page":2} → its non-string entry is ignored and subscribers receive deletes for all saved records. The documented foreign-fragment behavior leaves those records alone.
- evidence: read
- severity: low
- fix:
- size: line
- cause: silently skips entries outside the fragment format
- confidence: sure

## A file pick can wait forever when gesture detection is unavailable
- where: packages/storage/src/fileIO.ts:35 (pickFile)
- scenario: Call pickFile from an asynchronous command in a browser or embedded webview without navigator.userActivation → the guard allows the click, the browser suppresses the picker for lack of activation, and no focus, change or cancel event need arrive. The promise and hidden input remain live instead of resolving null as documented.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the programmatic click has no failure signal
- confidence: sure

## A failed download setup can leak its object URL
- where: packages/storage/src/fileIO.ts:13 (downloadBlob)
- scenario: Call downloadBlob from a script in the document head before the body exists → creating the object URL succeeds, appending the anchor throws, and the revocation timer is never installed. The Blob stays retained until unload.
- evidence: read
- severity: low
- fix:
- size: function
- cause: object URL allocated before fallible setup without cleanup
- confidence: sure

## Closing a cache cannot dispose its private IndexedDB adapter
- where: packages/storage/src/indexedDb.ts:99 (createIndexedDbAdapter)
- scenario: A document host creates an adapter for each opened database and closes each record cache on exit → cache close removes the subscription only. The database retains its open connection and handlers, and the adapter offers no close operation to release them while the page stays open.
- evidence: read
- severity: medium
- fix: packages/storage/src/types.ts
- size: design
- cause: persistent connection without an adapter lifecycle
- confidence: sure

## Session storage ignores changes from same-tab peer frames
- where: packages/storage/src/webStorage.ts:103 (sessionStorageAdapter)
- scenario: A same-origin iframe and its parent open a cache on the same sessionStorage prefix. The iframe writes → the browser can dispatch a storage event to the parent, but the session adapter has no subscription and the parent's open cache stays stale.
- evidence: read
- severity: low
- fix:
- size: line
- cause: assumes session storage has no other writer because it is tab-scoped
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
<!-- done: 25 findings, files read: 18 -->
