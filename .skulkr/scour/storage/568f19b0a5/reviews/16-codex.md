## A foreign anchor leaves subscribed caches showing records that reads consider absent
- where: packages/storage/src/urlHashAdapter.ts:103 (urlHashAdapter.subscribe)
- scenario: Open a cache on a saved fragment and navigate to an ordinary #help anchor → get and list answer empty, and a newly opened cache is empty, but the existing cache retains the old records because no removals are emitted. The subscription and direct reads should agree on the visible records.
- evidence: read
- severity: medium
- size: function
- cause: different handling of foreign fragments in reads and subscriptions
- confidence: sure

## Clone equality skips alias checks inside shared subtrees
- where: packages/storage/src/cloneEqual.ts:39 (walk)
- scenario: With leaf = { n: 1 } and shared = { leaf }, compare { shared, other: leaf } against { shared, other: { n: 1 } } → both equality variants return true even though only the first graph aliases shared.leaf and other. The stated identity rule requires false.
- evidence: read
- severity: low
- size: function
- cause: identity shortcut skips descendant correspondence
- confidence: sure

## A flush can report success for a write that stopWriting discarded
- where: packages/storage/src/writeQueue.ts:83 (flush)
- scenario: Start flushing A through a slow adapter, queue B, call flush again, and call stopWriting before A settles → discard empties the queue, then the second flush runs send and returns true on the empty queue although B never reached storage. A flush covering B should report failure.
- evidence: read
- severity: medium
- fix: packages/storage/src/writeQueue.ts, packages/storage/src/records.ts
- size: design
- cause: an empty queue conflates delivery with discard
- confidence: sure

## Concurrent close calls can disagree about whether the writes landed
- where: packages/storage/src/records.ts:208 (buildCache.close)
- scenario: Send A in a slow batch, queue a replacement A, and call close twice before the batch finishes. If storage rejects the older A but accepts the replacement, close's queue promise returns false from the older batch, while the second call returns true because the queue is empty. Both callers should get the same outcome for the shared close operation.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts, packages/storage/src/writeQueue.ts
- size: function
- cause: callers derive success from different state
- confidence: sure

## A queued close batch can write after stopWriting
- where: packages/storage/src/writeQueue.ts:174 (close)
- scenario: While A is in flight, queue B, call close, then call stopWriting before A finishes. Close has already removed B from the queue, so discard misses it and the continuation sends B after writes have been stopped. Only writes already submitted to the adapter should be able to land after stopWriting.
- evidence: read
- severity: medium
- size: function
- cause: deferred close delivery bypasses stopped state
- confidence: sure

## A delayed Web Storage event can replace the visible value with an older one
- where: packages/storage/src/webStorage.ts:83 (webStorage.subscribe handler)
- scenario: Tab B saves an older value, queuing a storage event for tab A. Before that event runs, A saves a newer value under the same key through localStorageAdapter. A's subscriber then receives the older event payload and never receives A's own write as a correction. The notification should reflect the value that actually survived or suppress the overtaken event.
- evidence: read
- severity: medium
- size: function
- cause: queued event payload used without checking current storage
- confidence: sure

## Failed read-backs with automatic retries disabled retain deleted record names indefinitely
- where: packages/storage/src/remote.ts:133 (retry)
- scenario: With retryMs false, write and delete many different records while a peer sends a delayed change for each and the adapter's reconciliation reads fail. Each failure adds its name to contested with no expiry. A later remote change can apply after the recent-write window ends and still leaves that name tracked forever unless this cache writes the same name again or closes.
- evidence: read
- severity: low
- size: function
- cause: failed reconciliation markers survive authoritative remote updates
- confidence: sure

## JSON equality disagrees with serialization for values that serialize to null by fallback
- where: packages/storage/src/json.ts:25 (sameStored)
- scenario: A browser caller stores a symbol-valued setting through the URL or Web Storage adapter, whose documented JSON fallback writes null for values without JSON text. Comparing that setting with the returned null using sameStored returns false despite it being exactly what the adapter stored.
- evidence: read
- severity: low
- size: line
- cause: equality bypasses the serializer's null fallback
- confidence: sure

## Writing over an anchor can restore records that an open cache never sees
- where: packages/storage/src/urlHashAdapter.ts:61 (writeHashMap)
- scenario: Read a saved fragment containing A, navigate to #help, and open a new cache under the same prefix. It lists no records. Set B through that cache and flush → the adapter restores A from lastRecords alongside B with replaceState, which emits no hashchange, so the cache continues to omit A even though opening another cache now returns both records. Restored keys need to reach the cache that started from the anchor.
- evidence: read
- severity: medium
- size: function
- cause: replacing the fragment silently restores keys beyond the written key
- confidence: sure

## Seeding can make the cache report that an undefined record exists
- where: packages/storage/src/records.ts:239 (heldValues.seed)
- scenario: Seed a record from an optional preference, for example cache.seed([['theme', prefs.theme]]) when the theme is unset. has('theme') returns true and entries includes the record, although get returns undefined and setting the same value removes it. Passing these entries through initial has the same effect.
- evidence: read
- severity: low
- size: function
- cause: hydration paths bypass the cache's absence representation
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

<!-- done: 10 findings, files read: 19 -->
