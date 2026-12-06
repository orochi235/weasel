## A malformed array entry aborts hydration of the entire lab
- where: packages/labkit/src/state/hydrate.ts:143 (hydrated)
- scenario: A caller gives createLabStore an initial document parsed from disk with a valid trial and a null entry. Hydrating null throws inside the guarded callback, then the catch dereferences null again while formatting its warning. The entire store fails to open instead of skipping the bad entry. Snapshots have the same problem. Through openLabStore, a legacy document with the same entry throws earlier when recordsOfDocument reads its ID.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/document.ts, packages/labkit/src/state/labRecords.ts
- size: function
- cause: failure reporting assumes a valid record envelope
- confidence: sure

## A provided empty trial ID is mistaken for a missing provider
- where: packages/labkit/src/state/context.tsx:65 (useTrialId)
- scenario: A caller supplies an empty string to TrialIdProvider, which accepts string IDs and stores the passed value. useTrialId throws that it is outside a provider even though the provider exists and null is the missing-context sentinel.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/useTrialState.ts
- size: line
- cause: truthiness check on a nullable string
- confidence: sure

## A partial legacy migration can look complete on the next open
- where: packages/labkit/src/state/openLabStore.ts:268 (writeConfirmed)
- scenario: An adapter silently drops a migrated trial write but accepts meta. Readback fails and the original document is retained. On the next open, readLab sees meta and trusts the partial record set, so the missing trial disappears even with its original still on disk.
- evidence: read
- severity: high
- fix:
- size: function
- cause: migration marker written before data readback succeeds
- confidence: sure

## Reading an older record set never announces its successful upgrade
- where: packages/labkit/src/state/openLabStore.ts:170 (readLab)
- scenario: Open a version-4 record set in version 5 and take an undoable step. The trial gains its version-5 undo payload, but the version-4 meta stays in place until a mode change. A version-4 tab sharing the lab receives no newer-version warning and can keep overwriting records.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/labRecordWrites.ts, packages/labkit/src/state/bindLabStore.ts
- size: design
- cause: migration version only updated in memory
- confidence: sure

## Empty trial IDs can be persisted but cannot be read back
- where: packages/labkit/src/state/labRecords.ts:51 (parseRecordName)
- scenario: Add a trial with id "". The public action accepts it, and the writer saves it under trial:. Both the next open and other tabs discard that key during parsing, so the stored trial is absent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: parser rejects an ID accepted by the record-name builder
- confidence: sure

## Remote snapshots can show up in a different menu order after reload
- where: packages/labkit/src/state/labRecordReads.ts:58 (remoteSnapshot)
- scenario: Two tabs save snapshots of the same trial. A tab with a newer snapshot already in memory then receives an earlier savedAt snapshot, for example after another tab's pending write flushes. The received snapshot is appended, and the trial menu uses that array order. Reopening sorts the same snapshots by savedAt and reverses their order.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/labRecords.ts
- size: function
- cause: live insertion and cold loading use different order rules
- confidence: sure

## Reordering trials overwrites unrelated edits from another tab
- where: packages/labkit/src/state/labRecordWrites.ts:109 (writeTrialChanges)
- scenario: In tab A, change the state of trial X and leave its write on the debounce. In tab B, reorder the trials before A flushes. B queues a complete stale copy of X despite changing only its order. If A's write lands while B is queued, the cache ignores it and B's subsequent write restores X's old state.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts, packages/labkit/src/state/labRecords.ts, packages/labkit/src/state/labRecordReads.ts
- size: design
- cause: order and independently edited trial data share a queued record
- confidence: sure

## A local store action triggered by a remote update is never persisted
- where: packages/labkit/src/state/bindLabStore.ts:47 (bindLabStore)
- scenario: Subscribe to the lab store and record a local layout change when a remotely added trial appears. The layout action runs synchronously inside store.setState and its persistence subscriber sees applyingRemote still set. The layout appears in memory but does not reach storage or other tabs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: remote suppression covers nested local writes
- confidence: sure

