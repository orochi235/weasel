## A suspended journal cannot be resumed through another session over the same scene
- where: packages/core/src/core/scene/editingSession.ts:113 (actingHistory)
- scenario: Open a journal through session A, suspend it, then call session B's history.resumeJournal with that Journal → B's private wrapper map cannot unwrap A's handle, so the engine rejects the identity. A handle over the same document should resume through either session.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: journal unwrapping is scoped to the originating session
- confidence: sure

## A retained journal can apply new edits after its session turns read-only
- where: packages/core/src/core/scene/editingSession.ts:96 (actingHistory)
- scenario: Open a journal in a writable session, turn the session read-only, and commit an in-progress gesture through the retained journal's applyOps → new edits reach the document. The session promises to refuse the gesture's commit. Finishing the journal's existing edits can still be allowed.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/readOnlyGate.ts
- size: function
- cause: journal handles have no live write gate
- confidence: sure

## Document pose derivation can still read a preview from its own node
- where: packages/core/src/core/scene/effectivePose.ts:325 (shownIn)
- scenario: A node derives its pose using its own data plus a dependency. During a data preview, obtain its shown node with nodeAsShown and pass that node to documentPose → the derivation receives the preview data and returns the preview pose. The document reading should use the stored data.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/nodeAsShown.ts
- size: function
- cause: document reading trusts an already projected node
- confidence: sure

## Restored node IDs stay reserved after new edits discard their entries
- where: packages/core/src/core/scene/historyFacade.ts:104 (createSceneHistory)
- scenario: Restore a scene at a head where a node is absent and its add is on the redo stack. Make a different edit to discard that redo stack. Later let the configured ID generator offer the discarded node's ID → freshIds still skips it, repeatedly rejecting a generator that keeps offering that now-free ID. An evicted entry cannot resurrect the ID.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/sceneRecording.ts
- size: function
- cause: reservations are refreshed only by explicitly wrapped retention methods
- confidence: sure

## History restore can replace the parent stack under a suspended journal
- where: packages/core/src/core/scene/historyFacade.ts:155 (restoreHistory)
- scenario: Open a journal, apply edits and suspend it. Serialize and restore the parent history against the same current scene state, then resume and cancel the journal → its old writes still revert against the document even though the parent history was rebuilt independently. Restore should refuse an outstanding journal as loadState does.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: restore relies on the engine's active-only journal guard
- confidence: likely

## Replaying a move can create a parent cycle in a diverged scene
- where: packages/core/src/core/scene/kitOps.ts:71 (movesNode)
- scenario: The source has sibling groups A and B and moves A under B. The receiving scene already moved B under A. Replay the source move → A is attached under its own descendant, making both groups unreachable from root and creating a cycle for parent walks. Replay should reject the move before detaching A.
- evidence: read
- severity: high
- fix: packages/core/src/core/scene/treeChecks.ts
- size: function
- cause: move replay validates destination existence only
- confidence: sure

## Replaying an add can leave a node on a missing layer
- where: packages/core/src/core/scene/kitOps.ts:198 (registerAdd)
- scenario: A receiver removes an empty user layer while its peer inserts a mark on that layer. Replay the peer's add on the receiver → the mark is inserted under the deleted layer ID, where the layer-major render walk cannot draw it and layer-dependent edits can fail. Replay should reject the missing layer before insertion.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: add replay does not validate the layer
- confidence: sure

## Replaying a layer change can put a child below its parent
- where: packages/core/src/core/scene/kitOps.ts:89 (registerSetLayer)
- scenario: A peer relayers a root mark to the bottom layer. The receiver has already put that mark under a group on an upper layer. Replay the relayer op → the mark paints below its parent, which the public setter forbids. The replay should reject the layer change.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/treeChecks.ts
- size: function
- cause: replay checks layer existence but omits the parent and child layer checks
- confidence: sure

## Replaying removal can orphan children added on the receiver
- where: packages/core/src/core/scene/kitOps.ts:250 (registerRemove)
- scenario: A source removes an empty group. Its receiver has independently added a child to that group. Replay the removal → the group is deleted and the receiver's child retains a parent ID that no longer exists. Replay should reject the divergent subtree before detaching it.
- evidence: read
- severity: high
- fix: packages/core/src/core/scene/treeChecks.ts
- size: function
- cause: removal replay checks detached IDs but not the live removal closure
- confidence: sure

## Replaying a user-layer rename can modify a system layer
- where: packages/core/src/core/scene/layerOps.ts:73 (registerLayerOps)
- scenario: A source records a user-layer rename and the receiving scene declares that same layer ID as a system layer. Replay writes a name into the system record. The public rename rejects system layers and replay should reject the incompatible receiver.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: unchecked cast to a user layer
- confidence: sure

## history.apply can leave a committed edit behind when its enclosing scene batch throws
- where: packages/core/src/core/scene/historyFacade.ts:60 (applyEdit)
- scenario: Inside scene.batch, call scene.history.apply with an op that changes a node's data, then throw from the batch callback. applyEdit pushes directly into the engine and owns its atomic log, so the enclosing batch has neither the write nor the entry to unwind. The batch promises to revert its edits and record nothing.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/recorder.ts
- size: function
- cause: history applies bypass the open batch's collector and rollback log
- confidence: sure

## Files read

packages/core/src/core/scene/editingSession.ts
packages/core/src/core/scene/effectivePose.ts
packages/core/src/core/scene/fieldEdits.ts
packages/core/src/core/scene/fontReads.ts
packages/core/src/core/scene/frameFixture.ts
packages/core/src/core/scene/historyFacade.ts
packages/core/src/core/scene/historyForm.ts
packages/core/src/core/scene/historyIds.ts
packages/core/src/core/scene/index.ts
packages/core/src/core/scene/inheritedPaint.ts
packages/core/src/core/scene/insertLayer.ts
packages/core/src/core/scene/keptWorldPoses.ts
packages/core/src/core/scene/kitOps.ts
packages/core/src/core/scene/kitRegistry.ts
packages/core/src/core/scene/layerOps.ts
packages/core/src/core/scene/layerStack.ts
packages/core/src/core/scene/layerTypes.ts

<!-- done: 10 findings, files read: 17 -->
