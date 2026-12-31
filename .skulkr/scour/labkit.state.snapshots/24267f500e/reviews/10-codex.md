## Migrating an aliased lab can delete another lab's live records
- where: packages/labkit/src/state/readLab.ts:166 (foldOther)
- scenario: A legacy lab named `demo:trial` has a document at `lk:demo:trial:doc`. Another lab completes migration to records under `lk:demo:` with a trial ID `workspaces`, giving it a live record at `lk:demo:trial:workspaces`. An open of `demo` whose cache was read before the other open wrote meta can detect the legacy document and fold the alias. Even though the recursive fold checks which old keys belong to the other lab, the outer cleanup deletes the full legacy key list, including that live trial.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/readLab.ts
- size: function
- cause: alias cleanup bypasses record ownership checks
- confidence: likely

## Superseded instrument history still reports steps for the current history
- where: packages/labkit/src/state/ownUndo.ts:102 (holdOwnUndo)
- scenario: Mount a replacement history for a trial before the previous history's release runs. A step from the previous history still emits the trial ID, and persistence reads the replacement's history as if it had stepped. A step queued in a microtask before replacement can do the same. Only the currently held source should report steps.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/ownUndo.ts
- size: function
- cause: notifications lack the ownership check used by release
- confidence: sure

## A replacement record without undo can leave the old history eligible for persistence
- where: packages/labkit/src/state/ownUndo.ts:180 (retireOwnUndo)
- scenario: Two tabs have the same trial open. One writes a replacement trial record without `undo.own`. The other has an instrument history that implements `serialize` and omits the optional `clear`. The old history remains eligible to save, so the next local edit writes undo for the replaced state into the replacement record.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/ownUndo.ts
- size: function
- cause: retirement only handles sources that can be cleared
- confidence: sure

## Changes to undo entries with the same stamp can be missed by persistence
- where: packages/labkit/src/state/ownUndo.ts:44 (stepKey)
- scenario: An instrument supplies the documented undo and redo IDs along with timestamps, and emits two distinct edits stamped in the same millisecond while redo is empty. The second edit changes the top ID but leaves the availability flags and stamps unchanged. The observer skips the second write, so reloading after the undo-only step can restore the first edit as the stack top.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/ownUndo.ts
- size: function
- cause: persisted step detection ignores entry identity
- confidence: sure

## A failed instrument swap can change which trials are writable
- where: packages/labkit/src/state/store.ts:113 (setInstruments)
- scenario: Swap two instrument definitions. An earlier trial fails conversion and becomes stale, then a later instrument's config defaults throw during the same swap. The store keeps the old definitions and records, but the first trial stays marked stale. Routine edits and snapshot saves for that trial are now suppressed under its still-valid definition.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/store.ts
- size: function
- cause: stale marks are changed before the instrument swap can commit
- confidence: sure

## Instrument changes leave live undo steps in the old schema
- where: packages/labkit/src/state/store.ts:109 (setInstruments)
- scenario: Make an undoable settings edit when the schema has `gridSize`, then swap to a definition that migrates it to `grid`. The trial config is migrated and saved undo is mapped, but the existing live history still has its old edit sides. Undo restores the pre-migration config into a trial using the new schema.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/store.ts, packages/labkit/src/state/hydrate.ts, packages/labkit/src/state/savedUndo.ts
- size: design
- cause: instrument rehydration maps stored undo but retains live history
- confidence: likely

## Closed trials retain restart bookkeeping until another trial restarts
- where: packages/labkit/src/state/trialRestarts.ts:48 (markTrialRestart)
- scenario: A lab opens and resets a series of trials, then closes all of them and stays mounted. The restart map still keeps every trial reset since the last pruning pass that was open on that pass, even with no trials left. Closing a restarted trial should retire its counters at departure.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/trialRestarts.ts, packages/labkit/src/state/store.ts
- size: function
- cause: cleanup runs on restart instead of trial departure
- confidence: sure

## Keeping a persisted undefined value exposes its storage sentinel to callbacks
- where: packages/labkit/src/state/useKeptValues.ts:29 (useKeptValues)
- scenario: A widget using `usePersistedState<number | undefined>` explicitly sets undefined. The paired `useKeptValues` read and updater receive the sentinel object instead of undefined. Returning undefined from the updater also deletes the record, so the widget reads its initial number instead of the explicit undefined.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/useKeptValues.ts, packages/labkit/src/state/usePersistedState.ts
- size: function
- cause: kept values bypass the persisted value codec
- confidence: sure

## Persisted state reserves a valid user object without escaping it
- where: packages/labkit/src/state/usePersistedState.ts:20 (decoded)
- scenario: A generic persisted widget stores a cloneable one-entry settings map with the literal key `@labkit/undefined` and value `true`. Its next read returns undefined in place of the map, including for functional state updates.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/usePersistedState.ts
- size: design
- cause: user data and undefined have the same encoding
- confidence: sure

## Read readiness carries over to a reopened provider
- where: packages/labkit/src/state/useRead.ts:23 (useRead)
- scenario: A Persistence provider initially opens while storage is unavailable and then completes a retry, setting the read flag. Hide it under React Activity long enough for its records to close, then show it while storage is unavailable again. The new records have not completed their first read, but the flag for the old records lets children mount and write before the new read lands.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/useRead.ts
- size: function
- cause: read completion is remembered without the readable identity
- confidence: sure

## The first holder can change a remote record before the other holders receive it
- where: packages/labkit/src/state/sharedRecords.ts:89 (heard)
- scenario: Open two labs on the same cache and receive a trial record from another tab. The first lab's deserializer normalizes the state object in place or returns it directly for later editing. That lab gets the original change value. In-place normalization runs before the second holder's copy is made, so the second lab sees data changed by the first lab instead of the remote payload.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/sharedRecords.ts
- size: line
- cause: the first recipient gets the original payload before later copies are made
- confidence: sure

## An async persisted-state setter can recreate data for a closed trial
- where: packages/labkit/src/state/usePersistedState.ts:72 (usePersistedState)
- scenario: A trial widget retains its state setter in a promise callback. Close the trial while the promise is pending, keeping the lab open. Closure deletes the widget's records, but the callback can subsequently set the same key and persist a value with no owning trial.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/usePersistedState.ts, packages/labkit/src/state/Persistence.tsx
- size: design
- cause: setter checks the captured record key without checking whether the trial still exists
- confidence: sure

## A snapshot's config migration can fail silently until load throws
- where: packages/labkit/src/state/store.ts:117 (setInstruments)
- scenario: A snapshot contains an older config that a replacement instrument's migration rejects, while an open trial already has a config the instrument can read. The snapshot is kept in the selectable saves with its old config. Load then passes that config and the old data to the new deserializer, which can throw. The same snapshot is listed as unreadable on a fresh open under the new definition.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/store.ts, packages/labkit/src/state/hydrate.ts, packages/labkit/src/state/snapshotActions.ts
- size: design
- cause: live rehydration retains a failed snapshot as an available save
- confidence: sure

## A fallback open hydrates the same mutable values it seeds into the shared cache
- where: packages/labkit/src/state/readLab.ts:324 (foldedElsewhere)
- scenario: An opener's initial cache lacks meta, then a different adapter completes the fold before the opener checks storage under the lock. The opener lists those records, seeds the shared cache, and hydrates the trial from the same nested state objects. A deserializer that takes ownership of its input, or a trial that edits hydrated state in place, changes what subsequent holders read from the shared cache without any record write or notification.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/readLab.ts
- size: line
- cause: the fallback join omits the defensive copy used by the normal join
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

<!-- done: 14 findings, files read: 21 -->
