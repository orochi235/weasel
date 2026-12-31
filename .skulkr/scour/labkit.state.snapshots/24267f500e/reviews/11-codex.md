## A remote replacement leaves a non-clearable instrument history eligible for saving

- where: packages/labkit/src/state/ownUndo.ts:180 (retireOwnUndo)
- scenario: Two labs share a trial. One replaces the trial with a record that has no instrument undo while the other holds a serializable history with no optional clear method. The receiving lab keeps serializing the old history over the new state on its next edit. It should withhold that history, as it does for the same source on a local Reset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: remote retirement lacks the restart withholding path
- confidence: sure

## Kept values expose the undefined sentinel and delete records when an update returns undefined

- where: packages/labkit/src/state/useKeptValues.ts:28 (useKeptValues)
- scenario: A widget uses usePersistedState<number | undefined> with initial value 1 and sets it to undefined. The corresponding kept-values reader and updater receive the sentinel object in place of undefined. An updater returning undefined deletes the key and makes the widget display 1 again. Both APIs should read and write the same logical value.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/usePersistedState.ts
- size: function
- cause: kept-value operations bypass the persisted-value codec
- confidence: sure

## Dropping an instrument undo branch leaves it in the persisted history

- where: packages/labkit/src/state/ownUndo.ts:44 (stepKey)
- scenario: An instrument hands over a branching History through trialHistoryOf. The user deletes an inactive branch with History.dropBranch. History notifies its subscribers, but both active stack tops and their stamps stay the same, so the lab never saves the deletion. Reloading without an intervening trial edit brings back the deleted branch.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/trialHistory.ts, packages/labkit/src/trial/trialHistoryOf.ts
- size: design
- cause: active stack tops stand in for all serialized history changes
- confidence: sure

## A second opener can write into a legacy fold before storage confirms it

- where: packages/labkit/src/state/readLab.ts:281 (foldOldStorageNow)
- scenario: Open two labs on the same adapter and key during a legacy migration. While the first opener is awaiting adapter writes, the second sees the seeded meta in the shared cache and takes the normal writable opening path. It can edit and flush the same trial record while the first fold is still writing its legacy version. Depending on which write finishes last, the new edit can be overwritten or the fold can fail confirmation and stop persistence for both holders. Both openers should wait for the same migration outcome before writing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cache publishes the completion marker before the fold completes
- confidence: sure

## A shared holder's synchronous response to a remote change is misclassified as remote

- where: packages/labkit/src/state/sharedRecords.ts:98 (seatsAt)
- scenario: A lab subscriber changes a trial title in response to an external adapter's update. The storage cache queues that nested notification until the external notification finishes. The holder's write scope is gone when the queued local notification is dispatched, so sharedRecords broadcasts it with origin local to all holders. The other labs ignore it in bindLabStore and keep the older title, although the cache and storage receive the new one.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts
- size: design
- cause: ownership inferred at notification delivery instead of at write time
- confidence: sure

## Replacing an instrument preserves live undo operations built for the old definition

- where: packages/labkit/src/state/store.ts:110 (setInstruments)
- scenario: An undo-enabled instrument records an edit with a Set in its state. A new definition of the same instrument decodes the old serialized data into a different live shape, such as an array. setInstruments converts the current trial state but preserves its live history. Undo still runs the old op with its captured old codec and old state, putting a Set back under the new definition or throwing when the old codec copies the new state for Redo. The history should be converted or retired along with the replaced state.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/hydrate.ts
- size: design
- cause: definition replacement migrates state while retaining old live operations
- confidence: sure

## A late storage read stays marked complete after an Activity reopen

- where: packages/labkit/src/state/useRead.ts:23 (useRead)
- scenario: A Persistence or SingletonExperimentProvider inside Activity starts with storage unavailable, then finishes a late read. Hide the Activity until useOpenOnce closes the cache, then show it while storage is unavailable again. The new unopened-on-storage cache inherits the previous cache's read flag, so the provider mounts its children with provisional values and their writes can replace values on disk once the second read lands. The fallback should remain visible until the new cache finishes reading.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: read completion is stored without the identity of the opened resource
- confidence: sure

## A retained persisted-state setter can bring back a closed trial's values

- where: packages/labkit/src/state/usePersistedState.ts:76 (usePersistedState)
- scenario: A trial widget starts async work and its completion calls its persisted-state setter. The user closes the trial before completion, so the lab deletes the trial-scoped keys. The setter still holds the lab's live cache and recreates the deleted record. Trial-scoped writes should stop when their owning trial closes.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/context.ts
- size: function
- cause: captured setter can write a record after its owning trial is deleted
- confidence: sure

## Undo restoration skips the decoder for an undefined serialized state

- where: packages/labkit/src/state/savedUndo.ts:96 (withEditStates)
- scenario: An instrument with array state serializes an empty array as undefined and deserializes undefined as an empty array. Record an undoable edit from empty to populated, save and reload, then undo. The current populated state restores normally, but the edit's previous state is never passed to the decoder, so undo writes undefined where the instrument expects an empty array.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: undefined serialized data is conflated with an unmapped live state
- confidence: sure

## Filtering snapshots by an empty trial id returns every trial's snapshots

- where: packages/labkit/src/state/snapshotActions.ts:83 (listSnapshots)
- scenario: A consumer uses an empty-string trial id, a case exercised by useTrialState.test.tsx. With snapshots of that trial and a second trial, listSnapshots('') returns both sets. Only omission of the argument should select every trial.
- evidence: read
- severity: low
- fix:
- size: line
- cause: truthiness check on an optional string id
- confidence: sure

## The standalone trial state hook seeds partial auto writes without the trial's answers

- where: packages/labkit/src/state/useTrialState.ts:56 (useTrialState)
- scenario: Under LabStoreProvider and TrialIdProvider without TrialWritersContext, an instrument reads an auto object resolved for that trial through the hook, then sets one field of the object. The fallback setter omits the resolved config. applyConfigWrite instead seeds from the unasked store schema, which can give different values or throw when the resolver requires a trial id. Pinning should preserve the other fields of the object that the hook showed.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resolved config omitted from the direct store writer
- confidence: sure

## A failed instrument replacement can change persistence eligibility under the old definitions

- where: packages/labkit/src/state/store.ts:113 (setInstruments)
- scenario: Replace two instrument definitions together. The first new decoder rejects its trial, adding a stale mark. The second definition's default-config factory throws while filling its trial's defaults. The replacement aborts before installing either definition, but the first trial is now marked stale under its still-valid old definition. Its edits stop persisting and saving a snapshot is refused. An aborted replacement should leave both trials' persistence eligibility intact.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale marks are mutated before the replacement can commit
- confidence: sure

## Kept-value updates report success after their cache has closed

- where: packages/labkit/src/state/useKeptValues.ts:35 (useKeptValues)
- scenario: A lab-scoped widget retains its kept-values handle for async work, then the last provider using the cache unmounts. The held cache can still read the cached record. update runs the callback and returns true after calling set on that closed holder, even though the write is refused. The result should indicate that the value was never replaced.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/sharedRecords.ts
- size: design
- cause: retained cache exposes reads after close without a write result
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

<!-- done: 13 findings, files read: 21 -->
