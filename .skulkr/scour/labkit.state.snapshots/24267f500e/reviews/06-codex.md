## A serializable custom history can take steps that never trigger persistence
- where: packages/labkit/src/state/ownUndo.ts:34 (stepKey)
- scenario: An instrument uses the documented useTrialHistory API with a serializable local command stack and omits the optional stamp methods. A second undoable command changes the stack while canUndo stays true and canRedo stays false. Its subscription fires but the key stays identical. If the command did not also change the trial record, the new stack is never queued for storage and reload restores the older stack.
- evidence: read
- severity: medium
- size: design
- cause: availability used as a history revision
- confidence: sure

## Concurrent opens can both migrate the same legacy document
- where: packages/labkit/src/state/readLab.ts:168 (foldOldStorage)
- scenario: Two tabs open a legacy lab together. Both see no meta in foldedElsewhere, then independently enter the awaited body-write loop. If one finishes first and the user edits a trial before the other writes that record, the second can overwrite the edit with the legacy copy. Once one migration is published, later migration writes should leave live edits intact.
- evidence: read
- severity: medium
- size: design
- cause: non-atomic migration check and publication
- confidence: sure

## Snapshot loading exposes the saved copy to the destination trial
- where: packages/labkit/src/state/snapshots.ts:35 (loadedFrom)
- scenario: Save a trial with plain object state and load the save into two trials of the same instrument. Both get the snapshot's actual state and config objects. An instrument with mutable model data can change the first destination's model in place and publish a fresh wrapper through its setter. The other destination and the next load of the snapshot then see the mutation. A saved copy should be reusable without sharing its mutable data with any destination.
- evidence: read
- severity: medium
- size: function
- cause: shared snapshot payload references
- confidence: sure

## A serializer can leave a named snapshot sharing its source trial's data
- where: packages/labkit/src/state/snapshots.ts:21 (snapshotOf)
- scenario: An instrument serializes its model into a plain object containing its existing array of points. Saving a snapshot stores that array by reference. A subsequent model edit that pushes a point changes the earlier snapshot, even if it has never been loaded. The snapshot should own the serialized data captured at save time.
- evidence: read
- severity: medium
- size: line
- cause: serialized payload bypasses snapshot cloning
- confidence: sure

## A failed snapshot load discards the destination's parked undo
- where: packages/labkit/src/state/snapshotActions.ts:31 (snapshotActions restart)
- scenario: An instrument's history unmounts while its trial stays open and its undo is parked. Load a saved snapshot whose payload the current deserializer rejects, for example after an instrument replacement. The restart removes the parked stack before decoding throws. The trial keeps its old state, but remounting its history can no longer adopt that stack. A failed load should leave the old undo available. A reset whose initializer throws takes the same path.
- evidence: read
- severity: medium
- size: function
- cause: destructive restart before replacement preparation
- confidence: sure

## Revealing a React Activity can reconnect a closed lab store
- where: packages/labkit/src/state/useOpenOnce.ts:57 (useOpenOnce)
- scenario: Mount a stored Lab in a React Activity, hide it through a microtask, then reveal it. Hiding runs the effect cleanup and closes the opened store. React preserves the refs and state, so revealing reuses the same entry and returns the closed records, with storage synchronization detached. The visible lab needs an open binding. The render-created resource in useCloseOnUnmount has the same lifetime mismatch.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/useOpenOnce.ts, packages/labkit/src/lab/Lab.tsx
- size: design
- cause: retained entry survives resource disposal
- confidence: sure

## Undocking for a trial that already closed leaves an orphan panel record
- where: packages/labkit/src/state/store.ts:78 (createLabStore undockPanel)
- scenario: Close a trial and then invoke the public undockPanel action with the id held by an earlier callback. The action writes a panel for that id with no matching trial. The departure middleware sees no later departure for that id, so the entry stays in the store and can persist. Undocking a section should require a live owning trial.
- evidence: read
- severity: low
- size: line
- cause: missing trial existence check
- confidence: sure

## Replacing an instrument can publish old state under an incompatible new serializer
- where: packages/labkit/src/state/store.ts:107 (createLabStore setInstruments)
- scenario: Replace an instrument with a new definition whose deserialize rejects the old shape. rehydratedTrial keeps the old trial, but the store publishes the new definition and serializer. Rendering sees the old shape under the new definition, and the next trial write can throw when its new serializer reads fields of the new shape. The store should keep the definition and state compatible when adoption fails.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/store.ts, packages/labkit/src/state/hydrate.ts
- size: design
- cause: definition switch commits despite failed state conversion
- confidence: sure

## Meta recovery mistakes a current layout record for a legacy lab
- where: packages/labkit/src/state/readLab.ts:117 (foldOldStorage)
- scenario: A first write for storage key "demo" writes a trial and layout, then fails to write meta. The next open has both body records. Its legacy read finds the layout at the shared key and constructs a legacy document with zero trials, bypassing labWithoutMeta and returning an empty trial list. Recovery should join the surviving current trial and layout records together.
- evidence: read
- severity: medium
- size: function
- cause: ambiguous layout key takes precedence over current body records
- confidence: sure

## Parked undo can overwrite newer undo received from another tab
- where: packages/labkit/src/state/ownUndo.ts:124 (ownUndoOf)
- scenario: A trial stays open after its instrument history unmounts and parks stack A. Another tab writes the trial with stack B. bindLabStore drops parked undo only when the incoming trial has no own undo, so A remains parked. Before the instrument remounts, retitling the trial serializes A instead of the B on the incoming record. This writes the stale stack back to both tabs.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/bindLabStore.ts, packages/labkit/src/state/ownUndo.ts
- size: function
- cause: parked undo takes precedence after remote replacement
- confidence: sure

## Restart can persist a mounted history from before the restart
- where: packages/labkit/src/state/snapshotActions.ts:30 (snapshotActions restart)
- scenario: A custom source implements serialize and restore but omits the optional clear method. Loading a snapshot drops the parked history, then the store synchronously saves the new trial with the still-mounted old history. The restart listener cannot clear that source, so no replacement save removes the old stack. Reload can restore pre-restart operations over the loaded state despite the action's fresh-undo contract.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/snapshotActions.ts, packages/labkit/src/state/ownUndo.ts, packages/labkit/src/trial/trialHistory.ts
- size: design
- cause: restart invalidates parked history only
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

<!-- done: 11 findings, files read: 17 -->
