## A bare registered op can create separate undo entries for its own scene writes
- where: packages/core/src/core/scene/recorder.ts:242 (record)
- scenario: With no edit pass installed, register a custom operation whose apply changes a node through setData and whose revert restores the original data through setData. Calling recordOp on it enters own mode, but records() still returns true and collecting is null. The nested kit write pushes its own history entry, then the custom operation pushes another. One logical edit consumes two undo steps.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/editMode.ts
- size: function
- cause: own mode leaves nested mutations recording
- confidence: sure

## A caught nested applyBatch failure leaves auxiliary writes outside history
- where: packages/core/src/core/scene/recorder.ts:147 (joinBatch)
- scenario: Inside scene.batch, apply an op that calls applyBatch to change an auxiliary model, then throws. Catch the error in the batch callback and make a valid scene edit. The inner join already appended its external op to into.outer. The failed enclosing join truncates into.ops and unwinds only its local outer array. The auxiliary change survives and the committed batch has no op to undo it.
- evidence: read
- severity: medium
- size: function
- cause: missing rollback boundary for nested external ops
- confidence: sure

## Layout caused by untracked writes can enter the enclosing batch's undo entry
- where: packages/core/src/core/scene/recorder.ts:257 (untracked)
- scenario: In a batch, use untracked to add a child to an auto-layout group. The outer batch already owns the arrival window, so untracked leaves the child's arrival pending. The outer batch settles it after untracked mode has ended and records the arrangement poses. Undo leaves the untracked child in place but reverses its arrangement and any sibling shifts. The documented untracked behavior includes the resulting arrangement.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/arrivalWindow.ts
- size: design
- cause: shared arrival window loses edit tracking mode
- confidence: sure

## A caught untracked failure can still trigger layout in the outer edit
- where: packages/core/src/core/scene/recorder.ts:257 (untracked)
- scenario: Inside a batch, start an untracked block that resizes a layout group and then throws. Catch the error and finish the batch. The applied log restores the original size, but the group's pending layout change remains in the enclosing arrival window. An arrival handler can arrange or reject the batch based on that rolled-back resize.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/arrivalWindow.ts
- size: function
- cause: rollback leaves pending arrivals and change notes
- confidence: sure

## Journal recordEntry can put an untracked write into an enclosing undo step
- where: packages/core/src/core/scene/sceneJournals.ts:31 (recordEntry)
- scenario: Open a journal and start a scene batch. Inside scene.untracked, apply an auxiliary op and hand it to the active journal's recordEntry. The wrapper joins it to the batch because joinApplied only checks for a collector. Undo then reverses the write made inside untracked. The recording call should be refused consistently with journal.applyOps.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/historyFacade.ts, packages/core/src/core/scene/recorder.ts
- size: function
- cause: already-applied recording bypasses the untracked guard
- confidence: sure

## A failed replay leaves earlier adapter-only effects applied
- where: packages/core/src/core/scene/sceneReplay.ts:29 (replayOps)
- scenario: Replay an entry whose first op was rebuilt through the outer registry and updates an auxiliary adapter model, followed by a kit op targeting a node missing on the receiving scene. The second op throws and the atomic log takes back scene writes, but the first op is absent from that log and never inverted. The documented all-or-nothing replay leaves the auxiliary model changed.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts
- size: function
- cause: replay bypasses rollback for ops outside the scene log
- confidence: sure

## Journal applyOps can survive failure of the enclosing scene batch
- where: packages/core/src/core/scene/sceneJournals.ts:25 (applyOps)
- scenario: Begin a scene journal, then call journal.applyOps with a pose edit inside scene.batch and throw from the batch callback. The journal wrapper runs the raw engine and records the pose separately. Its atomic scope owns the entry, so the outer batch does not receive the pose write in its rollback log. Both the pose and the journal entry survive the failed scene batch.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/historyFacade.ts, packages/core/src/core/scene/sceneRecording.ts
- size: function
- cause: journal apply bypasses the outer batch collector
- confidence: sure

## History subscribers can observe an empty document during loadState
- where: packages/core/src/core/scene/scene.ts:283 (loadState)
- scenario: With undo history and a populated replacement snapshot, subscribe to scene.history and read scene.roots in the callback. loadState resets the live document and then clears history, which synchronously notifies the history subscribers before the replacement nodes are constructed. A callback rebuilding from the scene at that point sees zero nodes, and there is no second history notification when the replacement is ready.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/historyFacade.ts
- size: function
- cause: history publishes midway through document replacement
- confidence: sure

## The scene cannot resume a journal it opened under an accessor-provided journal
- where: packages/core/src/core/scene/sceneJournals.ts:151 (resume)
- scenario: Install an active journal from a separate history using setActiveJournalAccessor, open a child with scene.history.beginJournal, and suspend the child. Calling scene.history.resumeJournal(child) sends its raw journal to the scene's engine. The engine rejects it as belonging to another history, although the scene opened and still tracks it.
- evidence: read
- severity: medium
- fix: packages/history/src/journal.ts
- size: design
- cause: resume always routes through the scene's engine
- confidence: sure

## Layout writes through an editing session lose their layout origin
- where: packages/core/src/core/scene/sceneMutators.ts:63 (sceneMutators)
- scenario: Build the normal scene-backed adapter over a createEditingSession result, subscribe to document.onPoseWrite, and invoke setLayoutPose through the adapter. Only the document object is registered in layoutWriters, so the session falls back to ordinary setPose and the listener receives a call or ops origin instead of layout.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/layoutWriters.ts, packages/core/src/core/scene/editingSession.ts
- size: function
- cause: layout writer lookup keys on the document object only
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

<!-- done: 10 findings, files read: 15 -->