## Legacy layout lookup can delete a current trial from a different lab
- where: packages/labkit/src/state/openLabStore.ts:197 (foldOldStorage)
- scenario: Lab a persists a trial with the caller-supplied ID layout. Its key is lk:a:trial:layout. Opening a fresh lab named a:trial treats that key as its own old layout bucket, migrates the other lab's trial object as layout, then deletes the original key. Lab a loses the trial.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/document.ts, packages/labkit/src/state/labRecords.ts
- size: design
- cause: raw legacy keys overlap the current record namespace
- confidence: sure

## Late instrument registration leaves stored trial state in its wire format
- where: packages/labkit/src/state/hydrate.ts:128 (rehydrated)
- scenario: Open without instrument T while storage contains a T trial serialized to an array. Then register T, which expects a Set after deserialization. The existing trial's state remains an array because late hydration only processes config. The same saved trial would have state of type Set if T were supplied at open.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/store.ts
- size: design
- cause: late hydration does not deserialize previously unrecognized trial state
- confidence: sure

## A trial reset in another tab can leave the receiving tab's instrument undo active
- where: packages/labkit/src/state/labRecordReads.ts:37 (remoteTrial)
- scenario: Both tabs display the same trial with an instrument-owned undo source. One resets the trial and publishes a record without saved own undo. The receiving tab replaces the trial record but does not signal the live history to clear. The history restore hook skips absent undo, so the receiver can still undo edits from before the reset.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useRestoredHistory.ts
- size: function
- cause: absence of remote undo is treated as no history update
- confidence: sure

## Discarded unreadable trials leave their order entries allocated
- where: packages/labkit/src/state/labRecordWrites.ts:74 (deleteDiscarded)
- scenario: A long-running tab receives trials that its deserializer rejects. Each failed remote hydration sets an order entry. The user discards each unreadable trial, deleting its record but never deleting its order entry because it was already absent from the live trials array. Those IDs accumulate until the lab closes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unreadable trial deletion bypasses order cleanup
- confidence: sure

## A standalone Persistence and a Lab using the same default key miss each other's live writes
- where: packages/labkit/src/state/Persistence.tsx:27 (Persistence)
- scenario: Mount a Lab and a Persistence with the same storageKey in one page and read the same lab-scoped value in each. Each opens a separate cache over the same default adapter. A write through one cache does not reach the other because adapter subscriptions exclude writes from that adapter. The two mounted controls show different values until reopened.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/openLabStore.ts, packages/labkit/src/state/labStorage.ts
- size: design
- cause: independent caches share a self-excluding adapter
- confidence: sure

## A late legacy migration continues writing after close resolves
- where: packages/labkit/src/state/openLabStore.ts:90 (bindOpened)
- scenario: The initial read fails. A retry succeeds and starts folding an old document, with its first migration write waiting on the adapter. Call close while the write is blocked. Close flushes the cache and returns, but releasing the adapter lets the old fold write more records and delete legacy keys. Reopening after close can race with those writes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direct migration I/O is outside the close lifecycle
- confidence: sure

## Reset can persist an unmounted instrument's old undo history
- where: packages/labkit/src/state/bindLabStore.ts:28 (bindLabStore)
- scenario: Unmount an instrument's own history source while its trial stays open, so the source is parked, then reset the trial. The store write serializes the reset state with the still-parked history. The subsequent restart signal drops the parked history without emitting a write. Reloading the trial can restore the pre-reset history into the reset state.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/ownUndo.ts, packages/labkit/src/state/snapshotActions.ts
- size: design
- cause: persistence samples the parked history before restart cleanup
- confidence: sure

## A newer meta record arriving during startup can bypass the write guard
- where: packages/labkit/src/state/openLabStore.ts:81 (bindOpened)
- scenario: Another writer advances meta from version 5 to 6 after readLab snapshots the record cache and before bindLabStore subscribes. The cache accepts the notification, but the store initializes from the old snapshot and never runs remoteMode for the already-delivered change. A later mode edit writes version 5 over version 6.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts
- size: design
- cause: a subscription gap separates the opening snapshot and live updates
- confidence: sure

## Files read

packages/labkit/src/state/Persistence.tsx
packages/labkit/src/state/SingletonExperiment.tsx
packages/labkit/src/state/bindLabStore.ts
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

<!-- done: 16 findings, files read: 14 -->
