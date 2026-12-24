## Inspecting an arrangement writes layout poses to the live scene
- where: packages/core/src/core/ops/writtenBy.ts:36 (writtenBy)
- scenario: Inspect a batch containing an arrange op with recorded placements, as can occur when inspecting a replayable batch. The recorder inherits the real setLayoutPose from sceneMutators. Arrange prefers that method, so inspection changes the document and omits those poses from its result.
- evidence: read
- severity: high
- fix:
- size: line
- cause: layout pose writer inherited from the live adapter
- confidence: sure

## Write inspection reports nodes that the batch deletes
- where: packages/core/src/core/ops/writtenBy.ts:41 (writtenBy)
- scenario: Inspect a batch that poses a child and then deletes its group. The returned map still contains the child, so a transform follower can act on a shape that will disappear. The same happens to posed dependents removed by the cascade.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: removal and its cascade are ignored
- confidence: sure

## Conditional ops read the original scene after earlier writes in the batch
- where: packages/core/src/core/ops/writtenBy.ts:36 (writtenBy)
- scenario: A registered host op reads getNode to derive a follower's pose from a source after an earlier setPose in the batch. The preview uses the source's original pose while the applied batch uses its new pose. An insert followed by a host op that first checks getNode similarly skips a node that exists during the real apply.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: recorder reads bypass accumulated writes
- confidence: sure

## Write inspection drops the computation of a pending arrangement
- where: packages/core/src/core/ops/writtenBy.ts:49 (writtenBy)
- scenario: Inspect createArrangeOp({}, compute) before its first application. Rebuilding through the kit registry loses compute and produces an empty arrangement, so the returned map omits all poses the real op will write.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/arrange.ts
- size: design
- cause: serialized args lack the pending computation
- confidence: sure

## Undo restores a stale selection supplied at construction
- where: packages/core/src/core/ops/select.ts:37 (createSetSelectionOp)
- scenario: Prepare a selection change from A to C, then select B before applying it. On a selection adapter with getSelection, the op sees B when deciding whether to write C, but undo restores A instead of B.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: live selection only used for no-op detection
- confidence: sure

## Undo restores a stale layout supplied at construction
- where: packages/core/src/core/ops/setLayout.ts:50 (createSetLayoutOp)
- scenario: With core createHistory and sceneMutators, build a keyed layout change from stack to grid and change the container to a different registered layout before pushing the op. The op installs grid, then undo installs stack instead of the layout it replaced.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inverse uses the original layout seed
- confidence: sure

## Preview consumes the real op's first application when its factory is unavailable
- where: packages/core/src/core/ops/writtenBy.ts:49 (writtenBy)
- scenario: Create a scene with an isolated op registry using parent: null, then inspect a moveToIndex op before committing it. Inspection applies the real op and fills prevPositions. If sibling order changes in between, the actual apply keeps the preview snapshot and undo resets the order to the older state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing factory falls back to applying the original op
- confidence: sure

## A failed reorder leaves earlier parents reordered
- where: packages/core/src/core/ops/reorder/index.ts:90 (createPartitionedReorderOp)
- scenario: Push one reorder through core createHistory with sceneMutators for nodes under two parents. The first order succeeds and the second requires moving a locked child, which throws. The history applier rolls back completed ops only, leaving the first parent's changed order without an undo entry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no rollback across parent writes
- confidence: sure

## A refused sibling placement leaves the node reparented
- where: packages/core/src/core/ops/reparent.ts:103 (createReparentOp)
- scenario: A host adapter allows adding a child to a group but guards its first slot for a pinned child. Push a reparent into that group with toIndex 0. The parent write appends the node, then the adapter refuses the requested order. The node remains under the new parent after the failed history push.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parent and slot written in separate operations
- confidence: likely

## Undo can restore only part of a deleted cascade
- where: packages/core/src/core/ops/create.ts:50 (createInsertOp)
- scenario: With core createHistory and sceneMutators, delete a source and its dependent on a second layer. Lock the dependent's layer before undoing, with the layer lock made outside that history. The inverse can restore the source, then throw attempting to add the dependent. History treats the inverse as a single failed op and leaves the source restored.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cascade insert lacks rollback
- confidence: sure

## An arrange op can leave partial poses when a later write is refused
- where: packages/core/src/core/ops/arrange.ts:51 (createArrangeOp)
- scenario: Apply recorded placements through a host history adapter that implements setPose and refuses writes to locked nodes. The first placement writes an unlocked child and the second throws on a locked child. History leaves the first child moved because the throwing arrange op never completed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placement loop lacks rollback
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

<!-- done: 11 findings, files read: 24 -->
