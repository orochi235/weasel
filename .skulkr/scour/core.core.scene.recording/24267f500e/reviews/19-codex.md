## A refused peer removal can restore a child twice
- where: packages/core/src/core/scene/replayPreimage.ts:68 (liveRemoval)
- scenario: Start with sibling groups A and B in both scenes. The receiver moves B under A, then replays the sender's removeMany([A, B]) followed by a registered op that throws. The removal can take both nodes, and its live preimage records B in A's cloned children and in the detached list. Rollback restores the cloned list and attaches B to A again. childrenOf(A) and the render walk now contain B twice.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cloned child lists include nodes that rollback also reattaches
- confidence: sure

## A scene subscriber's edit during a failed replay bypasses history
- where: packages/core/src/core/scene/sceneRecording.ts:221 (engineStep)
- scenario: Subscribe to the scene and have the subscriber make one ordinary update when it next hears a change. Replay one valid kit write followed by a registered op that throws. The applied log takes back the write and queues a scene notice. The throwing path of notifier.muted emits that notice while engineDriven still holds engine mode. The subscriber's update lands without an undo entry. The notice should reach the subscriber after engine mode closes.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts, packages/core/src/core/scene/notifier.ts
- size: function
- cause: the failed-step notification flush is inside engine mode
- confidence: sure

## A history observer can deliver a follow-up edit to another observer before its prerequisite
- where: packages/core/src/core/scene/sceneRecording.ts:105 (createListenerGate)
- scenario: Install two history observers. The first updates the node created by a history.apply op, once. The second forwards observed steps to a peer via replay. During the gate drain, the update's notice is delivered to the second observer immediately, ahead of its queued insert notice. The peer refuses the update because the id is missing, then gets the insert without the update. The second observer should receive the insert first.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: delivery bypasses the queue while it is draining
- confidence: sure

## A refused peer replay can run an external inverse before restoring the node it needs
- where: packages/core/src/core/scene/sceneReplay.ts:44 (replayOps)
- scenario: Replay an adapter op that adds a node to an external index, then a kit removal of that node, then an op that throws. The external inverse uses adapter.getNode to recover the key to remove from its index. It runs while the node is still missing, so it cannot clear the index. The kit log then restores the node, leaving the external index changed. Reverse replay order would restore the node before invoking the inverse.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/appliedLog.ts, packages/core/src/core/scene/sceneRecording.ts
- size: design
- cause: external and scene-owned ops unwind in separate phases
- confidence: sure

## A refused peer undo of an add restores the sender's original node
- where: packages/core/src/core/scene/replayPreimage.ts:130 (createReplayPreimage)
- scenario: The sender adds a leaf and the receiver replays the add. The receiver then edits the leaf's data and reorders it. Replay the sender's undo of the add followed by an op that throws. The undo removes the leaf, but the applied log has no live preimage for revert:kit:add. Rollback adds the original payload back, losing the receiver's data and sibling position.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/appliedLog.ts, packages/core/src/core/scene/kitOps.ts
- size: function
- cause: the backwards add path omits the live node preimage
- confidence: sure

## Explicitly selecting the rigid composition bypasses version 3 pose validation
- where: packages/core/src/core/scene/rigidFoldable.ts:18 (foldable)
- scenario: Read a version 3 save from JSON using isSerializedScene, with a nested 3D pose like the Solid fixture in loadScene.composition.test.ts, into a scene configured with RIGID_POSE_COMPOSITION. The same rigid strategy supplied implicitly refuses the save. Supplied explicitly, it skips validation, accepts the document, and produces NaN when folding the child pose. Explicit and implicit use of the same strategy should agree.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/serialization.ts
- size: line
- cause: any explicitly supplied composition bypasses the rigid guard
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
