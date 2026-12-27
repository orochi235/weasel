## Full clears retain an unbounded history of IDs for reused entries

- where: packages/core/src/core/scene/plyStacks.ts:46 (createPlyStacks.claim)
- scenario: A preview writer keeps one entry and reuses it for successive targets. It installs the entry, then a full clear or removal drops each target's stack. The writer and table together retain every previous target ID for as long as the writer keeps that entry. This also happens across repeated clearAll calls.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/poseOverrideTypes.ts
- size: design
- cause: The per-entry claim map has no bound and full clears preserve all claims indefinitely.
- confidence: sure

## A history session opened for editing can still discard edits after switching to read-only

- where: packages/core/src/core/scene/readOnlyGate.ts:132 (readOnlyGate)
- scenario: Open `session.history.beginSession()`, make an edit, switch the editing session to read-only, then call `discard()` on the history session already returned. Discard still reaches the history engine and takes back the edit, even though the same viewer's undo is refused.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/editingSession.ts
- size: function
- cause: The gate wraps history session creation but leaves the returned discard method ungated.
- confidence: sure

## A live reparent can make a valid external hierarchy update throw

- where: packages/core/src/core/scene/reconcileSpecs.ts:55 (reconcileSpecs)
- scenario: External specs start with root groups A and B. The user moves B under A in the scene. The next external specs keep B at the root and put A under B, with B listed first. Reconciliation preserves B's live parent because B's spec parent did not change, then tries to move A under its current descendant B. The scene throws instead of applying the external reparent and resolving the conflicting live move.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: The spec-to-spec parent diff ignores live ancestry when applying a changed parent.
- confidence: sure

## Repeating the same proposed object inserts it twice into the draw walk

- where: packages/core/src/core/scene/proposedNodes.ts:69 (proposedTree)
- scenario: Two preview holds propose the same shared node object, or one preview combines two lists containing it. The proposal is accepted once by ID but both occurrences pass the second loop's identity check. `childrenOf` returns the ID twice and the walk can paint the same preview twice. The first proposal should occupy one slot.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: The insertion loop walks the original array and checks object identity instead of iterating unique candidates.
- confidence: sure

## Undoing an add after an untracked reparent reports the old parent

- where: packages/core/src/core/scene/poseWrites.ts:229 (createPoseWriteLog, kit:add revert)
- scenario: Add a leaf at the root, then use `scene.untracked` to move it under an existing translated or scrolled group. Undo the add. Replay allows the undo and detaches the live leaf. The removal report still uses the add payload's root parent and treats the leaf's local pose as a root pose, so an exit starts in the wrong place.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/poseRemovals.ts
- size: function
- cause: The removal report takes parent and stored pose from the original add payload rather than the node it is about to remove.
- confidence: sure

## Deleting a skinned path drops the geometry its exit was showing

- where: packages/core/src/core/scene/poseWrites.ts:44 (RemovedNode)
- scenario: A skinning writer installs a path override with the skinned path's box, and a normal edit deletes the node while exit animation is enabled. The removal captures the skinned box but has no field for the shown path. After removal clears the override, the exit has the stored geometry and can visibly snap back to the unskinned shape.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scene.ts, packages/core/src/animation/departures.ts
- size: design
- cause: The last-shown removal contract omits the path override.
- confidence: sure

## Listening through only one removal in a batch can hide that removal

- where: packages/core/src/core/scene/poseRemovals.ts:178 (createRemovalLog.drain)
- scenario: Keep the document subscribed. In one batch, remove a child while an editing session is also subscribed, unsubscribe that session, remove the parent, and resubscribe the session before the batch closes. The child has a reading for the session and the parent has none. The drain files the child under the parent and skips their whole branch for the session, losing the child's available reading.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: Root suppression uses a global removal tree even where a view has no reading for the parent.
- confidence: sure

## A caught nested rollback still publishes its layout moves

- where: packages/core/src/core/scene/recorder.ts:180 (batchSavepoint)
- scenario: In an outer batch, open a nested batch, run a successful untracked edit that triggers layout, then throw from the nested batch and catch the error in the outer batch. The nested rollback restores the poses but leaves the layout moves in the outer slot's held queue. When the outer batch completes, `onReflow` animates the reverted moves.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: Savepoints restore collected ops and outside writes but omit the held reflow queue.
- confidence: sure

## A reflow listener's separate edit inherits the outer batch's report label

- where: packages/core/src/core/scene/recorder.ts:267 (runBatch)
- scenario: A batch labeled Move triggers layout, and an `onReflow` listener calls `scene.setPose` on a different leaf. The recorder has closed Move's history entry, so the new write gets an entry of its own. The outer label and pending pose reports are still active, so the listener's write is stamped Move and is flushed alongside Move's writes.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/poseWrites.ts
- size: design
- cause: Reflow callbacks run after the history entry closes but before the edit label and report collection close.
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

<!-- done: 9 findings, files read: 16 -->
