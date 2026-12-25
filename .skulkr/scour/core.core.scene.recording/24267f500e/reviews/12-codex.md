## Peer replay leaves external writes behind if a later op throws
- where: packages/core/src/core/scene/sceneReplay.ts:29 (replayOps)
- scenario: Replay a registered outer op that updates application state through the history adapter, followed by a kit op targeting a node missing on the receiving scene. The second op throws, but the first stays applied. The replay wrapper can roll back logged scene writes, and this loop never inverts completed outer ops. The peer step should leave both states as they were.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts
- size: function
- cause: replay bypasses the history engine's completed-op rollback
- confidence: sure

## A joined op that writes to both the document and application state loses its external undo
- where: packages/core/src/core/scene/recorder.ts:138 (joinBatch)
- scenario: Inside scene.batch, call scene.applyBatch with an op that updates a node and updates a consumer-maintained value, with an inverse that restores both. Because the node edit appended a kit op, the join drops the outer op altogether. Undo or a later exception restores the node but leaves the consumer value changed.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/outerOps.ts
- size: design
- cause: the presence of captured kit writes is treated as proof that all effects were captured
- confidence: sure

## Resuming a scene journal opened under an external journal always uses the wrong history
- where: packages/core/src/core/scene/sceneJournals.ts:152 (resume)
- scenario: Supply an active journal from a separate History using setActiveJournalAccessor. Open a child with scene.history.beginJournal, suspend it, then call scene.history.resumeJournal(child). The wrapper unwraps the child but passes it to the scene's engine. The history engine rejects it as belonging to another history even though its enclosing journal remains active.
- evidence: read
- severity: medium
- fix: packages/history/src/journal.ts
- size: design
- cause: journal ownership is discarded when selecting the resume target
- confidence: sure

## History subscribers see an empty document during a successful loadState
- where: packages/core/src/core/scene/scene.ts:284 (loadState)
- scenario: Subscribe via scene.history.subscribe after making an undoable edit, then load a nonempty snapshot. Clearing history synchronously calls that subscriber after the old nodes have been removed and before replacement nodes are constructed. A subscriber that rebuilds a document view on history changes reads an empty graph and gets no further history notice once construction finishes.
- evidence: read
- severity: medium
- size: function
- cause: history clear publishes during document replacement
- confidence: sure

## Reflow callbacks run before the batch reaches history and can write without triggering layout
- where: packages/core/src/core/scene/recorder.ts:215 (batch)
- scenario: An onReflow subscriber reads undo depth and inserts a child into a laid-out container after the batch has settled its arrivals. The current batch is absent from history, and the insert executes while the batch driver is still open but its arrival window is closed. The added child joins the entry without being arranged. The callback should see the completed entry and a subsequent insert should get its own layout settle.
- evidence: read
- severity: medium
- size: function
- cause: reflow is emitted between arrival settlement and batch completion
- confidence: sure

## A caught untracked failure leaves phantom layout changes in the enclosing batch
- where: packages/core/src/core/scene/recorder.ts:259 (untracked)
- scenario: Inside a batch, try an untracked move into a laid-out container, throw, and catch the error in the batch callback. The log restores the moved node, but the enclosing arrivals window still lists the container as changed. Its handler can reflow or refuse the remaining batch because of a change that was rolled back.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/arrivalWindow.ts
- size: function
- cause: a nested untracked rollback restores document writes without restoring the arrival window
- confidence: sure

## Cancelling a journal mid-batch can overwrite a write the batch later records
- where: packages/core/src/core/scene/sceneJournals.ts:66 (cancel)
- scenario: Change a node from A to B in a journal. In scene.batch, change it from B to C and then cancel the journal. Cancel restores A because the B-to-C edit is still collecting. On exit the batch records B-to-C on the parent stack although the document holds A. Journal cancellation should be refused during the batch or coordinated with its pending writes.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/historyFacade.ts, packages/core/src/core/scene/sceneRecording.ts
- size: function
- cause: journal replay can run while a batch is collecting changes
- confidence: sure

## recordEntry can enlist an untracked change in an enclosing batch
- where: packages/core/src/core/scene/recorder.ts:274 (joinApplied)
- scenario: In a batch, run an untracked update and pass its already-applied op to scene.history.recordEntry from inside the untracked callback. joinApplied only checks whether a batch is collecting, so the untracked op enters the batch and undo reverses it. The recording API should refuse this call during untracked execution, as history.apply does.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/historyFacade.ts, packages/core/src/core/scene/sceneJournals.ts
- size: function
- cause: recordEntry bypasses the untracked guard
- confidence: sure

## Updating cyclic plain data can overflow the stack before the edit runs
- where: packages/core/src/core/scene/sameValue.ts:11 (sameValue)
- scenario: A headless scene stores a consumer model whose plain data object has a parent back-reference, which the scene's ownership helper can freeze safely. Updating it with a newly built equivalent graph descends through the back-reference on both objects repeatedly and throws RangeError. The live edit should finish, either recognizing equality or treating the new reference as changed.
- evidence: read
- severity: low
- size: function
- cause: recursive structural comparison has no cycle handling
- confidence: sure

## Journal applyOps escapes the enclosing scene batch and survives its rollback
- where: packages/core/src/core/scene/sceneJournals.ts:27 (applyOps)
- scenario: With a scene-owned journal active, call journal.applyOps from scene.batch to move one node, then throw from the batch callback. The journal applies and records its entry immediately. The inner atomic log reports that its writes have an entry and keeps them out of the enclosing rollback, leaving the node moved and the journal entry undoable after the batch fails. The operation should join the batch and roll back with it, or be rejected before it writes.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/historyFacade.ts, packages/core/src/core/scene/sceneRecording.ts
- size: function
- cause: wrapped journal applies always use their own recording boundary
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

<!-- done: 9 findings, files read: 15 -->
