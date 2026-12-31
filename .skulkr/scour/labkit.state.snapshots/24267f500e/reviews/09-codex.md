## Kept values expose the persisted undefined marker to callers
- where: packages/labkit/src/state/useKeptValues.ts:28 (useKeptValues)
- scenario: A widget calls the setter from usePersistedState<number | undefined> with undefined. The hook reads undefined back, but KeptValues.read and the updater passed to KeptValues.update receive the storage marker object. An updater that restores its default only for undefined will miss it. An updater returning undefined also deletes the record and revives the initial value in usePersistedState.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/usePersistedState.ts
- size: function
- cause: inconsistent value encoding between two accessors
- confidence: sure

## A reopened persistence provider can expose children before its new records arrive
- where: packages/labkit/src/state/useRead.ts:23 (useRead)
- scenario: Open Persistence with a delayed initial read, let it resolve, then hide and show it using React Activity. useOpenOnce closes the holder while hidden and opens a new one when shown. If the new read is delayed too, useRead still returns true from the first holder, letting children render and queue edits before the new holder has loaded the stored values.
- evidence: read
- severity: medium
- size: function
- cause: readiness state is not keyed by the opened resource
- confidence: sure

## Live undo can restore pre-migration state after an instrument update
- where: packages/labkit/src/state/store.ts:110 (setInstruments)
- scenario: Make a state edit, then replace its instrument with one whose deserializer upgrades the state and whose config migration renames a field. The current trial is converted, but its live History and the trialEditOp closures in it are carried over. Undo writes the old state and config back into the upgraded trial, and a subsequent save can pass old state to the new serializer.
- evidence: read
- severity: high
- fix: packages/labkit/src/state/hydrate.ts, packages/labkit/src/trial/trialEditOp.ts
- size: design
- cause: migration covers current state and saved config history but leaves live edit payloads and their codecs intact
- confidence: sure

## Partial auto-object edits outside Trial can pin values the hook never showed
- where: packages/labkit/src/state/useTrialState.ts:55 (useTrialState)
- scenario: Use the hook under the store and trial ID providers without a TrialWritersContext. An auto object resolver uses the trial ID to resolve the object's fields, and the caller edits just one field. The hook reads with the trial-specific asker but passes neither the resolved config nor the asker on write. The untouched siblings come from a resolver call without a trial ID or from raw config, instead of retaining the values shown.
- evidence: read
- severity: medium
- size: line
- cause: missing resolved config on the fallback setter
- confidence: sure

## A subscriber's nested write can be attributed to the wrong record holder
- where: packages/labkit/src/state/sharedRecords.ts:98 (seatsAt)
- scenario: Hold the same records twice. In A's subscriber for a local write, write a second record through B. The cache queues the nested notification until the outer notification ends, by which point B's write wrapper has restored the writer to A. A receives a local notification for B's write and B receives it as remote, reversing the contract used by bindLabStore.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: design
- cause: writer identity is scoped to the call while change delivery can be queued
- confidence: sure

## Opening an encoded lab can overwrite another legacy lab's layout
- where: packages/labkit/src/state/readLab.ts:135 (aliasedAt)
- scenario: The legacy lab a%3Ab has a layout and a theme or saves bucket, with no workspaces bucket. Open a:b first. Its record prefix includes the other lab's layout, but alias detection requires workspaces. The layout is treated as a recovered record for a:b and gets meta beside it. When a%3Ab opens, othersRecords now excludes its original layout as a:b's live record.
- evidence: read
- severity: medium
- size: function
- cause: only workspaces is recognized as evidence of the neighboring legacy lab
- confidence: sure

## Snapshot lists can disagree between tabs on which simultaneous save is first
- where: packages/labkit/src/state/snapshotActions.ts:84 (listSnapshots)
- scenario: Two tabs save a snapshot of the same trial in the same millisecond. A tab applying the other save sorts by timestamp and ID via compareSnapshotOrder, while listSnapshots sorts equal timestamps by input order. A tab with both saves in append order can return a different first snapshot than a reopened tab, which reads the records in canonical order.
- evidence: read
- severity: low
- size: line
- cause: missing ID tie-break in snapshot listing
- confidence: likely

