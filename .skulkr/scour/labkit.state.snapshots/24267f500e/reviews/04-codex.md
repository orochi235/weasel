## A snapshot serializer can leave saved state linked to the live instrument
- where: packages/labkit/src/state/snapshots.ts:21 (snapshotOf)
- scenario: An instrument serializes state by returning a JSON-safe nested array it already owns. When the instrument later updates the array in place, the saved snapshot changes too. Loading should restore the array as it was when saved.
- evidence: read
- severity: medium
- size: line
- cause: serializer output bypasses the snapshot copy
- confidence: sure

## Loading shares the saved payload with the target trial
- where: packages/labkit/src/state/snapshots.ts:35 (loadedFrom)
- scenario: Load a snapshot of a JSON-safe object into two trials. An instrument that mutates its object in place now changes both trials and the stored snapshot because each load returns the same state reference. A deserializer that wraps the supplied payload without copying it has the same problem.
- evidence: read
- severity: medium
- size: function
- cause: saved payload passed through by reference
- confidence: sure

## Subsequent instrument undo steps can go unsaved
- where: packages/labkit/src/state/ownUndo.ts:35 (stepKey)
- scenario: An instrument uses the documented useTrialHistory extension with subscribe and serialize and omits the optional stamps. Its first scene edit enables Undo. Its second scene edit leaves Undo enabled and Redo disabled. If the edit only changes the instrument's history, holdOwnUndo drops the notification and persistence keeps the first edit's history.
- evidence: read
- severity: medium
- size: design
- cause: availability used as a history revision
- confidence: sure

## Writes can resurrect a parked undo stack superseded by another tab
- where: packages/labkit/src/state/ownUndo.ts:124 (ownUndoOf)
- scenario: Tab A unmounts the instrument of an open trial, parking its history. Tab B edits the same trial and saves a newer nonempty instrument history. bindLabStore leaves A's parked history intact on remote replacement with nonempty undo. Retitling the trial in A before the instrument remounts then writes the older parked history over the newer history.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts
- size: function
- cause: parked payload survives remote replacement
- confidence: sure

## Reset publishes replacement state while the instrument still has its old undo
- where: packages/labkit/src/state/snapshotActions.ts:32 (restart)
- scenario: Reset or load a snapshot in a mounted trial with a serializable instrument history. The synchronous persistence subscriber sees the replacement state before the restart listener clears the live history. If the history has no clear hook, which TrialHistorySource permits, no corrected write follows and reopening can restore old edits over the replacement state.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/ownUndo.ts, packages/labkit/src/trial/useTrialSnapshot.ts
- size: design
- cause: restart write precedes invalidation of live undo
- confidence: sure

## Replacing an instrument's codec can make previously saved snapshots unloadable
- where: packages/labkit/src/state/store.ts:104 (setInstruments)
- scenario: Save a snapshot under an instrument that stores a list as an array. Replace that instrument with a definition that encodes the same list as an object and whose decoder expects that object. The live trial is passed through the old encoder and new decoder, but the saved snapshot retains the old payload. Loading the save later calls the new decoder on the array and can throw.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/hydrate.ts
- size: function
- cause: snapshot rehydration only updates config
- confidence: sure

## Hook replacement can leave useTrialState on an obsolete config resolver
- where: packages/labkit/src/state/useTrialState.ts:31 (useTrialState)
- scenario: Replace an instrument with a definition that changes its auto answer source while leaving its stored config unchanged and supplying no state codec. setInstruments can preserve the trial object. In a consumer mounted directly under the store and trial providers, the selected record and action functions all retain identity, so the hook does not read the new answers until an unrelated render.
- evidence: read
- severity: medium
- size: line
- cause: subscription selects the stable accessor
- confidence: sure

## A concurrent legacy fold can leave another tab's newer edits overwritten
- where: packages/labkit/src/state/readLab.ts:168 (foldOldStorage)
- scenario: Two tabs open the same legacy lab and both check for meta before either writes it. Pause one tab after the check. The other finishes migrating and edits a trial. The paused tab resumes and unconditionally writes the old trial again, overwriting the edit even though meta now exists.
- evidence: read
- severity: medium
- size: design
- cause: migration check and writes are not atomic
- confidence: sure

## Legacy mixed undo steps retain session operations that cannot be rebuilt
- where: packages/labkit/src/state/savedUndo.ts:61 (isSessionStep)
- scenario: A legacy instrument history contains a batch with a persisted scene edit and a trial guide change. The batch survives filtering because only one of its operations changes guides. Restore still encounters the guide operation, for which the trial provides no rebuilder, so the persisted edit cannot reliably round-trip as an undo step.
- evidence: read
- severity: low
- size: design
- cause: filters whole entries only
- confidence: likely

## A kept React subtree reuses its closed persistence handle after being shown again
- where: packages/labkit/src/state/useOpenOnce.ts:57 (useOpenOnce)
- scenario: Put a storage-backed Lab inside a React Activity and hide it long enough to run the queued cleanup. React preserves the hook's refs and state but disconnects its effects. Showing it runs the effect again, reusing the entry and exposing the closed handle because cleanup never invalidated it.
- evidence: read
- severity: medium
- size: function
- cause: effect cleanup closes the retained entry without invalidating it
- confidence: sure

## Files read

packages/labkit/src/state/ownUndo.ts
packages/labkit/src/state/readLab.ts
packages/labkit/src/state/records.fixture.tsx
packages/labkit/src/state/savedUndo.ts
packages/labkit/src/state/snapshotActions.ts
packages/labkit/src/state/snapshots.ts
packages/labkit/src/state/store.ts
packages/labkit/src/state/trialFields.ts
packages/labkit/src/state/trialRecordActions.ts
packages/labkit/src/state/trialRestarts.ts
packages/labkit/src/state/types.ts
packages/labkit/src/state/undock.ts
packages/labkit/src/state/useOpenOnce.ts
packages/labkit/src/state/usePersistedState.ts
packages/labkit/src/state/useTrialState.ts
packages/labkit/src/state/view.ts
packages/labkit/src/state/watchTrialHistories.ts

<!-- done: 10 findings, files read: 17 -->
