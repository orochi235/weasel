## Inspecting an arrangement writes layout poses into the live scene
- where: packages/core/src/core/ops/writtenBy.ts:36 (writtenBy)
- scenario: Pass a createArrangeOp with a recorded placement to writtenBy. The recorder inherits the live setLayoutPose from sceneMutators, which arrange prefers to setPose. Inspection changes the real pose and omits the placement from its result.
- evidence: read
- severity: high
- size: line
- cause: live layout setter inherited by recorder
- confidence: sure

## The recorder reports writes to nodes that the batch deletes
- where: packages/core/src/core/ops/writtenBy.ts:39 (writtenBy)
- scenario: Inspect a batch that sets a node's pose and then deletes it. removeNode is a no-op, so the returned map still claims a final pose for the deleted node. Deleting a parent also leaves recorded writes to its removed descendants.
- evidence: read
- severity: medium
- size: function
- cause: removals omitted from recorder state
- confidence: sure

## A refused later placement can leave the earlier placements applied
- where: packages/core/src/core/ops/arrange.ts:50 (createArrangeOp)
- scenario: Push an arrange op against a history adapter that accepts the first placement and throws on the second, for example after the second node was removed from an external store. History only unwinds completed ops, so it propagates the exception and the first pose remains changed without an undo entry.
- evidence: read
- severity: medium
- size: function
- cause: multi-write op leaves partial writes on throw
- confidence: sure

## Recorder reads ignore earlier writes in the same batch
- where: packages/core/src/core/ops/writtenBy.ts:36 (writtenBy)
- scenario: Follow a setPose or insert op with a registered host op that reads getNode and writes a data payload based on the node's pose. It sees the original pose or no node at all, because getNode still reads the scene. The returned data differs from applying the same batch to the scene.
- evidence: read
- severity: medium
- size: design
- cause: recorder reads bypass staged state
- confidence: sure

## A computed arrangement disappears from the recorder
- where: packages/core/src/core/ops/writtenBy.ts:61 (copyOf)
- scenario: Inspect createArrangeOp({}, () => [{ id, from, to }]) before its first apply. Its registered copy is rebuilt with no placements and no compute callback, and reports an empty map. Real application computes and writes the pose. The recorder should return null if it cannot read the op faithfully.
- evidence: read
- severity: medium
- size: design
- cause: rebuilding from args loses pending computation
- confidence: sure

## Selection undo restores the selection from op construction
- where: packages/core/src/core/ops/select.ts:38 (createSetSelectionOp)
- scenario: Queue a selection op from [a] to [c], change the selection to [b] before applying it, and push through history with a getSelection adapter and no separate selection snapshots. Application reads [b] to detect a change, but undo selects [a] instead of [b].
- evidence: read
- severity: medium
- size: function
- cause: live selection read is discarded
- confidence: sure

## Layout undo restores a stale strategy
- where: packages/core/src/core/ops/setLayout.ts:50 (createSetLayoutOp)
- scenario: Queue a keyed layout op from grid to stack, switch the container to flow, then apply the queued op through a standalone history with sceneMutators. Undo installs grid instead of the flow strategy the op replaced.
- evidence: read
- severity: medium
- size: function
- cause: inverse uses stated from instead of live layout
- confidence: sure

## A reorder can change one parent before another refuses the write
- where: packages/core/src/core/ops/reorder/index.ts:90 (createPartitionedReorderOp)
- scenario: Bring selected children of two parents forward through an adapter whose second parent became read-only. The first parent's order changes, the second setter throws, and history cannot unwind the unfinished op. The first parent stays reordered without an undo entry.
- evidence: read
- severity: medium
- size: function
- cause: partition writes lack rollback
- confidence: sure

## Child-order rollback loses the snapshot with an in-place adapter
- where: packages/core/src/core/ops/reorder/setChildOrder.ts:48 (createSetChildOrderOp)
- scenario: A host returns its current backing array from getChildren and splices it in place in setChildOrder. When the second parent refuses a reorder, the first parent's saved held array already contains the new order, so the rollback preserves the change.
- evidence: read
- severity: low
- size: line
- cause: rollback keeps a mutable order reference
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

<!-- done: 9 findings, files read: 24 -->
