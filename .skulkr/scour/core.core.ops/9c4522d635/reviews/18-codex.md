## Inverting a cascade insert can delete a node that the insert skipped
- where: packages/core/src/core/ops/create.ts:53 (createInsertOp)
- scenario: Reapply a cascade insert after its group has already been recreated with the same ID. The op skips the existing group and inserts any still-missing children. Its inverse deletes the group itself and all its children, including anything that was already there. Even when every entry was skipped, apply reports a change and the inverse still deletes the group.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: inverse uses the requested root instead of tracking which nodes were inserted
- confidence: sure

## A precomputed arrange op undoes to a stale pose
- where: packages/core/src/core/ops/arrange.ts:56 (createArrangeOp)
- scenario: Build a placed write from x=0 to x=20, then move the node to x=10 before applying it through standalone history. Apply reads x=10 for rollback, but normal undo uses the original x=0 and erases the intervening move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: live prior pose is scoped to failure rollback
- confidence: sure

## Deleting a group and then one of its children can break undo on subtree-only adapters
- where: packages/core/src/core/ops/delete.ts:138 (createDeleteOp)
- scenario: Apply deletes for a group and its child in that order on an adapter whose getNode reads the tree, whose removeNode cascades through children and ignores absent IDs, and which omits getRemovalClosure because it has no extra cascade rules. The second delete captures nothing but still reports a write. Undo tries to insert the child into the still-missing group before undoing the group delete. A tree adapter that requires the parent to exist throws.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: authoritative absence is inferred solely from the optional extended cascade reader
- confidence: sure

## A selection rejected by the adapter still creates an undo entry
- where: packages/core/src/core/ops/select.ts:29 (createSetSelectionOp)
- scenario: With group G selected, write selection [G, childOfG] through defaultCommitAdapter. Scene selection keeps only G, but the op compares [G] with the unfiltered request and reports a change to history. The resulting undo step leaves the selection as it was.
- evidence: read
- severity: low
- fix:
- size: line
- cause: no-op detection compares the requested selection instead of the selection the adapter accepted
- confidence: sure

## The transform recorder misses data rewritten by a dependency retarget
- where: packages/core/src/core/ops/writtenBy.ts:119 (createRecorder)
- scenario: Retarget a path effect whose data records its first source in foundHidden from [A, B] to [B, A]. Scene fieldEdits remaps foundHidden from [0] to [1] and writes data in the same edit. The recorder changes only dependsOn and omits the effect from the result, or returns its old data if the batch also sets its pose.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recorder omits the data side effect of scene retargeting
- confidence: sure

## A failed batch can lose a path effect's hidden-source record when it rolls back a retarget
- where: packages/core/src/core/ops/setDependsOn.ts:40 (createSetDependsOnOp)
- scenario: Use the standalone core history with sceneMutators. Retarget an effect from [A, B] to [B] when A is recorded in foundHidden, then let a later op fail. The forward setter drops the reference to A. The inverse restores the source list, but the setter can no longer infer that A was recorded as hidden, so the batch leaves the effect's data changed after rollback.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneMutators.ts
- size: design
- cause: inverse restores only the dependency field of a coupled mutation
- confidence: sure

## The transform recorder predicts a pose write for locked or missing nodes
- where: packages/core/src/core/ops/writtenBy.ts:61 (createRecorder)
- scenario: Read a batch setting poses on a live node and a node deleted after the batch was constructed. The recorder silently skips the missing node and returns a pose for the survivor. The scene commit adapter rejects the missing node and the entire batch fails. A locked target also receives a predicted pose despite the commit setter rejecting the write.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recorder pose writes bypass scene target validation
- confidence: sure

## Standalone undo flattens a relayered group's original child layers
- where: packages/core/src/core/ops/setLayer.ts:36 (createSetLayerOp)
- scenario: Give a group layer main and its child layer overlay above main. Apply a group move to overlay using standalone core history and sceneMutators. Undo calls setLayer on the group with main, which also moves the child to main. The child originally belonged on overlay.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneMutators.ts
- size: design
- cause: inverse captures a single layer for a subtree write
- confidence: sure

## The transform recorder can execute an anonymous op's external write
- where: packages/core/src/core/ops/writtenBy.ts:30 (writtenBy)
- scenario: Append an anonymous op that updates a consumer store or writes via a captured scene reference to a pose batch. Asking writtenBy for the predicted pose executes that op directly, so a read can change external state before commit. An anonymous op that captures its undo data on apply can also consume that first application during the read.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: anonymous ops bypass rebuilding and run as the original object
- confidence: sure

## An arrangement that leaves every pose unchanged still records an undo step
- where: packages/core/src/core/ops/arrange.ts:62 (createArrangeOp)
- scenario: Apply a precomputed arrangement with one entry whose from and to both equal the node's current pose. The scene setter records no pose write, but the arrange op reports success because the list is nonempty. Scene applyBatch can then record the outer arrange op and offer an undo step that changes nothing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nonempty placement list is treated as evidence of mutation
- confidence: sure

## Standalone layout undo leaves children at the new layout's positions

- where: packages/core/src/core/ops/setLayout.ts:56 (createSetLayoutOp)
- scenario: Start with a free-positioned group whose children are manually placed. Apply a registered stack layout through standalone core history and sceneMutators. The scene moves the children to their stack positions. Undo restores the previous null layout, but clearing the layout does not move the children back to their manual positions.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneMutators.ts
- size: design
- cause: inverse keeps the layout reference without the poses the forward setter rearranged
- confidence: sure

## Files read

packages/core/src/core/ops/alreadyHolds.ts
packages/core/src/core/ops/arrange.ts
packages/core/src/core/ops/create.ts
packages/core/src/core/ops/createHistory.ts
packages/core/src/core/ops/delete.ts
packages/core/src/core/ops/index.ts
packages/core/src/core/ops/nodeFlags.ts
packages/core/src/core/ops/nodeOps.ts
packages/core/src/core/ops/registry.ts
packages/core/src/core/ops/reorder/algorithms.ts
packages/core/src/core/ops/reorder/index.ts
packages/core/src/core/ops/reorder/setChildOrder.ts
packages/core/src/core/ops/reparent.ts
packages/core/src/core/ops/select.ts
packages/core/src/core/ops/setData.ts
packages/core/src/core/ops/setDependsOn.ts
packages/core/src/core/ops/setLayer.ts
packages/core/src/core/ops/setLayout.ts
packages/core/src/core/ops/setPath.ts
packages/core/src/core/ops/setPose.ts
packages/core/src/core/ops/setText.ts
packages/core/src/core/ops/slot.ts
packages/core/src/core/ops/types.ts
packages/core/src/core/ops/writeWithRollback.ts
packages/core/src/core/ops/writtenBy.ts

<!-- done: 11 findings, files read: 25 -->
