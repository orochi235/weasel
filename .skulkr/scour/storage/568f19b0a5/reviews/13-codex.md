## Structured-clone comparison ignores named array properties
- where: packages/storage/src/cloneEqual.ts:37 (walk)
- scenario: An array carries an enumerable `label` property alongside its elements. Structured clone preserves that property, but two arrays with identical elements and different labels compare equal, so a label-only foreign edit can be missed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: array comparison only visits numeric indices
- confidence: sure

## Structured-clone comparison misses changes in shared references
- where: packages/storage/src/cloneEqual.ts:32 (walk)
- scenario: Two fields initially point to the same object. A foreign writer replaces one field with a separate object holding the same data. Structured clone preserves the difference in identity, but the comparison accepts both pairings, so the observer can keep the old shared reference.
- evidence: read
- severity: low
- fix:
- size: function
- cause: visited pairs do not enforce reference correspondence
- confidence: sure

## IndexedDB adapters for distinct databases can hear each other's writes
- where: packages/storage/src/indexedDb.ts:143 (createIndexedDbAdapter)
- scenario: One adapter uses database `work:archive` and store `records`, while another uses database `work` and store `archive:records`. Both channels have the same name, so a write to the first is reported to subscribers of the second even though its records never changed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ambiguous channel name encoding
- confidence: sure

## Short-lived IndexedDB adapters leave channels open
- where: packages/storage/src/indexedDb.ts:26 (lazyChannel)
- scenario: An app repeatedly creates an adapter for a document, subscribes, then unsubscribes when the document closes. Unsubscribing removes the handler but never closes its BroadcastChannel. Writes also open a channel without any teardown path.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: channel lifetime is detached from adapter and subscription lifetime
- confidence: sure

## JSON loss warnings retain deleted record keys indefinitely
- where: packages/storage/src/json.ts:36 (jsonLossWarner)
- scenario: A long-running app saves temporary records under fresh IDs with dates or binary fields and later deletes them. The page-wide warning set keeps every ID forever, so memory grows with records that no longer exist.
- evidence: read
- severity: low
- fix: packages/storage/src/webStorage.ts, packages/storage/src/urlHashAdapter.ts
- size: function
- cause: unbounded per-key warning history
- confidence: sure

## A failed subscription handoff leaves the first read permanently half-finished
- where: packages/storage/src/firstRead.ts:85 (attempt)
- scenario: A custom adapter accepts the temporary subscription but throws while starting the permanent one, for example because a connection permits only one live subscription. The read rejects after clearing `unread`, the temporary subscription leaks, and later `read()` calls report success even though the records and `whenRead()` never land.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: function
- cause: unguarded second subscription after committing read state
- confidence: sure

## Closing during a blocked first read leaves its temporary listener active
- where: packages/storage/src/firstRead.ts:74 (attempt)
- scenario: An adapter's synchronous list fails and its asynchronous retry stalls. That retry installs a temporary subscription. Closing or stopping the returned cache cancels the retry timer but keeps the subscription until the stalled list settles, so foreign changes continue accumulating in its buffer after teardown.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: function
- cause: temporary unsubscribe is local to the pending attempt
- confidence: sure

## Remote reconciliation retains every name the cache has ever written
- where: packages/storage/src/remote.ts:47 (createRemote)
- scenario: A long-lived cache creates and deletes records under fresh IDs. Both successes and failed attempts add names to `written`, which never sheds them, so memory grows with lifetime write history even when the cache is empty.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: unbounded reconciliation history
- confidence: sure

## Remote read-back retry timers survive cache teardown
- where: packages/storage/src/remote.ts:124 (retry)
- scenario: A foreign change prompts a read-back for a locally written record, and that read fails. Closing or stopping the cache before the retry fires leaves the timer retaining the cache until its deadline. A long configured delay extends that retention.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: function
- cause: retry cancellation handle is discarded
- confidence: sure

## An explicit flush can persist queued edits after the cache closes
- where: packages/storage/src/writeQueue.ts:112 (send)
- scenario: Start closing a cache with a slow write, then set another record and call `flush()` before the close resolves. The second flush waits behind the close's send. When the close marks the cache closed, the waiting send still sees the internal writable predicate as true and persists the second record. A direct flush after an already completed close can likewise send a record queued while closing.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: line
- cause: send ignores cache closure
- confidence: sure

## A read-back can overwrite a newer local write after comparing blobs
- where: packages/storage/src/remote.ts:104 (readBack)
- scenario: A foreign write for a previously written name starts a read-back. While byte comparison waits for a Blob, the local cache sets and successfully flushes a newer value for that name. When the comparison finishes unequal, there is no longer a queued or in-flight write, so the old foreign value replaces the new local value in memory.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: function
- cause: pending reconciliation is not invalidated by a local change
- confidence: sure

