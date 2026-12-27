## Repeating the same proposal object inserts its ID twice
- where: packages/core/src/core/scene/proposedNodes.ts:69 (proposedTree)
- scenario: A hold publishes `[proposal, proposal]`, or two holds publish the same shared proposal object → both references pass the candidate check and both get spliced into the parent's children. The documented first-proposal-wins rule should leave one child.
- evidence: read
- severity: low
- fix:
- size: line
- cause: duplicate check relies on object identity
- confidence: sure

## A failed nested batch can emit a reflow for poses it rolled back
- where: packages/core/src/core/scene/recorder.ts:386 (createRecorder, savepoint)
- scenario: Inside an outer batch, run a nested batch that completes an untracked layout edit and then throws. Catch the exception in the outer batch and let it finish. The nested savepoint rolls back the pose writes, but the successful untracked call already appended its moves to `slot.held`. The outer batch emits those reverted moves to `onReflow`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: savepoint omits deferred reflow reports
- confidence: sure

## An edit made by a reflow listener inherits the preceding batch label
- where: packages/core/src/core/scene/recorder.ts:267 (runBatch)
- scenario: A batch named `Resize group` triggers layout. An `onReflow` listener writes another node's pose after that batch records its entry. The listener's separate edit reports `Resize group` to `onPoseWrite` because the original label is still open during the notifier's settle callback.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/poseWrites.ts
- size: function
- cause: edit label outlives the batch's mutation scope
- confidence: sure

## A reflow listener's edit can merge two separate pose reports
- where: packages/core/src/core/scene/poseWrites.ts:250 (createPoseWriteLog)
- scenario: A batch moves A and triggers layout. Its `onReflow` listener calls `setPose` on B, or moves A again. The original batch is already recorded separately, but its report is still pending and the listener's edit flushes both through one `onPoseWrite` notice. A second move of A also replaces the first edit's destination.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/recorder.ts
- size: design
- cause: pose reports use a shared queue drained by the first notice
- confidence: sure

## A failed replacement can overwrite a removal's last visible state
- where: packages/core/src/core/scene/poseWrites.ts:191 (noteAdded)
- scenario: An outer batch removes A at x=10. A nested batch re-adds A at x=60, then throws, and the outer batch catches the error. The add consumes A's original departure. The rollback removes the temporary replacement and captures its x=60 pose and node. The final report should describe the original A at x=10.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/poseRemovals.ts, packages/core/src/core/scene/sceneRecording.ts
- size: design
- cause: pose report log has no atomic savepoint
- confidence: sure

## Lowering an old parent can block a valid child move during reconciliation
- where: packages/core/src/core/scene/reconcileSpecs.ts:55 (reconcileSpecs)
- scenario: Start with groups P and Q on the high layer and child C on the high layer under P. Next specs lower P and move C under Q, keeping C high. Processing P first lowers C as a side effect of `setLayer`. The move then throws because C is below Q and its saved layer will only be restored after the move loop. Both spec trees are valid.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subtree relayering precedes reparenting and layer restoration
- confidence: sure

## Undoing a registered op can report its pose write as redo
- where: packages/core/src/core/scene/poseWrites.ts:174 (stamp)
- scenario: Undo the registered `app:shift` operation exercised in `registeredOpWrites.test.ts` while subscribed to `onPoseWrite`. Its revert calls `scene.setPose`, which applies a fresh forward kit op. The observer sees the restored pose stamped `redo` because the log uses the direction of the inner kit op.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneRecording.ts, packages/core/src/core/scene/opTable.ts
- size: design
- cause: replay scope omits the enclosing operation direction
- confidence: sure

## Exit ghosts lose the path an override was showing
- where: packages/core/src/core/scene/poseWrites.ts:42 (RemovedNode)
- scenario: Remove a node while a skin override is supplying its path and a canvas exit transition is enabled. The removal report can carry the overridden pose, data, hidden flag, and alpha, but it has no field for the overridden path. The exit ghost starts with the stored or derived geometry, so its shape jumps on removal.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scene.ts, packages/core/src/canvas/SceneCanvas/useDepartureGhostLayer.ts, packages/core/src/canvas/ghostTree.ts
- size: design
- cause: removal view omits the effective path
- confidence: sure

## A history session opened before read-only can still discard document edits
- where: packages/core/src/core/scene/readOnlyGate.ts:132 (readOnlyGate)
- scenario: Open `editor.history.beginSession()` while writable, edit a node, and call `editor.setReadOnly(true)`. Calling `discard()` on the returned handle still replays the undo and changes the document. The gate checks read-only when opening that handle and has no guard on its later document mutation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: history session handles are returned ungated
- confidence: sure

## Rescuing a subtree can erase a local dependency that would survive
- where: packages/core/src/core/scene/reconcileSpecs.ts:91 (removeDropped)
- scenario: Specs have root groups G and A, with child B under A. A local edit moves A under G and gives A an explicit dependency on B. The next specs drop G and leave A and B as before. Reconciliation restores A to the root, which saves B too, but still tests B against the old removal closure and resets A's dependency to the spec's unchanged value.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: dependency check uses the pre-move removal closure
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
