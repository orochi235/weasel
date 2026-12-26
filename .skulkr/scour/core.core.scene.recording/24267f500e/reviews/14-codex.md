## Loading a snapshot exposes the old document with cleared previews
- where: packages/core/src/core/scene/scene.ts:287 (loadState)
- scenario: A canvas subscribes to scroll or pose overrides and loads a different snapshot while a container is scrolled or a node is previewed. Clearing the overlays calls the subscriber synchronously while the old nodes and history are still live. If that callback opens a journal, it passes the already-completed load guard and the journal survives the reset with entries against the replaced document. The view-state notifications should come after the replacement is complete.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sessionHost.ts, packages/core/src/core/scene/scrollOffsets.ts
- size: function
- cause: view state cleared outside the load transaction
- confidence: sure

## Failed peer replay can overwrite a receiver's newer field value
- where: packages/core/src/core/scene/sceneReplay.ts:40 (replayOps)
- scenario: A sender updates node A's data from “draft” to “ready” and moves a second node in one batch. The receiver has independently changed A's data to “reviewed” and removed the second node. Replaying the data op writes “ready”; the move throws for the missing node. Both the explicit inverse and the applied log use the sender's “draft” from the wire payload, so the receiver ends at “draft” after the failed replay. It should retain “reviewed”.
- evidence: read
- severity: high
- fix: packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/appliedLog.ts, packages/core/src/core/scene/opTable.ts, packages/core/src/core/scene/kitOps.ts
- size: design
- cause: rollback uses sender preimages
- confidence: sure

## Cache invalidation retains removed nodes until the next paint-order read
- where: packages/core/src/core/scene/renderOrder.ts:47 (invalidate)
- scenario: A host reads renderOrderNodes for a populated scene, closes the canvas, then loads an empty document into the retained scene. The stale cache still strongly holds the removed nodes and their data through its node array and any built layer buckets. A headless scene can stay in this state indefinitely because no renderer comes back to clear the cache. Invalidation should release these references immediately.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/renderOrder.ts
- size: function
- cause: stale cache reset is deferred until a read
- confidence: sure

## Generated initial IDs can collide with explicit IDs later in the same list
- where: packages/core/src/core/scene/scene.ts:213 (buildScene)
- scenario: Initialize a scene with a new id-less mark followed by an imported mark named n0, using a counter starting at n0 as in the history persistence tests. The first mark claims n0 and the import then throws an ID collision. Initial construction knows both specs and should reserve the imported ID before giving the new mark a fresh one.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneEdits.ts, packages/core/src/core/scene/treeEdits.ts
- size: function
- cause: the allocator only checks live nodes and restored history
- confidence: sure

## Rolling back a replay can record a new local history entry
- where: packages/core/src/core/scene/sceneRecording.ts:170 (replay)
- scenario: Register a custom op whose apply and revert call scene.update to change a label between two values. Replay that op followed by an op that fails for a missing node. The explicit unwind runs the custom revert under engine mode and logs it. The applied log then compensates that revert by calling the custom apply again after engineDriven has left its mode. Its scene.update now pushes a local history entry during rollback. A rejected peer step should leave local undo and redo intact.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/appliedLog.ts, packages/core/src/core/scene/recorder.ts, packages/core/src/core/scene/sceneReplay.ts
- size: design
- cause: rollback runs after recording suppression ends
- confidence: sure

## Journal recordEntry ignores explicit entry options inside a scene batch
- where: packages/core/src/core/scene/sceneJournals.ts:52 (wrapJournal.recordEntry)
- scenario: A journal-backed editor migrates its already-applied edit path into scene.batch and still passes the pre-edit selection through recordEntry's selectionBefore option. The active journal joins the ops into the batch and silently drops the options, so undo restores the selection captured when the batch opened. The same call outside the batch restores the explicit selection. The batched call also discards an explicit coalesceKey and coalesceByOpKeys.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/historyFacade.ts, packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/recorder.ts
- size: design
- cause: batch join takes only ops
- confidence: sure

## Peer reparenting can leave the receiver's old child list unreported
- where: packages/core/src/core/scene/sceneRecording.ts:170 (replay)
- scenario: Both peers have groups P, Q, and R. The receiver has already moved child C from P to Q when it receives the sender's P-to-R move for C. Fresh replay checks the destination and accepts the move, and the store detaches C from its live parent Q. The touch feed marks P and R from the incoming payload, so readers watching childrenVersion(Q) miss C leaving Q. The replay should either refuse the divergent source parent or report the actual edit.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/staleReplay.ts, packages/core/src/core/scene/kitOps.ts, packages/core/src/core/scene/sceneTouches.ts
- size: function
- cause: peer move validates only its destination and reports its sender's source
- confidence: sure

## Legacy nullable poses throw before the missing-composition diagnostic
- where: packages/core/src/core/scene/scene.ts:338 (loadScene)
- scenario: Load a version 2 snapshot from a scene whose custom pose type uses null for a group with no position, without passing its original composition. Snapshot validation explicitly accepts null poses. The default decompose attempts to read the group's rotation from null before foldable can diagnose the missing composition. The equivalent version 3 snapshot produces the intended error telling the caller to pass its composition. loadState has the same ordering.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/serialization.ts, packages/core/src/core/scene/rigidFoldable.ts
- size: function
- cause: legacy localization runs before the default composition checks its inputs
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

<!-- done: 8 findings, files read: 14 -->
