## Labs sharing a cache ignore each other's edits
- where: packages/labkit/src/state/bindLabStore.ts:79 (bindLabStore)
- scenario: Open the same lab twice with the same adapter on one page, then add a trial in the first store. Both opens share a record cache, which emits the write as local. The second store ignores it and can keep rendering stale trials indefinitely.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/labStorage.ts, packages/labkit/src/state/openLabStore.ts
- size: design
- cause: cache-wide origin used as writer identity
- confidence: sure

## Migration rewrites can overwrite edits made during late hydration
- where: packages/labkit/src/state/bindLabStore.ts:125 (writeAtBinding)
- scenario: Storage recovers with a version-4 record set. A store subscriber sees the restored trial and changes its title. Binding writes that edit via the since diff, then queues the pre-edit migration copy under the same key. Reload restores the old title even though the current store shows the new one.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/openLabStore.ts
- size: function
- cause: stale rewrite runs after the subscriber diff
- confidence: sure

## Reopening during the last close can load stale records
- where: packages/labkit/src/state/labStorage.ts:54 (holdRecords)
- scenario: After editing a trial, unmount the lab and immediately mount the same key with an asynchronous adapter whose write is still pending. The last holder removes the shared entry before its close finishes flushing. The new holder can read the previous record. On adapters that only notify other adapter instances, the old cache's eventual write does not repair the newly opened store.
- evidence: read
- severity: medium
- size: function
- cause: shared entry removed before final flush settles
- confidence: sure

## Closing during a failed initial read reports success while dropping trial edits
- where: packages/labkit/src/state/openLabStore.ts:99 (bindOpened)
- scenario: The adapter's initial list fails temporarily. The caller adds a trial to the returned store and closes before a retry succeeds. The store has never bound its writes, so the empty record queue can report a successful close even though the trial was never queued or stored.
- evidence: read
- severity: medium
- size: function
- cause: close checks the record queue but misses edits in the unbound store
- confidence: sure

## Encoded lab keys can claim another lab's legacy layout
- where: packages/labkit/src/state/labRecords.ts:36 (labPrefix)
- scenario: An older installation stored a layout for the literal lab key `Lab%20A` at `lk:Lab%20A:layout`. Open a new lab named `Lab A` on the same adapter. Its encoded prefix loads that legacy key and the no-meta recovery path treats the foreign layout as its own. Once it stamps meta, opening `Lab%20A` skips the old layout as another lab's live record.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/readLab.ts
- size: design
- cause: encoded record namespace overlaps raw legacy bucket keys
- confidence: sure

## A remote trial with a missing order can jump on reload
- where: packages/labkit/src/state/labRecordReads.ts:42 (remoteTrial)
- scenario: Another writer updates an existing trial record without an order, as a legacy record can be shaped. The live reader preserves that trial's previous position. Opening the same records from scratch sorts the missing order after all finite orders. Both readers should agree on the resulting order.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/labRecords.ts
- size: function
- cause: different order fallback for live and initial reads
- confidence: sure

## Files read
packages/labkit/src/state/Persistence.tsx
packages/labkit/src/state/SingletonExperiment.tsx
packages/labkit/src/state/bindLabStore.ts
packages/labkit/src/state/cloneTrialState.ts
packages/labkit/src/state/context.tsx
packages/labkit/src/state/document.ts
packages/labkit/src/state/helpers.ts
packages/labkit/src/state/hydrate.ts
packages/labkit/src/state/index.ts
packages/labkit/src/state/instrumentHooks.ts
packages/labkit/src/state/labRecordReads.ts
packages/labkit/src/state/labRecordWrites.ts
packages/labkit/src/state/labRecords.ts
packages/labkit/src/state/labStorage.ts
packages/labkit/src/state/openLabStore.ts
<!-- done: 6 findings, files read: 15 -->
