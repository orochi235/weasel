## Selection undo restores the caller's stale snapshot
- where: packages/core/src/core/ops/select.ts:34 (createSetSelectionOp)
- scenario: Build an op to replace selection A with C, then select B before applying it. Apply reads B and selects C, but undo selects A instead of restoring B.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/select.ts
- size: function
- cause: live selection used only for no-op detection
- confidence: sure

## A failed multi-parent reorder can leave the first parent reordered
- where: packages/core/src/core/ops/reorder/index.ts:87 (createPartitionedReorderOp)
- scenario: A custom adapter uses a read-only layer and refuses its child-order writes. Bring nodes from a writable parent and the read-only parent to the front in one op. The first list is rewritten before the second throws, and the failed op leaves the first change in place. The whole-order op already rolls back this sequence.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/reorder/index.ts
- size: function
- cause: no rollback for partially applied parent writes
- confidence: sure

## Previewing an arrangement writes its poses into the real scene
- where: packages/core/src/core/ops/writtenBy.ts:36 (writtenBy)
- scenario: Pass a materialized arrange op that moves A to a new pose to writtenBy. createArrangeOp calls setLayoutPose, which the recorder inherits from sceneMutators. That call writes the real scene and the returned map omits A.
- evidence: read
- severity: high
- fix: packages/core/src/core/ops/writtenBy.ts
- size: line
- cause: layout pose mutator inherited from the live adapter
- confidence: sure

## The recorder reports nodes removed by the batch as surviving pose targets
- where: packages/core/src/core/ops/writtenBy.ts:41 (writtenBy)
- scenario: Pose A and then delete A in one batch. The returned map still supplies A's pose and data to finishTransform in pathEditCommits.ts, even though the final scene has no A. The same result occurs when deleting A's group cascades to A.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/writtenBy.ts
- size: function
- cause: removal ignored by virtual scene
- confidence: sure

## Recorder reads ignore pose writes made by earlier ops in the same batch
- where: packages/core/src/core/ops/writtenBy.ts:36 (writtenBy)
- scenario: A registered host op moves A ten units relative to adapter.getNode('A').pose. After a preceding setPose has moved A from x=0 to x=50, the recorder reports x=10 while sequential application reports x=60.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/writtenBy.ts
- size: design
- cause: adapter reads bypass the accumulated writes
- confidence: sure

## A registry miss can consume an op's first apply during preview
- where: packages/core/src/core/ops/writtenBy.ts:49 (writtenBy)
- scenario: Use a scene registry with parent null and pass a move-to-index op to writtenBy before committing it. The registry miss runs the original op and freezes its prevPositions. If the sibling order changes before commit, undo restores the order from preview instead of the one the actual write replaced.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/writtenBy.ts
- size: function
- cause: live op used as fallback when reconstruction fails
- confidence: sure

## Whole-order ops report a mutation for unchanged prefixes
- where: packages/core/src/core/ops/reorder/setChildOrder.ts:43 (createSetChildOrderOp)
- scenario: Through sceneMutators, set the order of children [A,B,C] using ids [A,B]. The adapter supports applying the given positions and performs zero reorders because A and B already occupy those positions. The op returns true, so a history using that adapter can retain a reorder that changed nothing.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/reorder/setChildOrder.ts
- size: function
- cause: comparing the requested prefix against the entire list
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
packages/core/src/core/ops/writtenBy.ts

<!-- done: 7 findings, files read: 24 -->
