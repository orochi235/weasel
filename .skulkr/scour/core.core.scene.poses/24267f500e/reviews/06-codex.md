## Reusing one override entry across removed nodes retains every old ID

- where: packages/core/src/core/scene/plyStacks.ts:30 (createPlyStacks)
- scenario: A long-lived preview reuses one override entry for its current target, and each target is removed before the preview switches to a new target. Each full drop leaves an ID in that entry's claim map. The map grows with all removed targets while the entry remains live, even when only one target is overridden at a time.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/poseOverrides.ts
- size: design
- cause: claim history tied only to entry lifetime
- confidence: sure

## Repeating the same proposal object inserts its ID twice

- where: packages/core/src/core/scene/proposedNodes.ts:68 (proposedTree)
- scenario: Two preview holds show the same proposal object for a shared guide. The first object is correctly selected for its ID, but both occurrences pass the identity check and are spliced into the parent’s children. The drawing walk sees the guide twice. A later proposal with the same ID should be ignored even when it is the same object.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: filtering duplicate occurrences by object identity
- confidence: sure

## A rolled-back nested batch can still report its reflow

- where: packages/core/src/core/scene/recorder.ts:386 (savepoint)
- scenario: An outer batch catches a nested batch’s exception and continues. The nested batch completed an untracked edit that arranged children before throwing. The savepoint reverts the poses but leaves the untracked reflow in the outer batch’s held reports. When the outer batch commits, an onReflow listener can animate a move that never landed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: held reflows omitted from savepoint
- confidence: sure

## Undoing a reparented add reports its departure in the original parent’s frame

- where: packages/core/src/core/scene/poseWrites.ts:227 (createPoseWriteLog)
- scenario: Add a leaf under group A, move it to a translated group B in scene.untracked, then undo the add. Stale replay accepts the undo because it still finds the same leaf. The removal wrapper passes the original add payload to the log, which reports A and uses A’s frame with the leaf’s current local pose. A departure ghost appears at the wrong position. The removal should use B and the frame the leaf actually left.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/poseRemovals.ts
- size: function
- cause: removal rooted in historical payload
- confidence: sure

## Removal reporting calls a custom scroll method without its receiver

- where: packages/core/src/core/scene/poseRemovals.ts:59 (createRemovalLog)
- scenario: A composing host implements scroll as a method using a scale held on its composition instance. Scrolling works through scrolledFrames, which calls the method on the instance. With an onPoseWrite listener installed, removing a child of a scrolled container calls the detached method while capturing the removal. Accessing the scale through this throws and prevents the deletion.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unbound scroll method
- confidence: sure

## A temporary layer cascade can reject a valid new child during reconciliation

- where: packages/core/src/core/scene/reconcileSpecs.ts:45 (reconcileSpecs)
- scenario: The previous specs place low-layer group B under low-layer group A. The next specs raise A, detach B to a low-layer root, and add a low-layer child to B. Raising A temporarily raises B. Detaching B leaves it high, since its layer did not change between specs. The subsequent add throws before the final layer restoration can put B back on low. The next specs can construct the intended tree directly.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: restoring cascaded layers after placement
- confidence: sure

## Dropping a spec resets the live order of surviving siblings

- where: packages/core/src/core/scene/reconcileSpecs.ts:146 (reorderToSpecs)
- scenario: Previous specs list roots A, B, C and a gesture moves C ahead of B. The next specs omit A and keep B, C in the same relative order. Reconciliation deletes A and puts B ahead of C. A deletion alone should preserve the live order of the survivors under the documented addition-or-reorder rule.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: comparing sibling lists before excluding dropped IDs
- confidence: sure

## A reflow listener’s separate edit is folded into the original pose report

- where: packages/core/src/core/scene/recorder.ts:307 (runBatch)
- scenario: A batch moves a root mark to x=10 and inserts a child into a separate laid-out group, causing a reflow. In onReflow a listener makes a separate edit moving the root mark to x=20, a pattern supported by the reflow API. Both edits have history entries, but the second edit reaches the still-pending pose-write log and overwrites the first destination. An onPoseWrite subscriber gets one x=0 to x=20 write under the first edit’s label instead of each edit’s endpoints.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/poseWrites.ts, packages/core/src/core/scene/notifier.ts
- size: design
- cause: reentrant edit before pose report drains
- confidence: sure

## A failed untracked edit breaks the current history coalescing run

- where: packages/core/src/core/scene/recorder.ts:227 (runUntracked)
- scenario: A slider issues coalescible pose writes. Between two writes, an external refresh opens untracked, writes a pose, encounters an invalid spec, and throws. The refresh’s writes are reverted, but their notifications advanced the version, so runUntracked seals the history anyway. The next slider write produces an extra undo step even though the intervening edit failed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: using notification version to seal after rollback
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
