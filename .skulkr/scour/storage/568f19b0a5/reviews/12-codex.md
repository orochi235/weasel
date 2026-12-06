# storage single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on record-cache shutdown, queue ordering, first-read handoff, and adapter notifications.

## Findings

- **An explicit flush can write after the cache closes** (existing ledger finding, partially addressed). `packages/storage/src/records.ts:184` now reports a closed cache as unwritable, but `flush` at line 198 uses the queue's internal predicate from line 136, which ignores the closed flag. A failed write left queued at shutdown can therefore be sent by a later explicit flush.
- **A write accepted during close can miss the closing batch** (existing ledger finding, still present). `packages/storage/src/records.ts:205` awaits a flush before marking the cache closed. The queue takes a snapshot at `packages/storage/src/writeQueue.ts:114`, so a write accepted after that snapshot is outside the promise that determines close's success.

No new distinct finding confirmed in this pass.
