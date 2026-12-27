## Reusing a proposal object inserts its ID twice into the preview tree
- where: packages/core/src/core/scene/proposedNodes.ts:69 (proposedTree)
- scenario: Two holds publish the same ProposedNode object for a new root, for example when handing a preview between writers. Both copies pass the candidate identity check and childrenOf(null) lists the ID twice. The first proposal should occupy one slot.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: candidate identity is mistaken for occurrence identity
- confidence: sure

## Undo of an add reports the original parent after the node was moved
- where: packages/core/src/core/scene/poseWrites.ts:229 (createPoseWriteLog)
- scenario: Add a mark under group A, move it to group B in scene.untracked, then undo the tracked add. The removal uses A from the add payload and reads the mark's last shown pose relative to A even though it was shown under B. An exit animation gets the wrong parent and, with composing frames and differently positioned groups, starts at the wrong world position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: removal roots come from the historical add payload
- confidence: sure

## A failed inner batch still publishes its rolled-back reflow
- where: packages/core/src/core/scene/recorder.ts:386 (createRecorder)
- scenario: Inside an outer batch, open an inner batch that runs an untracked change triggering container layout. After the untracked run returns, throw from the inner batch and catch the error in the outer batch. The inner savepoint restores the writes but leaves that run's moves in slot.held. When the outer batch lands, onReflow receives moves for poses that were rolled back.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: batch savepoints omit queued reflows
- confidence: sure

## Reconciling a new child can validate against its parent's temporary layer
- where: packages/core/src/core/scene/reconcileSpecs.ts:45 (reconcileSpecs)
- scenario: Start with groups P and G on the lower layer, with G under P. The next specs raise P, move G to the root on its unchanged lower layer, and add a lower-layer mark under G. Raising P raises G as a side effect. Moving G to the root leaves it on the higher layer until the restoration pass. Adding the mark before that pass throws, although the next specs are valid on a fresh scene.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layer restoration runs after child placement
- confidence: sure

## Restoring an ancestor's layer can overwrite a new child's specified layer
- where: packages/core/src/core/scene/reconcileSpecs.ts:71 (reconcileSpecs)
- scenario: Start with groups P and its child G on the middle of three layers. The next specs lower P to the bottom, keep G on the middle, and add a top-layer mark under G. Lowering P also lowers G. After the mark is added, restoring G to the middle cascades to the mark and lowers it to the middle as well. The mark has no restoration entry because it did not exist before reconciliation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: saved layer targets omit new descendants
- confidence: sure

## Removing a spec sibling resets the live order of surviving siblings
- where: packages/core/src/core/scene/reconcileSpecs.ts:146 (reorderToSpecs)
- scenario: The previous specs list A, B, C. An editor moves C to index 0, leaving live order C, A, B. The next specs only drop B, leaving A, C in their original relative spec order. Reconciliation overwrites the live C, A order even though the spec neither added nor reordered siblings.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: sibling comparison includes removed IDs
- confidence: sure

## A history session opened before read-only can still discard document edits
- where: packages/core/src/core/scene/readOnlyGate.ts:131 (readOnlyGate)
- scenario: Open a HistorySession through a writable editing session, make an edit, then call setReadOnly(true) and discard through the retained HistorySession. The returned handle still invokes the underlying discard and rolls back document edits. Checking read-only on each call should refuse this history step while allowing the handle to close via end.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only the history session factory is gated
- confidence: sure

## A departure loses the path override it was showing
- where: packages/core/src/core/scene/poseWrites.ts:38 (RemovedNode)
- scenario: Remove a mark while its rig is supplying an override path and pose. The pose report can carry the override pose, alpha, hidden and data, but has no field for the override path. The departure ghost is drawn using the stored or derived geometry and can visibly change shape at the start of its exit.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scene.ts, packages/core/src/canvas/SceneCanvas/useDepartureGhostLayer.ts
- size: design
- cause: removal snapshots omit shown geometry
- confidence: sure

## A removal rebased into a newly singular parent loses its last shown position
- where: packages/core/src/core/scene/poseRemovals.ts:84 (asRemoved)
- scenario: In a composing scene, remove a child and then give its surviving parent a zero scale in the same batch. The last shown world pose is captured before the removal, but decompose cannot recover a local pose in the now-singular frame. The report silently keeps the old local pose and attaches it to the singular parent, so the ghost collapses or jumps instead of leaving from its last shown world pose.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: failed frame inversion falls back to a pose in the old frame
- confidence: sure

## A pose write made by an onReflow listener inherits the completed batch's label
- where: packages/core/src/core/scene/recorder.ts:267 (runBatch)
- scenario: Run a batch labeled Arrange that triggers reflow. In an onReflow listener, call scene.setPose on a separate mark. The listener's edit gets its own history entry, but its pose-write report is stamped Arrange because the first batch's label still wraps deferred settlement and listener delivery. The separate call should carry setPose.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the batch label outlives the recording scope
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
<!-- done: 10 findings, files read: 16 -->
