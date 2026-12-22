## Shared subtrees can hide a difference in reference identity
- where: packages/storage/src/cloneEqual.ts:39 (walk)
- scenario: Compare { group, item } with { group, item: { id: 1 } }, where item is { id: 1 } and group is { item }. Because both sides share group, the walk skips its children and returns true even though only the left value aliases its top-level item with group.item. The documented clone comparison requires these graphs to differ.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: identity shortcut skips descendant mappings
- confidence: sure

## A link visited just before an anchor is lost to the hash adapter
- where: packages/storage/src/urlHashAdapter.ts:100 (subscribe hashchange handler)
- scenario: An existing subscriber holds record A. A script assigns a valid share fragment with record B and then assigns an anchor in the same task. Both queued hashchange handlers inspect the current anchor, so B is neither delivered nor remembered. The documented anchor behavior should retain the records from the last valid fragment, which the first event identifies in newURL.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: event reads current location instead of its destination
- confidence: sure

## A queued storage event can undo a more recent same-tab write for adapter subscribers
- where: packages/storage/src/webStorage.ts:83 (subscribe storage handler)
- scenario: A second tab removes a key while the first tab is busy, then the first tab sets that key before the queued storage event runs. A direct adapter subscriber is told the key is absent even though the first tab's newer value is already stored and produces no local storage event to repair the subscriber's view. The handler also removes the key from its clear-event bookkeeping, so a subsequent foreign clear can miss its deletion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale event payload overwrites current key bookkeeping
- confidence: sure

## Property equality misses changes to observable record key order
- where: packages/storage/src/pbt.fixture.ts:96 (same)
- scenario: An adapter accidentally reverses the keys of a generated object with distinct named keys a and b on round trip. The adapter property tests accept the read-back because same checks membership and values while ignoring order, although storage's sameStored contract explicitly treats JSON key order as observable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: own-key comparison ignores order
- confidence: sure

## A successful reconciliation leaves a redundant retry armed
- where: packages/storage/src/remote.ts:112 (readBack)
- scenario: After a local write, a peer update triggers a get that fails transiently and arms a retry. A second peer update before the timer fires triggers a get that succeeds. The success leaves the timer and contested marker in place, so the timer issues another get and extends the recent-write window despite no new local write. If that redundant get fails, polling continues after recovery.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recovery clears only the backoff delay
- confidence: sure

## A closing cache can start another write after stopWriting
- where: packages/storage/src/writeQueue.ts:174 (close)
- scenario: Start a slow flush for a, queue b, call close, and then call stopWriting while a is still in flight. Once a settles, b is sent even though writing has been stopped for good. stopWriting discards the queue, but close already moved b out of it and its continuation invokes deliver without checking stopped.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: function
- cause: captured close batch bypasses write cancellation
- confidence: sure

## Repeated close calls can disagree after a failed write is discarded
- where: packages/storage/src/records.ts:209 (close)
- scenario: A storage adapter rejects a queued write with a quota error during close. The first close returns false. The owner calls stopWriting, which discards the failed write, then calls close again. The second close awaits the same failed close promise but returns true because the queue is now empty. The write the close attempted never landed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: repeat close ignores the recorded flush result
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

<!-- done: 7 findings, files read: 19 -->
