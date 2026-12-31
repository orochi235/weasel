## A failed replay of an inverse add cannot restore the receiver's node
- where: packages/core/src/core/scene/replayPreimage.ts:130 (createReplayPreimage)
- scenario: A peer replays the serialized undo of an insertion followed by an op that throws. The receiver had since edited or moved the inserted node. The inverse add deletes it, then rollback reapplies the sender's original add payload, losing the receiver's data, function fields and position.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/appliedLog.ts, packages/core/src/core/scene/kitOps.ts
- size: design
- cause: inverse add has no live removal preimage
- confidence: sure

## Removal rollback duplicates a child reparented under another removed node
- where: packages/core/src/core/scene/replayPreimage.ts:64 (liveRemoval)
- scenario: The sender deletes a group and a separate root leaf in one removeMany. On the receiver the leaf is already inside that group. Replay accepts the deletion, but a later refusing op rolls it back. The group's live clone already lists the leaf and the sender's detached list also causes rollback to insert the leaf into that same child list, so traversal emits it twice.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: receiver child lists paired with sender detached roots
- confidence: sure

## Wrapped journals drop their nested journal subscription API
- where: packages/core/src/core/scene/sceneJournals.ts:42 (wrapJournal)
- scenario: A host subscribes to journal.observeJournal to follow child edit sessions. It works on a raw history journal. The same optional subscription on a journal opened through scene.history is undefined, so the host misses child opens, suspends and resumes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: raw observeJournal omitted from wrapper
- confidence: sure

## Bare registered ops can swallow edits made by history observers
- where: packages/core/src/core/scene/sceneRecording.ts:105 (createListenerGate.deliver)
- scenario: A host registers a reversible app op and calls scene.recordOp outside a batch. A scene.history.observe listener responds to the push with scene.update on a different node. The bare recorder path still has runningOp set when the observer runs, so that update is treated as an internal write of the app op. It gets no undo entry and the app op's inverse has no way to undo it.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts
- size: function
- cause: listener gate does not bracket the bare recorder push
- confidence: sure

## Queued history deliveries can overtake the notice that caused them
- where: packages/core/src/core/scene/sceneRecording.ts:105 (createListenerGate.deliver)
- scenario: Two history observers are registered. During a scene.applyBatch push, both notices queue. The first observer responds with a bare scene.update. The gate delivers the new push immediately to the second observer before that observer receives the original push. A peer forwarding from the second observer then replays edits out of order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gate accepts immediate delivery while draining
- confidence: sure

## An applyBatch called from a replayed op can push a local undo entry
- where: packages/core/src/core/scene/sceneRecording.ts:269 (createSceneRecording.applyBatch)
- scenario: A registered extension's apply handler delegates a scene change to scene.applyBatch with a normal adapter-backed setData op. A peer replays that registered op. The nested applyBatch sees engine mode and no collecting batch, then outer.apply pushes to the local engine or journal. The receiver reports a history push that a sync observer can echo. If a subsequent peer op throws, the nested entry also survives the failed replay.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/outerOps.ts, packages/core/src/core/scene/recorder.ts
- size: design
- cause: nested applyBatch routes to a history stack during engine replay
- confidence: sure

## Files read

packages/core/src/core/scene/renderOrder.ts
packages/core/src/core/scene/renderRank.ts
packages/core/src/core/scene/replayPreimage.ts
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
<!-- done: 6 findings, files read: 14 -->
