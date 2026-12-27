## Reusing one override entry retains every cleared node ID
- where: packages/core/src/core/scene/plyStacks.ts:53 (createPlyStacks)
- scenario: A preview controller keeps one reusable alpha entry and applies it to the current node. It fully clears the previous node with `clear(id)` on each switch. As the controller visits newly created nodes in a long editing session, the live entry's claim map keeps an ID and sequence number for every previous target, even after those targets have been deleted. Only clearing with the entry itself deletes those claims.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/poseOverrides.ts
- size: design
- cause: indefinite claim retention for live entries after full drops
- confidence: sure

## Submitting the same proposed object twice inserts the same ID twice
- where: packages/core/src/core/scene/proposedNodes.ts:69 (proposedTree)
- scenario: Two preview holds publish the same shared proposal object for a mark under a real group, or one frame builds its proposals by concatenating two arrays containing that object. Both occurrences pass the identity check against the candidate map, so the group's merged child list contains the mark twice and the draw walk visits it twice. The first occurrence should be the only one inserted.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: deduplication by winning object identity during iteration of the original list
- confidence: sure

## An open history session can discard edits after its editing session turns read-only
- where: packages/core/src/core/scene/readOnlyGate.ts:133 (readOnlyGate)
- scenario: Open `editor.history.beginSession()` while writable, change a node, turn the editor read-only and call the returned handle's `discard()`. The gate checks `beginSession` only when the handle opens, so `discard()` still rolls back the document while the editing session is read-only.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: the history session handle has no dynamic write gate
- confidence: sure

## Undoing an add reports the node in its original parent's frame after an untracked move
- where: packages/core/src/core/scene/poseWrites.ts:229 (createPoseWriteLog)
- scenario: Add a mark at the root, then use `scene.untracked` to move it under a translated group that was already present. Undo the add. The replay accepts the live leaf and detaches it from the group, but the reporting wrapper uses the add payload's root parent. The reported removal and exit ghost are positioned as though the mark's current local pose were a root pose.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/poseRemovals.ts
- size: function
- cause: inverse add captures its historical parent instead of its live parent
- confidence: sure

## An undo through a custom op is reported as a redo
- where: packages/core/src/core/scene/poseWrites.ts:174 (stamp)
- scenario: Register a custom op whose apply and revert both call `scene.setPose` with different endpoints. Undo the recorded op. The revert's call issues a forward `kit:setPose`, so the pose-write subscriber receives origin `redo`. A transition that chooses different treatment for undo and redo takes the wrong branch.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/historyFacade.ts
- size: design
- cause: replay direction inferred from the nested kit handler
- confidence: sure

## A pose write made by a subscriber inherits the previous edit's label
- where: packages/core/src/core/scene/poseWrites.ts:254 (createPoseWriteLog)
- scenario: A one-shot pose-write listener responds to `scene.batch('Arrange', ...)` by calling `scene.setPose` on another mark. The batch has already recorded its history entry and closed its recording mode when the listener runs. Its label is still active until the deferred notification returns, so the listener's separately recorded edit is reported with label `Arrange` instead of `setPose`.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts
- size: design
- cause: label lifetime encloses post-edit notifications
- confidence: sure

## Rolling back a failed replacement loses the original node's departure
- where: packages/core/src/core/scene/poseRemovals.ts:152 (takeBack)
- scenario: In an outer batch remove an existing mark at x=0. In a nested batch re-add its ID at x=100, throw and catch that error in the outer batch. The re-add consumes the original removal, then rollback removes the temporary mark and captures that departure instead. The outer batch ends with the original mark removed, but the reported node and departure pose come from the failed replacement.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/poseWrites.ts, packages/core/src/core/scene/sceneRecording.ts
- size: design
- cause: rollback compensates writes without restoring the removal log
- confidence: sure

## Removing a node with an overridden path loses that geometry in its exit ghost
- where: packages/core/src/core/scene/poseWrites.ts:42 (RemovedNode)
- scenario: A rig or SVG geometry animation shows a path that differs from a mark's stored path. Remove the mark with a canvas exit transition enabled. The departure captures the overriding pose, data, visibility and opacity but has no field for the overriding path. The ghost falls back to the committed geometry, jumping shape when the exit begins.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scene.ts, packages/core/src/canvas/ghostTree.ts
- size: design
- cause: removal payload omits overridden geometry
- confidence: sure

## Lowering a parent blocks a valid reconciliation that moves its child to another parent
- where: packages/core/src/core/scene/reconcileSpecs.ts:55 (reconcileSpecs)
- scenario: Start with groups P and Q and a child X of P, all on the top layer. In the next specs lower P and move X to Q while leaving X's declared layer at top. Reconciliation lowers P first and its scene write cascades to X. Since X's declared layer did not change, reconciliation tries to move the now-low X under top-layer Q before layer restoration and the scene rejects it. Both spec lists describe valid trees.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: parenting validation sees a temporary cascaded layer
- confidence: sure

## Restoring a moved node's layer can overwrite a new child's explicitly specified layer
- where: packages/core/src/core/scene/reconcileSpecs.ts:71 (reconcileSpecs)
- scenario: Start with group X under group P, both low. Next, raise P to the middle layer, move X to the root on its unchanged low layer and add Y under X on the high layer. Raising P temporarily raises X. Restoring X to low at the end cascades to Y, which was absent from the initial layer snapshot and has no entry in the changed-layer map. Y remains low instead of high.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: layer restoration omits newly added nodes affected by its own cascades
- confidence: sure

## A failed nested batch can leave reflow reports for rolled-back layout writes
- where: packages/core/src/core/scene/recorder.ts:386 (createRecorder)
- scenario: Within an outer batch, run a nested batch that makes an untracked addition to a layout group, shifting an existing child. Let the untracked run settle successfully, then throw from the nested batch and catch its error in the outer batch. Rollback restores the child's pose but does not truncate the held reflow reports. When the outer batch succeeds, its listener receives moves from the failed addition.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: batch savepoints omit queued reflow reports
- confidence: sure

## A child removed before its parent collapses is reported in the collapsed frame
- where: packages/core/src/core/scene/poseRemovals.ts:84 (asRemoved)
- scenario: In a Pose3 scene, remove a child while its parent has unit scale, then set the parent's X scale to zero in the same batch. The child had nonzero X extent at departure. The removal log tries to rebase it into the surviving parent's collapsed frame, where the Pose3 composition returns null, then publishes the old local pose under that collapsed frame. Reconstructing the report puts the child at the wrong world position or flattens it. The removal needs a frame that can represent the captured departure.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: failed inverse falls back to a pose in a different frame
- confidence: sure

## Files read

packages/core/src/core/scene/plyStacks.ts
packages/core/src/core/scene/poseFeed.ts
packages/core/src/core/scene/poseHold.ts
packages/core/src/core/scene/poseOverrideTypes.ts
packages/core/src/core/scene/poseOverrides.ts
packages/core/src/core/scene/posePlies.ts
packages/core/src/core/scene/poseRemovals.ts
packages/core/src/core/scene/poseSnapshot.ts
packages/core/src/core/scene/poseWrites.ts
packages/core/src/core/scene/proposedNode.typetest.ts
packages/core/src/core/scene/proposedNodes.ts
packages/core/src/core/scene/readOnlyGate.ts
packages/core/src/core/scene/reconcileSpecs.ts
packages/core/src/core/scene/recorder.ts
packages/core/src/core/scene/registeredOp.ts
packages/core/src/core/scene/renderOrder.ts

<!-- done: 12 findings, files read: 16 -->
