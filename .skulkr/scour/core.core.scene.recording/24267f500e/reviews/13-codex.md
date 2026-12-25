## A failed joined operation leaves successful nested external writes applied
- where: packages/core/src/core/scene/recorder.ts:145 (joinBatch)
- scenario: In scene.batch, apply an op that calls scene.applyBatch with an adapter-only counter increment, then throws. Catch that failure inside the batch and make a normal scene edit. The nested join already appended its inverse source to collecting.outer. The failing join truncates the recorded ops but unwinds only its local outer list, so the increment survives the failed call and has no undo entry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rollback marks the recorded list but omits the shared external-op list
- confidence: sure

## An idle edit pass disables coalescing for bare registered ops
- where: packages/core/src/core/scene/recorder.ts:239 (record)
- scenario: Set coalesceWindowMs and register a color-setting op with an absolute revert and a stable coalesceKey. Install a pass that returns null. Two bare recordOp calls inside the window now run through implicit batches with no entry key, creating two undo steps. Removing the idle pass makes the same calls merge.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/registeredOp.ts
- size: function
- cause: implicit batching drops the registered coalescing key
- confidence: sure

## Adapter-only applyBatch entries do not notify scene subscribers
- where: packages/core/src/core/scene/sceneRecording.ts:176 (applyBatch)
- scenario: Subscribe through scene.subscribe in a UI that reads scene.canUndo(), and apply a reversible adapter-only op through scene.applyBatch. The history receives an undo entry, but no scene mutator calls notify, so the UI can keep showing Undo disabled. The same op through scene.history.applyOps explicitly notifies.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/outerOps.ts
- size: function
- cause: the apply path relies on scene writes to publish history changes
- confidence: sure

## Journal apply inside a scene batch commits edits that survive batch failure
- where: packages/core/src/core/scene/sceneJournals.ts:24 (applyOps)
- scenario: Open a journal through scene.history.beginJournal. In scene.batch, call journal.applyOps with a pose-changing op and then throw. The journal wrapper opens an engine-owned atomic step that records immediately, so the parent batch's rollback never sees that pose write. The journal still contains the entry and the pose remains changed.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/historyFacade.ts, packages/core/src/core/scene/recorder.ts
- size: design
- cause: journal application bypasses the open batch collector
- confidence: sure

## A failed peer replay leaves earlier adapter-only operations applied
- where: packages/core/src/core/scene/sceneReplay.ts:29 (replayOps)
- scenario: Register an external operation that changes a setting through the history adapter. Replay a saved list that first changes that setting and then moves a node absent on this peer. The move throws, but the first op did not enter the scene's applied log and the replay loop never inverts it. The caller receives a failed replay with the setting already changed.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/recorder.ts
- size: design
- cause: replay bypasses whole-op unwind and rolls back only scene writes
- confidence: sure

## A caught untracked failure still schedules layout in the enclosing batch
- where: packages/core/src/core/scene/recorder.ts:259 (untracked)
- scenario: In scene.batch, run untracked, move a child of a laid-out container with setPose, and throw. Catch the error in the batch. The child's pose is restored, but the parent's layout-change marker remains in the enclosing arrival window. At batch close the installed arrival handler is invoked for that parent and can apply a reflow or refuse the entire batch, even though the only edit that touched the parent was rolled back.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: untracked rollback restores scene writes without restoring the enclosing arrival mark
- confidence: sure

## Files read

packages/core/src/core/scene/recorder.ts
packages/core/src/core/scene/registeredOp.ts
packages/core/src/core/scene/renderOrder.ts
packages/core/src/core/scene/renderRank.ts
packages/core/src/core/scene/rigidFoldable.ts
packages/core/src/core/scene/sameValue.ts
packages/core/src/core/scene/scene.ts
packages/core/src/core/scene/sceneChanges.ts
packages/core/src/core/scene/sceneEdits.ts
packages/core/src/core/scene/sceneJournals.ts
packages/core/src/core/scene/sceneMutators.ts
packages/core/src/core/scene/scenePoseAdapter.ts
packages/core/src/core/scene/sceneRecording.ts
packages/core/src/core/scene/sceneRegistry.ts
packages/core/src/core/scene/sceneReplay.ts

<!-- done: 6 findings, files read: 15 -->
