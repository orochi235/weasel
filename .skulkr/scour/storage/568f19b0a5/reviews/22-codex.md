## Structured-clone equality rejects an unchanged DOMException
- where: packages/storage/src/cloneEqual.ts:53 (walk)
- scenario: Store a DOMException from a canceled browser operation in the memory adapter and compare it with the value read back. The clone has the same name and message, but its DOMException tag falls through to object identity, so the cache reports a difference.
- evidence: read
- severity: low
- fix: packages/storage/src/cloneEqual.ts
- size: function
- cause: missing DOMException comparison
- confidence: sure

## Two file picks in one click can leave a promise pending
- where: packages/storage/src/fileIO.ts:39 (pickFile)
- scenario: A click handler calls pickFile twice before the user activation expires. Both invocations pass the activation check, but the first input consumes activation when it opens its picker. The second input never opens and receives neither change nor cancel. Once the page has observed a cancel, the focus handler also declines to settle it, leaving the promise and hidden input behind.
- evidence: read
- severity: low
- fix: packages/storage/src/fileIO.ts
- size: function
- cause: picker success inferred from a preflight activation check
- confidence: likely

## IndexedDB can report a committed write as failed
- where: packages/storage/src/indexedDb.ts:214 (createIndexedDbAdapter)
- scenario: In a browser context where BroadcastChannel exists but channel construction throws, set commits its transaction and then rejects while announcing it. A record cache treats the committed edit as failed and retries it, potentially overwriting a peer's later edit. Delete has the same ordering.
- evidence: read
- severity: low
- fix: packages/storage/src/indexedDb.ts
- size: function
- cause: post-commit notification errors escape as storage failures
- confidence: sure

## A write can vanish during the first-read subscription handoff
- where: packages/storage/src/firstRead.ts:100 (attempt)
- scenario: Another IndexedDB adapter announces a write just after the initial list transaction has read the old value. The temporary subscription receives the message and starts its asynchronous read-back, but has yet to call the temporary listener when the list completes. The first read installs a fresh subscription and unsubscribes the old one, canceling delivery of the pending change. The new listener missed that message and the cache starts stale.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: design
- cause: replacing the subscription drops notifications still in delivery
- confidence: sure

## A delayed Web Storage event can report this adapter's own write
- where: packages/storage/src/webStorage.ts:84 (webStorage)
- scenario: A peer tab writes a key, then this tab writes that key before the peer's storage event is delivered here. The event handler reads this tab's new value and calls subscribers with it as a foreign write. The adapter contract says subscribers hear other writers' changes only.
- evidence: read
- severity: medium
- fix: packages/storage/src/webStorage.ts
- size: function
- cause: current value read without tracking its writer
- confidence: sure

## An early URL hash subscriber can make a later subscriber miss a foreign key
- where: packages/storage/src/urlHashAdapter.ts:65 (writeHashMap)
- scenario: A pasted fragment changes a key. The first hash subscriber reacts by writing that key through the adapter. The write updates every subscriber's baseline before the remaining hash handlers run. Those subscribers receive neither the pasted change nor any indication that their cached value now disagrees with the fragment.
- evidence: read
- severity: medium
- fix: packages/storage/src/urlHashAdapter.ts
- size: design
- cause: reentrant writes mutate baselines during event delivery
- confidence: sure

## Flush can succeed while an older write in the same send fails again
- where: packages/storage/src/writeQueue.ts:75 (flush)
- scenario: Flush A starts a write to x. Queue a write to y and call flush B while x is in flight. If x rejects, B sends the requeued x together with y. When x rejects again and y succeeds, B resolves true even though a write B sent remains pending.
- evidence: read
- severity: medium
- fix: packages/storage/src/writeQueue.ts
- size: function
- cause: flush tracks a snapshot of queued entries instead of the writes it sends
- confidence: sure

## A flush waiter can fail after a superseding write lands
- where: packages/storage/src/writeQueue.ts:236 (add)
- scenario: x has a failed write awaiting retry while an unrelated page-leave batch is still in flight. A manual flush captures the failed x entry and waits for that batch. Editing x again replaces the failed entry. The flush sends the replacement successfully but resolves false against the detached entry. A coalesced pending entry follows the newer edit and reports success in the equivalent sequence.
- evidence: read
- severity: medium
- fix: packages/storage/src/writeQueue.ts
- size: function
- cause: retry entries and fresh entries handle supersession differently
- confidence: sure

## A delayed hash event can restore records older than a successful local write
- where: packages/storage/src/urlHashAdapter.ts:98 (subscribe)
- scenario: In one task, assign a valid external fragment holding x=1, write x=2 through the adapter, then navigate to an anchor. When the first queued hashchange runs, the live fragment is the anchor, so its handler uses the historical event URL and puts x=1 in lastRecords. The anchor event supplies no records to restore x=2. Reads at the anchor and the next adapter write now start from x=1 despite the successful write of x=2.
- evidence: read
- severity: medium
- fix: packages/storage/src/urlHashAdapter.ts
- size: function
- cause: historical event URL can replace newer remembered state
- confidence: sure

## A foreign deletion leaves the JSON loss warning latched
- where: packages/storage/src/webStorage.ts:75 (webStorage)
- scenario: Write a Date to a key in one tab, then delete the key or replace it with JSON-safe data in a peer tab. The first tab hears the storage event but never resets its loss-warning state. Its next Date write produces no warning, despite the documented reset after the key held nothing or held a value JSON keeps. Repeating this with new keys deleted by a peer also grows the warning set after the records are gone.
- evidence: read
- severity: low
- fix: packages/storage/src/webStorage.ts, packages/storage/src/json.ts
- size: function
- cause: loss-warning state only follows local mutations
- confidence: sure

## A remote batch can notify listeners of a stale value after a newer local edit
- where: packages/storage/src/remote.ts:95 (apply)
- scenario: A peer batch contains x, which the cache has queued, and y, which the cache accepts. The onOverruled listener responding to x sets y to a new value. Subscribers receive the local y edit and then the old remote y value from the outer batch even though the cache still holds the local edit.
- evidence: read
- severity: medium
- fix: packages/storage/src/remote.ts
- size: function
- cause: overruled callbacks run between applying and emitting accepted changes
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

<!-- done: 11 findings, files read: 19 -->
