## Concurrent migration can overwrite records after another opener publishes meta
- where: packages/labkit/src/state/readLab.ts:168 (foldOldStorage)
- scenario: Two tabs open the same legacy lab. Both check for meta before either publishes it. The first finishes migrating and the user edits or deletes a trial while the second is delayed. The second still writes the old trial record and meta directly to storage, overwriting the edit or resurrecting the trial. The second migration should preserve the already migrated lab and its subsequent edits.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/readLab.ts, packages/storage
- size: design
- cause: migration ownership checked separately from record writes
- confidence: sure

## A partially written lab with a layout bypasses orphan record recovery
- where: packages/labkit/src/state/readLab.ts:110 (foldOldStorage)
- scenario: A lab with a simple storage key writes its first trial and layout, then closes or loses the storage connection before meta lands. On reopening, the legacy layout lookup finds the new layout record at the shared key. It manufactures a legacy document with an empty trials array, so the first open shows no trials even though the trial record was recoverable by labWithoutMeta.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/readLab.ts
- size: function
- cause: shared layout key treated as proof of legacy data
- confidence: sure

## A serializable history without timestamps stops saving after its first edit
- where: packages/labkit/src/state/ownUndo.ts:59 (holdOwnUndo)
- scenario: An instrument uses the documented TrialHistorySource contract with subscribe and serialize, leaving both optional timestamp methods out. It records one settings edit and then a second edit while undo remains available and redo remains unavailable. Even when the source notifies, the key stays true:false:undefined:undefined, suppressing the save for the second step. A history-only step therefore disappears on reopen.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/ownUndo.ts, packages/labkit/src/trial/trialHistory.ts
- size: design
- cause: optional timestamps used as a mandatory change signal
- confidence: sure

## Reset and snapshot load publish the outgoing instrument history with the replacement state
- where: packages/labkit/src/state/snapshotActions.ts:30 (snapshotActions)
- scenario: A mounted trial has instrument undo entries and loads a snapshot. The synchronous binding serializes the new state together with the still-mounted old history before the restart notification invokes clear. A source may legally omit clear, in which case no follow-up write removes the history. Even a clearing source can leave stale undo on disk if its serialized data changes without changing the tracked step key. Reopening can restore obsolete undo on top of the snapshot.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/snapshotActions.ts, packages/labkit/src/state/ownUndo.ts, packages/labkit/src/trial/useTrialSnapshot.ts
- size: design
- cause: replacement serialized before invalidating mounted history
- confidence: sure

## A parked history is discarded when loading a snapshot fails
- where: packages/labkit/src/state/snapshotActions.ts:31 (snapshotActions)
- scenario: An open trial has a parked instrument history. Loading an older snapshot calls an instrument deserializer that rejects its payload. The store update throws before replacing the trial, but the history has already been dropped. The same trial remains open and its history can no longer be adopted when the instrument remounts.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/snapshotActions.ts
- size: function
- cause: undo invalidated before preparing replacement
- confidence: sure

## A throwing history serializer leaves orphaned close and restart listeners
- where: packages/labkit/src/state/ownUndo.ts:85 (holdOwnUndo)
- scenario: An open trial conditionally unmounts its own history, whose serializer throws because it cannot encode the current edit. Release installs close and restart listeners before serialization throws. No parked entry holds their cleanup callbacks, so subsequent close or restart cannot unsubscribe them. Repeating this on a long-lived store accumulates listeners.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/ownUndo.ts
- size: line
- cause: subscriptions acquired before a fallible serialization
- confidence: sure

## A persisted state setter cannot clear an optional value to undefined
- where: packages/labkit/src/state/usePersistedState.ts:60 (usePersistedState)
- scenario: A widget initializes usePersistedState<string | undefined> with a selected tab such as "overview" and later explicitly sets undefined to clear its selection. RecordCache.set treats undefined as removal, so the hook immediately returns "overview" and reload does the same. With no persistence provider, the same setter correctly returns undefined.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/usePersistedState.ts
- size: function
- cause: valid state value also used as cache deletion sentinel
- confidence: sure

## Two trial and section IDs can map to the same undocked panel
- where: packages/labkit/src/state/undock.ts:15 (panelKey)
- scenario: A consumer of createLabStore adds trials with ids "review" and "review::details", then undocks sections "details::metrics" and "metrics" respectively. Both resolve to "review::details::metrics", so the second undock replaces the first panel. Both panels should be independently addressable.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/undock.ts, packages/labkit/src/state/labRecords.ts
- size: design
- cause: unescaped delimiter in composite key
- confidence: sure

## A stored field of view at or above 180 degrees is accepted as usable
- where: packages/labkit/src/state/view.ts:76 (as3DView)
- scenario: A caller stores an orbit camera with a vertical field of view of 200 degrees, for example via a programmatic camera setting entered in degrees and converted to radians. The reader accepts it because it is positive, and the perspective tangent changes sign, flipping the projection. The stored lens field should fall back to the default as it does for other unusable values.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/view.ts
- size: line
- cause: missing upper field-of-view bound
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

<!-- done: 9 findings, files read: 17 -->
