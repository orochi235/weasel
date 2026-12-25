## A failed peer replay leaves earlier adapter writes applied
- where: packages/core/src/core/scene/sceneReplay.ts:29 (replayOps)
- scenario: Replay a registered external op that changes a value in the history adapter, followed by a kit op that references a missing node. The second op throws and the scene's applied log rolls back logged writes, while the first op's adapter value stays changed. Replay promises an all-or-nothing step.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts
- size: design
- cause: forward replay bypasses inverse steps for external ops
- confidence: sure

## Journal applyOps escapes an enclosing scene batch
- where: packages/core/src/core/scene/sceneJournals.ts:24 (wrapJournal.applyOps)
- scenario: Open a journal, then call its applyOps with an op that sets a node pose inside scene.batch. Throw after applyOps returns. The journal already holds its own entry and the pose remains changed because env.applying treats that journal entry as owning the writes. A batch promises to revert its edits and record nothing on failure.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/historyFacade.ts, packages/core/src/core/scene/sceneRecording.ts
- size: design
- cause: journal writes bypass the collecting batch
- confidence: sure

## Sending an unlocked node backward can throw because its sibling is locked
- where: packages/core/src/core/scene/sceneMutators.ts:76 (sceneMutators.setChildOrder)
- scenario: With siblings [A, B] and only B locked, send A backward. The reorder op asks for [B, A]. The adapter tries scene.reorder(B, 0) and hits the lock guard, although moving A to index 1 produces the requested order without editing B.
- evidence: read
- severity: medium
- size: function
- cause: prefix-first realization moves untouched locked siblings
- confidence: sure

## A failed nested applyBatch leaves a stale pre-edit layout pose
- where: packages/core/src/core/scene/recorder.ts:147 (joinBatch)
- scenario: In scene.batch, run an applyBatch that translates a root container without resizing it, moves one of its children, then throws. Catch the error and move the child again. The failed translation rolls back, but its temporary container pose was saved when the first child move marked the parent. The second child move keeps that stale before-pose, so the layout handler sees a translation the batch never made.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/arrivalWindow.ts
- size: function
- cause: arrival rollback snapshot omits the before-pose map
- confidence: likely

## A failed joined applyBatch can strand external writes from a successful inner applyBatch
- where: packages/core/src/core/scene/recorder.ts:145 (joinBatch)
- scenario: Inside scene.batch, apply an op that calls scene.applyBatch to update an adapter-owned value, followed by an op that throws. Catch the error in the batch callback so the batch can continue. The innermost applyBatch saved the adapter inverse in collecting.outer. The failing join unwinds only its local outer array and truncates collecting.ops, so the value stays changed with no undo entry for it.
- evidence: read
- severity: medium
- size: function
- cause: joined rollback does not checkpoint the shared external inverse list
- confidence: sure

## An untracked subedit can put an already-applied op in its surrounding batch's history
- where: packages/core/src/core/scene/recorder.ts:275 (joinApplied)
- scenario: Inside scene.batch, open an untracked block that updates a consumer-owned value and calls scene.history.recordEntry with its already-applied op. joinApplied checks collecting alone and adds the op to the batch. Undo then changes the value even though writes inside untracked are supposed to stay out of the surrounding entry.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/historyFacade.ts, packages/core/src/core/scene/sceneJournals.ts
- size: function
- cause: already-applied recording bypasses the untracked guard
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