## Closed trials retain restart metadata for the lifetime of an idle store
- where: packages/labkit/src/state/trialRestarts.ts:48 (markTrialRestart)
- scenario: Open and reset many trials, then close them all except one without resetting again. Each closed trial's ID and counters remain in the store's restart map. Closing or swapping a trial should retire its metadata immediately. A later addTrial using the same explicit ID also sees the old counters before any new restart.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/store.ts
- size: function
- cause: pruning runs during restart instead of trial removal
- confidence: sure

## A remote reset can leave stale instrument undo eligible for the next save
- where: packages/labkit/src/state/ownUndo.ts:180 (retireOwnUndo)
- scenario: Mount a serializable custom TrialHistorySource without the optional clear method in tab A. Tab B resets the trial and sends a replacement without own undo. A leaves its old source eligible for serialization. Renaming the trial in A then writes the old history alongside the reset state, so a reload can restore those obsolete steps. A local reset with the same source withholds that history.
- evidence: read
- severity: medium
- size: function
- cause: remote retirement lacks the withholding used for a local restart
- confidence: sure

## Dropping an inactive undo branch is missed by the persistence watcher
- where: packages/labkit/src/state/ownUndo.ts:44 (stepKey)
- scenario: Mount a branching History through trialHistoryOf, create an alternate future with undo and a new edit, save the trial, then drop the inactive branch with History.dropBranch. The source notifies, but both active stack tops and their availability stay the same. No write follows, so reloading without any intervening edit restores the discarded branch.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialHistoryOf.ts, packages/labkit/src/trial/trialHistory.ts
- size: design
- cause: active stack tops are used as a proxy for all saved history changes
- confidence: sure

## A late persisted-state setter can recreate a closed trial's values
- where: packages/labkit/src/state/usePersistedState.ts:72 (usePersistedState)
- scenario: A widget starts async work and captures its trial-scoped persisted setter. Close its trial while the lab stays open. Closing deletes the trial's value records, but the successful completion calls the captured setter, which treats the missing record as an uninitialized value and recreates it for the departed trial. Repeating this leaves orphan records behind.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/labRecordWrites.ts
- size: design
- cause: setter does not distinguish a first write from a write after trial deletion
- confidence: sure

## A failed snapshot config migration leaves an incompatible snapshot loadable
- where: packages/labkit/src/state/store.ts:117 (setInstruments)
- scenario: Replace an instrument with a new revision that rejects one saved snapshot's legacy config. The old snapshot stays in savedSnapshots. Loading it still passes the same-name check and supplies the old config to the new deserializer. A deserializer that accepts state independently of config lets the old config overwrite the valid upgraded trial. Opening the same record directly with the new instrument would instead list it as unreadable.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/hydrate.ts, packages/labkit/src/state/snapshotActions.ts
- size: design
- cause: failed snapshot migration is indistinguishable from unchanged config
- confidence: sure

## Files read

packages/labkit/src/state/ownUndo.ts
packages/labkit/src/state/readLab.ts
packages/labkit/src/state/records.fixture.tsx
packages/labkit/src/state/savedUndo.ts
packages/labkit/src/state/sharedRecords.ts
packages/labkit/src/state/snapshotActions.ts
packages/labkit/src/state/snapshots.ts
packages/labkit/src/state/staleTrials.ts
packages/labkit/src/state/store.ts
packages/labkit/src/state/trialFields.ts
packages/labkit/src/state/trialRecordActions.ts
packages/labkit/src/state/trialRestarts.ts
packages/labkit/src/state/types.ts
packages/labkit/src/state/undock.ts
packages/labkit/src/state/useKeptValues.ts
packages/labkit/src/state/useOpenOnce.ts
packages/labkit/src/state/usePersistedState.ts
packages/labkit/src/state/useRead.ts
packages/labkit/src/state/useTrialState.ts
packages/labkit/src/state/view.ts
packages/labkit/src/state/watchTrialHistories.ts
<!-- done: 12 findings, files read: 21 -->