## Buffered first-read notifications can overwrite a newer snapshot
- where: packages/storage/src/firstRead.ts:88 (attempt)
- scenario: A delayed list on a shared memory adapter starts. A peer writes `p:x = 1`, which the temporary listener buffers. Before the snapshot is taken, another caller using the cache's own adapter writes 2. The adapter correctly suppresses its own notification. The list returns 2, but startup applies the buffered 1 afterward and opens stale.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: design
- cause: buffered events are assumed newer than the list snapshot
- confidence: sure

## A local URL write can swallow an unrelated pending hash notification
- where: packages/storage/src/urlHashAdapter.ts:55 (writeHashMap)
- scenario: A caller assigns a saved fragment to `location.hash`, then immediately uses the adapter to set a different key before the browser dispatches `hashchange`. The adapter preserves both records in the URL but advances every subscriber's snapshot, so the foreign change never reaches its cache.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: local writes reset the entire subscription baseline
- confidence: sure

## Saving a URL record can change the page path when an HTML base is present
- where: packages/storage/src/urlHashAdapter.ts:52 (writeHashMap)
- scenario: A page at `/editor` declares `<base href="/assets/">`. A set builds a fragment-only URL that the history API resolves against that base, changing the address to `/assets/#…`. A cross-origin base can instead make the write reject.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: history URL is relative to the document base
- confidence: sure

## URL fragment encoding fails to round-trip an empty string
- where: packages/storage/src/urlHash.ts:14 (decodeUrlHash)
- scenario: `encodeUrlHash('')` returns the empty string, which `decodeUrlHash` immediately treats as malformed and returns null for.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty valid Base64 is rejected before decoding
- confidence: sure

## A custom storage area can fail because unrelated localStorage access is blocked
- where: packages/storage/src/webStorage.ts:134 (writeLocal)
- scenario: A sandboxed iframe or an opaque-origin page passes a working in-memory `StorageArea`. Evaluating `typeof localStorage` invokes the restricted getter, which throws. `writeLocal` returns false and never calls the supplied area, although `readLocal` can read it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit area writes probe the global storage getter
- confidence: sure

## A throwing memory subscriber prevents later subscribers from hearing a committed write
- where: packages/storage/src/memory.ts:23 (notify)
- scenario: Two peer caches subscribe on a shared backing, with an additional earlier subscriber that throws while handling a change. The queued microtask exits on the exception, leaving the later peers stale although the write succeeded. The exception also escapes from the microtask.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscriber exceptions escape shared fanout
- confidence: sure

## IndexedDB commit order can differ from the order observers hear
- where: packages/storage/src/indexedDb.ts:171 (createIndexedDbAdapter)
- scenario: A tab commits 1 and is suspended before its transaction completion handler can announce it. A second tab commits and announces 2. When the first tab resumes, it announces 1. A third tab that has never written the key takes the delayed 1 directly and stays stale while IndexedDB holds 2.
- evidence: read
- severity: medium
- fix: packages/storage/src/remote.ts
- size: design
- cause: cross-tab announcements carry values without commit ordering
- confidence: sure

## A debounce scheduled during close remains active after teardown
- where: packages/storage/src/records.ts:207 (close)
- scenario: While a slow close flush is in flight, an edit schedules a new debounce. Closing clears the retry timer only, so the debounce still retains the closed cache until its deadline, even though its eventual callback skips sending.
- evidence: read
- severity: low
- fix: packages/storage/src/writeQueue.ts
- size: function
- cause: close cancels backoff but leaves the send timer
- confidence: sure

## A download invoked before the body exists leaks its object URL
- where: packages/storage/src/fileIO.ts:13 (downloadBlob)
- scenario: A script in the document head invokes the download before the parser creates `document.body`. Appending the link throws after creating the object URL, and execution never reaches revocation, keeping the Blob allocated for the life of the page.
- evidence: read
- severity: low
- fix:
- size: function
- cause: object URL cleanup depends on successful DOM operations
- confidence: sure

## A browser without UserActivation can leave a gestureless file pick pending
- where: packages/storage/src/fileIO.ts:35 (pickFile)
- scenario: An older browser lacks `navigator.userActivation` and blocks script-triggered file pickers outside a gesture. An automatic import attempt clicks the hidden input, but no dialog opens and no change, cancel, or return-focus event occurs. The promise, input, and listener remain pending.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing activation API is treated as permission to open
- confidence: likely

## The property-test comparator treats null and ordinary prototypes as equivalent
- where: packages/storage/src/pbt.fixture.ts:91 (same)
- scenario: Comparing an empty null-prototype dictionary with an ordinary empty object returns true. The helper is used as a strict round-trip oracle and documents checking prototypes, so a test using that input cannot see the prototype loss.
- evidence: read
- severity: low
- fix:
- size: line
- cause: null prototypes share the cross-realm plain-object exception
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

<!-- done: 22 findings, files read: 18 -->
