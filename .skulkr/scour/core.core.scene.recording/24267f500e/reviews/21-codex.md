## Rolling back a peer removal can duplicate a child
- where: packages/core/src/core/scene/replayPreimage.ts:64 (liveRemoval)
- scenario: A peer removes two root groups A and B together. The receiver has already moved B under A. The removal checks accept the batch because both nodes are going. If a later op fails, rollback restores A with B in its copied children and attaches B to A again using the copied detached entry. B then appears twice in the tree and render walk. Rollback should restore the receiver's tree with B listed once.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: detached roots copied from the sender instead of derived from the receiver's removed set
- confidence: sure

## History observers can receive steps in reverse order
- where: packages/core/src/core/scene/sceneRecording.ts:82 (createListenerGate)
- scenario: Register two history observers. On an undo notice, the first observer makes a new scene edit. The gate drains with open equal to zero while the second observer's undo notice is still queued, so the second observer receives the new push before the undo. A peer forwarding those steps can apply them in the wrong order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reentrant delivery bypasses the drain queue
- confidence: sure

## External replay inverses run before later scene writes are undone
- where: packages/core/src/core/scene/sceneReplay.ts:42 (replayOps)
- scenario: An adapter op increments an external total by a node's current width, and its inverse subtracts that width. The replay runs that op at width 10, then a kit pose update sets width 20, then a third op refuses. The external inverse subtracts 20 before the scene log restores width 10, leaving the total 10 below its starting value. The inverse should run after the later pose update is taken back.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/appliedLog.ts, packages/core/src/core/scene/sceneRecording.ts
- size: design
- cause: separate rollback logs unwind in groups instead of reverse apply order
- confidence: sure

## Scene journal handles drop child-journal lifecycle subscriptions
- where: packages/core/src/core/scene/sceneJournals.ts:42 (wrapJournal)
- scenario: A consumer calls the declared optional `observeJournal` on a handle returned by `scene.history.beginJournal` and then begins, suspends, or resumes a child journal. The method is absent on the scene handle, so the listener never runs, although the underlying history journal implements and emits those notices.
- evidence: read
- severity: low
- fix:
- size: function
- cause: wrapper omits the child-journal observer
- confidence: sure

## Failed peer removal invalidates live node incarnation tokens
- where: packages/core/src/core/scene/replayPreimage.ts:69 (liveRemoval)
- scenario: Start a paint edit that captures a node's incarnation, as in packages/editing/src/actions/edit/paintRun.ts. A peer replay removes that node, then fails on a later op. Rollback restores a clone, so the paint edit's incarnation check drops the node even though the replay was rejected. The rejected replay should preserve the original node's incarnation.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/kitOps.ts, packages/core/src/core/scene/treeReads.ts
- size: design
- cause: rollback restores node values through the ordinary undo path, which creates new incarnations
- confidence: sure

## A failed replay restores a custom field to the sender's old value
- where: packages/core/src/core/scene/replayPreimage.ts:135 (createReplayPreimage)
- scenario: A registered app op sets an external title from its payload's `to` and restores its `from` in revert, the absolute-state pattern documented by RegisteredOp. The sender changes Draft to Published, while the receiver already holds Reviewed. If the next op in the peer step refuses, the receiver's title ends up Draft. Replay should leave it Reviewed.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/registeredOp.ts, packages/core/src/core/scene/sceneRecording.ts
- size: design
- cause: registered custom ops have no interface for capturing a receiver-local rollback value
- confidence: sure

## Failed peer undo of an add replaces the receiver's node with the sender's original
- where: packages/core/src/core/scene/replayPreimage.ts:106 (createReplayPreimage)
- scenario: The receiver has changed the data or pose of a node originally added by a peer. The peer undoes its add and a later op in that replay refuses. There is no preimage for the backward half of kit:add, so rollback re-adds the sender's original data, pose, parent and index. It should restore what the receiver held before the rejected step.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/kitOps.ts
- size: function
- cause: inverse kit:add removal has no receiver-local snapshot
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

<!-- done: 7 findings, files read: 14 -->
