## Loading a snapshot publishes preview teardown while the old document is still live
- where: packages/core/src/core/scene/scene.ts:287 (loadState)
- scenario: A scene has a live pose override and an override subscriber that reads the document or opens a journal in response to the preview ending. Loading a different snapshot calls the subscriber against the old document. If the subscriber opens a journal, the load proceeds to replace the document under that journal despite the load guard.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scrollOffsets.ts, packages/core/src/core/scene/sessionHost.ts
- size: function
- cause: view cleanup outside the load's notification hold, and synchronous scroll notices
- confidence: sure

## Failed peer replay can create local undo entries while rolling back a registered op
- where: packages/core/src/core/scene/sceneRecording.ts:168 (replay)
- scenario: Register an op whose apply and revert call scene.setPose with their respective endpoints. Replay it followed by a registered op that throws. The replay unwinds the completed op, then the applied log runs the registered handler again to take back the logged inverse. That handler's scene.setPose runs in normal recording mode and can push a local undo entry for a transient pose. Failed replay should leave the local undo stack alone.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneReplay.ts, packages/core/src/core/scene/appliedLog.ts
- size: function
- cause: engine recording suppression ends before the applied log runs inverse handlers
- confidence: sure

## Failed replay can erase a restored node's scroll and preview
- where: packages/core/src/core/scene/sceneRecording.ts:169 (replay)
- scenario: A node has a live preview or scroll offset. A peer's registered op removes it via scene.remove and then throws before the op completes. The node comes back through the applied log, but its session state is already gone.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts
- size: function
- cause: the inner muted notifier flushes settled removal callbacks on a throw before the outer atomic rollback restores membership
- confidence: sure

## A suspended external journal can survive a document replacement
- where: packages/core/src/core/scene/sceneJournals.ts:193 (unclosed)
- scenario: Install an external history's active journal through setActiveJournalAccessor, edit a node, then suspend the journal so the accessor returns null. loadState accepts a replacement document even though the external journal still holds edits against the old one. Resuming it after load exposes entries for the replaced document. A suspended journal opened on scene.history blocks the same load.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/outerOps.ts, packages/core/src/core/scene/useSceneOptions.ts
- size: design
- cause: the accessor reports only the active journal and the scene tracks suspended journals only when it created their wrappers
- confidence: sure

## Legacy snapshots with null nested poses throw before the missing-composition diagnostic
- where: packages/core/src/core/scene/rigidFoldable.ts:16 (foldable)
- scenario: Load a version 2 snapshot from a scene whose custom composition permits null child poses, omitting the composition. Null is a supported serialized pose value, but localization calls the default rigid decompose on null before foldable can diagnose it. The load throws a property-access TypeError instead of naming the node and the required composition option.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/serialization.ts, packages/core/src/core/scene/worldSave.ts
- size: function
- cause: legacy localization runs before pose compatibility validation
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

<!-- done: 5 findings, files read: 14 -->
