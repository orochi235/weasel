## Snapshot loading keeps the target clock when the saved trial had no clock
- where: packages/labkit/src/state/snapshots.ts:41 (loadedFrom)
- scenario: Save a snapshot before setting a trial clock, set the clock, and reload the snapshot. The loaded record inherits the clock from the target trial, so it retains a clock the saved trial did not have.
- evidence: read
- severity: medium
- size: line
- cause: conditional clock assignment over the target record
- confidence: sure

## A snapshot can persist with the undo stack of the state it replaced
- where: packages/labkit/src/state/snapshotActions.ts:30 (snapshotActions)
- scenario: Load a snapshot or reset a trial with a mounted serializable instrument history. The synchronous store subscriber calls ownUndoOf while the old mounted stack is still available, pairing it with the new state. The restart announcement only runs after that write. A clear or scene reload that arrives later can repair the record, but a flush before that point persists the incompatible pair.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/ownUndo.ts
- size: function
- cause: mounted undo remains visible during restart persistence
- confidence: sure

## A failed snapshot load discards parked undo
- where: packages/labkit/src/state/snapshotActions.ts:31 (snapshotActions)
- scenario: Load a snapshot whose instrument deserializer rejects an unsupported saved format while the trial's instrument history is parked. The store retains the original trial after the throw, but the history available for its next save or remount has already been dropped. Reset has the same problem if instrument initialization throws.
- evidence: read
- severity: medium
- size: function
- cause: dropping history before computing a fallible replacement
- confidence: sure

## Undo sources without stamps miss subsequent steps while their availability stays constant
- where: packages/labkit/src/state/ownUndo.ts:64 (holdOwnUndo)
- scenario: An instrument implements serialize and subscribe with the documented optional stamps omitted. It records two successive settings operations. The first flips canUndo, but the second has the same key and does not notify the undo persistence subscriber. The settings write can persist the new config before its already-applied operation is recorded, leaving the second operation missing after reload.
- evidence: read
- severity: medium
- size: design
- cause: availability used as the revision of a serializable history
- confidence: sure

## A second migrating tab can overwrite an edit made by the first tab
- where: packages/labkit/src/state/readLab.ts:168 (foldOldStorage)
- scenario: Two tabs open the same lab with a legacy document and both finish their meta check before either starts writing. One finishes migration and writes an edited trial. The other resumes its legacy body write for that trial and overwrites the edit with the version it read from the old document.
- evidence: read
- severity: high
- size: design
- cause: migration completion check and record writes have no shared exclusion
- confidence: sure

## Replacing an instrument can leave an obsolete tool selected when the new definition has no tools
- where: packages/labkit/src/state/store.ts:149 (withDeclaredTool)
- scenario: Activate a tool from an instrument's declared list, then replace the instrument with a same-name definition that omits tools. The saved activeToolId survives because the guard returns when there is no list. An empty declared list instead clears the id, even though both definitions declare no matching tool.
- evidence: read
- severity: low
- size: line
- cause: absent declarations bypass stale tool removal
- confidence: sure

## Snapshot loads share mutable state with the saved snapshot
- where: packages/labkit/src/state/snapshots.ts:35 (loadedFrom)
- scenario: Save a trial with a plain object state and load the save into two trials without a custom deserializer. Both trials and the saved snapshot now share the same state object. An instrument editing a mutable supported value such as a typed array in place changes what a later load reads from the snapshot. Config is also shared with the snapshot and passed directly to custom deserializers.
- evidence: read
- severity: medium
- size: function
- cause: load reuses the saved objects
- confidence: sure

## React can reconnect a previously closed resource
- where: packages/labkit/src/state/useOpenOnce.ts:26 (mount)
- scenario: Render a stored Lab inside React Activity, hide it long enough for effect cleanup to close the resource, then show it. The hook retains its ref and hands the reopened effect the closed lab and record cache, so persistence stays closed after reveal.
- evidence: read
- severity: medium
- size: design
- cause: deferred cleanup closes the value without invalidating the retained entry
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

<!-- done: 8 findings, files read: 17 -->
