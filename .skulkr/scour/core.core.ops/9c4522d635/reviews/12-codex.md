## Reading an arrangement can write to the real scene
- where: packages/core/src/core/ops/writtenBy.ts:36 (writtenBy)
- scenario: Pass a resolved arrange op with one changed pose to writtenBy, including through transformOps with a finishTransform extension. The recorder inherits the real scene's setLayoutPose, which createArrangeOp calls in preference to setPose. The scene receives the pose write during inspection and the returned map omits it.
- evidence: read
- severity: high
- size: line
- cause: live layout writer inherited by recorder
- confidence: sure

## An unresolved arrangement silently disappears during inspection
- where: packages/core/src/core/ops/writtenBy.ts:61 (copyOf)
- scenario: Pass createArrangeOp({}, () => [{ id, from, to }]) before its first apply. The rebuilt op has neither placed nor the compute callback, so writtenBy returns an empty map even though the original applies a pose write. Inspection should report that it cannot project this op if it cannot safely reproduce the computation.
- evidence: read
- severity: medium
- size: design
- cause: serialized args lack the pending computation
- confidence: sure

## Projection includes pose writes to nodes deleted by the batch
- where: packages/core/src/core/ops/writtenBy.ts:41 (writtenBy)
- scenario: Apply a pose op and then delete the same node, or delete a group containing that node. The recorder returns a pose for a node absent at the end of the real batch, so transform followers can treat it as still present.
- evidence: read
- severity: medium
- size: function
- cause: deletion and removal cascades are ignored
- confidence: sure

## Later ops read stale scene state during projection
- where: packages/core/src/core/ops/writtenBy.ts:36 (writtenBy)
- scenario: A registered host op reads getNode('a').pose to calculate a pose for b after a preceding setPose op moves a. The projection for b uses a's original pose because getNode reads the scene. The commit uses a's updated pose. The same stale reads affect getParent and getChildren after structural edits.
- evidence: read
- severity: medium
- size: design
- cause: recorder writes do not feed the adapter's reads
- confidence: sure

## A rejected reorder can leave earlier parents reordered
- where: packages/core/src/core/ops/reorder/index.ts:90 (createPartitionedReorderOp)
- scenario: Push a single bring-to-front op for children of two parents through createHistory using the scene mutators as its adapter. The first parent is editable and the second reorder is refused because it has to move a locked child. The first parent's order has already changed. History only unwinds ops that finished applying, so the rejected push leaves that change behind.
- evidence: read
- severity: medium
- size: function
- cause: each parent is written independently without rollback
- confidence: sure

## Redoing a move to index keeps an obsolete undo order
- where: packages/core/src/core/ops/reorder/index.ts:181 (createMoveToIndexOp)
- scenario: Move a from the start to the end of [a,b,c], then undo. Reorder the same siblings outside this history to [b,a,c], then redo the move. Undo restores [a,b,c] instead of the [b,a,c] that redo actually replaced.
- evidence: read
- severity: medium
- size: function
- cause: apply never refreshes its inverse snapshot after the first write
- confidence: sure

## A failed whole-order write can poison the inverse of a retry
- where: packages/core/src/core/ops/reorder/setChildOrder.ts:38 (createSetChildOrderOp)
- scenario: Apply an order affecting two parents, with the second write refused because a child is locked. The first parent rolls back. Reorder that first parent, unlock the child, and retry the same op. The retry succeeds, but undo restores the order captured before the failed attempt and discards the intervening reorder.
- evidence: read
- severity: medium
- size: function
- cause: first-apply snapshot is retained even when apply throws
- confidence: sure

## Selection undo restores an outdated selection
- where: packages/core/src/core/ops/select.ts:38 (createSetSelectionOp)
- scenario: Build a selection change from [a] to [c], then select b before pushing the queued op through createHistory with a selection adapter that provides getSelection. Apply sees [b] and selects c, but undo selects a even though the op replaced [b].
- evidence: read
- severity: medium
- size: function
- cause: live selection is consulted only for no-op detection
- confidence: sure

## Layout undo can replace the wrong prior strategy
- where: packages/core/src/core/ops/setLayout.ts:51 (createSetLayoutOp)
- scenario: Build a keyed layout change from grid to stack, switch the container to row, then push the older op through createHistory with a scene mutation adapter. The op installs stack, but its inverse installs grid instead of restoring row.
- evidence: read
- severity: medium
- size: function
- cause: inverse always uses the caller's original layout reference
- confidence: sure

## Arrangement can leave a partial pose update after an error
- where: packages/core/src/core/ops/arrange.ts:51 (createArrangeOp)
- scenario: Push a resolved arrangement for two nodes through createHistory with a setPose adapter that accepts the first pose and refuses the second because its node was deleted after computation. The first node moves despite the rejected push. The history engine unwinds completed ops only.
- evidence: read
- severity: medium
- size: function
- cause: pose writes within one op have no rollback
- confidence: sure

## Deleting a nested node without a stored parent loses its undo slot
- where: packages/core/src/core/ops/delete.ts:134 (createDeleteOp)
- scenario: Use the parentless node representation exercised in delete.test.ts, with the adapter storing parent relationships separately. Delete the middle child under g without an explicit index. The op asks for its slot among roots, leaves the slot unspecified, and undo appends the child under g on an adapter that supplies its parent separately.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/create.ts
- size: function
- cause: slot capture and resolution assume parent is stored on the node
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
