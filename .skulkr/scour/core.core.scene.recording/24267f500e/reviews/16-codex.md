## Clearing a preview during loadState can open a journal on the outgoing document
- where: packages/core/src/core/scene/scene.ts:287 (loadState)
- scenario: Subscribe to pose overrides and open a journal when a preview clears. Load a valid snapshot while a preview exists. The clear synchronously calls the listener after loadState has checked for open journals. The load then replaces the document underneath the newly opened journal. The load should guard the replacement against journals opened by its own callbacks.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sessionHost.ts, packages/core/src/core/scene/scrollOffsets.ts
- size: function
- cause: synchronous view notifications before document replacement
- confidence: sure

## A journal's redo can be discarded by a batch that fails
- where: packages/core/src/core/scene/sceneJournals.ts:65 (wrapJournal.dropRedo)
- scenario: Open a journal, make an edit, undo it, then call journal.dropRedo() inside a scene.batch callback that throws. The batch rolls back its edits but the journal's redo entry is gone. Like journal.undo and journal.redo, this stack change should be refused while the batch is collecting.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneJournals.ts
- size: line
- cause: missing batch guard on redo truncation
- confidence: sure

## Journal recordEntry silently drops entry options when joining a batch
- where: packages/core/src/core/scene/sceneJournals.ts:52 (wrapJournal.recordEntry)
- scenario: Inside a batch on the active journal, submit an already-applied op through journal.recordEntry with selectionBefore or an explicit coalesceKey. joinApplied accepts only the ops, so undo uses the enclosing batch's selection and the requested key never reaches the journal. If these options cannot apply inside a batch, the API should reject them explicitly.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/recorder.ts, packages/core/src/core/scene/historyFacade.ts
- size: design
- cause: joinApplied loses entry metadata
- confidence: sure

## Failed replay clears previews and scroll offsets for nodes it restores
- where: packages/core/src/core/scene/sceneRecording.ts:170 (replay)
- scenario: Give a node an active pose override or scroll offset. Replay a registered op whose apply removes that node and then throws on a second scene write. The failing op is absent from replayOps' completed-op list. The engine's muted scope flushes pending removal cleanup while the node is absent, and only then does the outer atomic log restore the node. Its previews and scroll offsets should survive the failed step.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts, packages/core/src/core/scene/notifier.ts
- size: function
- cause: deferred removal cleanup flushes before atomic rollback
- confidence: sure

## Files read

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

<!-- done: 4 findings, files read: 14 -->
