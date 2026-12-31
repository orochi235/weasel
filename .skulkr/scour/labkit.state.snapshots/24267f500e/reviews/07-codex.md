## Cleaning up an aliased legacy lab can delete another lab's newly written records
- where: packages/labkit/src/state/readLab.ts:166 (foldOther)
- scenario: An interrupted first write of lab `a` left a trial with ID `layout` (a supported SingletonExperimentProvider ID) at `lk:a:trial:layout` without meta. An old version-3 document of lab `a:trial` also exists at `lk:a:trial:doc`. Reopening lab `a` migrates that document. The recursive fold only cleans up the old document, but the outer cleanup deletes every old bucket, including the recoverable trial of lab `a`, and evicts it from the cache. Cleanup should delete only keys belonging to the migrated lab.
- evidence: read
- severity: low
- size: function
- cause: duplicate cleanup bypasses key ownership checks
- confidence: sure

## A remote replacement can retain history for the state it replaced
- where: packages/labkit/src/state/ownUndo.ts:180 (retireOwnUndo)
- scenario: An instrument registers serializable undo without the optional clear callback. Another tab replaces that trial's state with a record containing no instrument undo. The former history remains mounted and ownUndoOf still serializes it on the next save. The replacement record should retire those steps.
- evidence: read
- severity: medium
- size: function
- cause: retirement depends on optional clear
- confidence: sure

## Kept-value callbacks receive the storage sentinel for undefined
- where: packages/labkit/src/state/useKeptValues.ts:35 (useKeptValues)
- scenario: A widget uses `usePersistedState<number | undefined>` and sets its value to undefined. A callback using `useKeptValues` reads the sentinel object instead of undefined. If it returns undefined from an update, that deletes the record and makes the mounted widget fall back to its initial value. Both APIs should read and write the same logical value.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/usePersistedState.ts
- size: function
- cause: accessors bypass the persisted value codec
- confidence: sure

## A persisted setter can recreate a closed trial's values
- where: packages/labkit/src/state/usePersistedState.ts:76 (usePersistedState)
- scenario: An instrument captures its trial-scoped setter in an asynchronous completion callback. The user closes the trial while another trial keeps the lab open. Closing deletes the trial's records, but the completion callback writes the value back under the departed trial's ID and it persists across reloads. The completed close should leave the trial's values deleted.
- evidence: read
- severity: medium
- size: design
- cause: setters lack trial lifetime checks
- confidence: sure

## Read readiness from an earlier mount bypasses a reopened provider's fallback
- where: packages/labkit/src/state/useRead.ts:23 (useRead)
- scenario: A Persistence provider's initial read fails and a retry succeeds. Hide it in a React Activity until its cache closes, then show it while storage is again temporarily unreadable. The new cache is still waiting for its first read, but the hook retains true in React state and mounts children over the unread cache. A child's edit can then overwrite the stored value when the read succeeds. Read readiness should belong to the new cache.
- evidence: read
- severity: medium
- size: function
- cause: readiness is not keyed to the opened resource
- confidence: sure

## Same-page labs can receive state already deserialized by the first lab
- where: packages/labkit/src/state/sharedRecords.ts:89 (heard)
- scenario: Open two labs on the same adapter and receive a trial write from another tab. The first holder receives the original nested state. A deserializer that consumes an input array in place can change that object before the second holder's copy is made, so the second deserializer receives different input and the shared cache also holds the mutated form. Each holder should hydrate from its own copy of the original record.
- evidence: read
- severity: medium
- size: function
- cause: raw record handed to the first listener
- confidence: sure

## Replacing an instrument leaves existing undo steps in its previous state shape
- where: packages/labkit/src/state/store.ts:110 (setInstruments)
- scenario: Make a trial edit with undo enabled, then replace the instrument with one whose deserializer converts its state to a new shape and whose config migration renames a field. The trial's current state converts, but the retained live history still restores the previous state and config on Undo. Its next save also passes those old historical states to the new serializer. Historical edits should convert with the trial or be retired.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/hydrate.ts
- size: design
- cause: instrument replacement migrates records without migrating live history
- confidence: sure

## Restart counters retain closed trial IDs until another restart
- where: packages/labkit/src/state/trialRestarts.ts:48 (markTrialRestart)
- scenario: Open several trials in one lab, reset each, then close all but one and leave the lab running. The maps retain every closed trial's ID and counters for the rest of the session if no further reset or load occurs. Closing should release a trial's restart bookkeeping.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/store.ts
- size: function
- cause: cleanup runs only during a later restart
- confidence: sure

## History persistence misses distinct steps with the same timestamp
- where: packages/labkit/src/state/ownUndo.ts:44 (stepKey)
- scenario: A serializable instrument history implementing the documented `undoId` and `undoStamp` hooks records two distinct steps within one millisecond while Undo is already enabled. It notifies after each step. The first write persists, but the second changes neither availability nor timestamp, and the watcher ignores the new entry ID. Reload loses the second undo step unless another write happens first.
- evidence: read
- severity: medium
- size: function
- cause: step detection ignores entry identity
- confidence: sure

## Listing snapshots for an empty trial ID lists the entire lab
- where: packages/labkit/src/state/snapshotActions.ts:83 (listSnapshots)
- scenario: A caller uses a trial with an empty string as its ID, which the public trial record and the record encoder accept. After saving a snapshot from that trial and another from a second trial, `listSnapshots('')` returns both. An explicitly supplied ID should filter its own snapshots.
- evidence: read
- severity: low
- size: line
- cause: truthiness used to test optional ID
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

<!-- done: 10 findings, files read: 21 -->
