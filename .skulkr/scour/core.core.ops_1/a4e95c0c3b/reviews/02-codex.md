## Undo of a partial cascade insert can leave an inserted dependent behind
- where: packages/core/src/core/ops/create.ts:111 (createInsertOp)
- scenario: Delete A, where B depends on A and C depends on B. Independently recreate A and B, with B's dependency on A removed. Apply the delete's inverse in a bare history. It skips A and B and restores C, recording only C in `inserted`. Undo removes and reinserts A, whose current removal closure excludes C, so C remains. Undo should remove C and leave A and B alone.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/delete.ts, packages/core/src/core/ops/cascade.ts
- size: design
- cause: inverse ignores the recorded insertion set
- confidence: sure

## Delete discards the surviving sibling anchor it captured for the requested node
- where: packages/core/src/core/ops/delete.ts:82 (createDeleteOp)
- scenario: Root order is [X, A, B, C], where B depends on A. Delete A, which also removes B. A's cascade entry captures C as its surviving anchor, but undo inserts A using its separate slot anchored to the missing B. If an independent edit removes X before undo, A falls back to index 1 and lands after C, then B goes before C. Undo should restore [A, B, C].
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/create.ts
- size: function
- cause: root insertion overrides the cascade-aware slot
- confidence: sure

## Rebuilding a reorder drops the order needed to invert its undo
- where: packages/core/src/core/ops/reorder/index.ts:149 (createReorderOp)
- scenario: Bring A forward in [A, B, C], serialize the applied op, and rebuild it via the default registry. Taking the inverse twice before running either should recover the recorded [B, A, C] write. Instead the second inverse has no orders to write. createPartitionedReorderOp knows how to pass the saved order to the inverse, but its public factory drops `wrote`.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: serialized field omitted in factory forwarding
- confidence: sure

## A later rejected placement leaves earlier poses changed on a mutable adapter
- where: packages/core/src/core/ops/arrange.ts:64 (createArrangeOp)
- scenario: A bare history uses a map-backed adapter whose getNode returns the live object and whose setPose assigns its pose field. Arrange A and B, with A writable and B locked so its setter throws. After writing A, the rollback captures the already-updated pose from A's live object. The batch throws with A still at its destination, violating the op rollback contract.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: rollback pose read after mutation
- confidence: sure

## A failed cascade insert can leave the new root installed if a preexisting dependent is locked
- where: packages/core/src/core/ops/cascade.ts:141 (removeKeeping)
- scenario: In the scene-backed cascade insert used in create.test.ts, restore S and its dependents D and E after D was independently re-added. Put D on a separate locked layer and lock E's layer too. A bare history's insert succeeds for S, skips D, and fails for E. Rollback tries to remove S via the normal cascade, which refuses because it would remove locked D, even though D is meant to stay. The failed apply leaves S installed.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/create.ts, packages/core/src/core/scene/sceneMutators.ts
- size: design
- cause: selective rollback implemented as an unrestricted cascade
- confidence: sure

## Undo can remove a kept dependent before discovering it cannot restore its parent
- where: packages/core/src/core/ops/cascade.ts:145 (removeKeeping)
- scenario: Start with D depending on the absent ID G, then insert group G using a bare history over sceneMutators. The insert records D as kept. An independent scene move then puts D under G. Undo removes G, cascading to D, then tries to reinsert D under the now-missing group and throws. The history still shows the insert as applied, but both nodes are gone. Undo should either keep D through a supported placement or refuse before changing the tree.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: destructive removal precedes validation of kept-node placement
- confidence: sure

## Undo of a fresh insert clears view state on a dependent it promises to keep
- where: packages/core/src/core/ops/cascade.ts:141 (removeKeeping)
- scenario: Use the fresh-insert sequence in create.test.ts, where M already depends on the absent ID x. After inserting x through a bare history over sceneMutators, put a pose override on M using scene.overrides.set, then undo. Removing x cascades to M and kit:remove clears M's view state. Re-inserting M restores the node but loses its override. M should keep its override since it was present before the insert and survives the undo.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneMutators.ts
- size: design
- cause: retained node is deleted and recreated
- confidence: sure

## Files read

packages/core/src/core/ops/alreadyHolds.ts
packages/core/src/core/ops/arrange.ts
packages/core/src/core/ops/cascade.ts
packages/core/src/core/ops/create.ts
packages/core/src/core/ops/createHistory.ts
packages/core/src/core/ops/delete.ts
packages/core/src/core/ops/index.ts
packages/core/src/core/ops/nodeFlags.ts
packages/core/src/core/ops/nodeOps.ts
packages/core/src/core/ops/registry.ts
packages/core/src/core/ops/reorder/algorithms.ts
packages/core/src/core/ops/reorder/index.ts

<!-- done: 7 findings, files read: 12 -->
