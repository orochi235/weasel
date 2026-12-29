## A reopened Persistence provider can mount children before the new cache has read storage
- where: packages/labkit/src/state/Persistence.tsx:31 (Persistence)
- scenario: Mount under React Activity while the adapter is initially unavailable, let its retry succeed, then hide long enough for the cache to close. Make the adapter unavailable again and show the Activity. useOpenOnce opens another cache but useRead still returns the true it latched for the old cache. Children see fallback persisted values and can queue writes before the new read, potentially overwriting stored values.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/useRead.ts
- size: function
- cause: read completion is shared across cache lifetimes
- confidence: sure

## A reopened singleton can expose its initial state before the stored trial has loaded
- where: packages/labkit/src/state/SingletonExperiment.tsx:63 (SingletonExperimentProvider)
- scenario: A singleton initially opens while storage is unavailable and later loads its saved trial. Hide it under React Activity until it closes, then show it during another storage outage. useOpenOnce opens a fresh store and seeds it, but useRead carries true from the old store. Children mount against the seed, and edits they make can disappear when the stored record replaces it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/useRead.ts
- size: function
- cause: read completion is shared across store lifetimes
- confidence: sure

## Replacing an instrument leaves mounted undo steps with the old config schema
- where: packages/labkit/src/state/hydrate.ts:261 (carriedTrial)
- scenario: Edit a setting to create a live undo entry, then replace its instrument with a definition that migrates gridSize to grid.size. The current trial config moves, but withRehydratedUndo only migrates held.undo and the trial retains held.history. Undo applies a step still carrying gridSize. Saving the trial also prefers the unchanged live history over the migrated saved history. Existing steps should restore settings in the new schema.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/savedUndo.ts, packages/labkit/src/state/helpers.ts, packages/labkit/src/state/store.ts
- size: design
- cause: migrations apply only to the saved copy of history
- confidence: sure

## A synchronous record listener can persist an older value over its own newer store edit
- where: packages/labkit/src/state/bindLabStore.ts:67 (bindLabStore)
- scenario: Subscribe to opened.records and, on a local write of trial A, update trial B's title. Then use store.setState to change both titles in a single update, with A first in the trial list. The listener's nested update writes the newer B title immediately. The outer writeTrialChanges loop resumes with its earlier snapshot and overwrites B's record with the older title. A reload disagrees with the live store.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/labRecordWrites.ts
- size: design
- cause: reentrant store diffs write out of order
- confidence: sure

## Discarding an unreadable trial can delete a replacement that is open and working
- where: packages/labkit/src/state/labRecordWrites.ts:67 (deleteDiscarded)
- scenario: Open a lab whose deserializer rejects trial A, then use addTrial with the same stable ID and valid replacement state. The replacement is saved but the unreadable entry survives. Discard that entry and deleteDiscarded removes the valid trial record and its scoped values while the replacement remains in the store. It disappears on reload. Replacing an unreadable record should clear the diagnostic or otherwise protect the replacement from discard.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/trialRecordActions.ts
- size: function
- cause: unreadable diagnostics survive local replacement and are deleted by ID
- confidence: sure

## A trial reorder involving a stale trial can reopen in the opposite order
- where: packages/labkit/src/state/bindLabStore.ts:45 (writeOne)
- scenario: Start with trials A, B in stored slots 0 and 1. Swap to a definition for B whose migration rejects that trial, leaving B displayed but stale. Reorder the store to B, A with setState. The write path puts A in slot 1 and skips B, which also stays in slot 1 on disk. Reopen under a definition that can hydrate B and the ID tiebreak puts A first again. A reorder should update B's stored order while preserving its encoded state.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/labRecordWrites.ts
- size: design
- cause: the stale-state write guard also suppresses order updates
- confidence: sure

## Snapshots can appear in a different order after a late read than after a reload
- where: packages/labkit/src/state/openLabStore.ts:177 (mergeLate)
- scenario: Save a snapshot while the adapter is unreadable, then have another tab save a later snapshot before the first tab's retry succeeds. The merge places the later stored snapshot before the earlier local one in savedSnapshots. Reopening the same records sorts them oldest first, as does the remote snapshot path. The late read should expose the same ordering.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/labRecords.ts
- size: line
- cause: snapshot lists are concatenated without sorting
- confidence: sure

## A remotely repaired trial loses its undocked panels until reload
- where: packages/labkit/src/state/labRecordReads.ts:43 (remoteTrial)
- scenario: Undock a panel from an open trial, then receive a trial update that the local deserializer rejects. The trial disappears and dockingDepartedTrials removes its panels from the store, while the undock record stays intact. When the writer sends a readable version of that trial, remoteState adds it back without applying the held undock record. The panel stays docked in this tab even though reloading shows it undocked.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/undock.ts
- size: design
- cause: temporary hydration failure takes the permanent trial departure path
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
<!-- done: 8 findings, files read: 15 -->
