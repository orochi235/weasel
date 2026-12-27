## A rebuilt reorder drops the saved order it wrote
- where: packages/core/src/core/ops/reorder/index.ts:151 (createReorderOp)
- scenario: Reorder roots from [a,b,c] to [b,a,c], serialize the op, and rebuild it through the default registry. The rebuilt op's inverse still targets [a,b,c], but inverting that inverse before it runs no longer targets [b,a,c]. The original op carries that order into the inverse through prevOrders, while the rebuilt op drops wrote at the public factory boundary.
- evidence: read
- severity: low
- size: line
- cause: saved wrote field omitted when forwarding arguments
- confidence: sure

## Inverting a partial cascade restore can leave a restored child behind
- where: packages/core/src/core/ops/create.ts:111 (createInsertOp)
- scenario: Delete a node A that has a dependent group B with child C. Recreate B with the same ID and without its dependency on A, then run the delete's inverse. It inserts A, skips B, and inserts C under B. Inverting that successful insert only removes A because C is no longer in A's removal closure. This also leaves C behind if the restore ran during a bare History undo and the next inverse in the same run threw, causing History to roll back the restore.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/create.ts, packages/core/src/core/ops/delete.ts
- size: design
- cause: inverse removes one designated root instead of the recorded inserted IDs
- confidence: sure

## Cascade undo loses the deleted root's surviving sibling anchor
- where: packages/core/src/core/ops/delete.ts:82 (createDeleteOp)
- scenario: Roots are [P,A,B,C] and B depends on A. Delete A, then prepend N to the surviving roots before applying the inverse. Cascade capture gives A and B the surviving anchor C. Delete separately gives A the anchor B, overriding the cascade slot on restore. B is still absent when A is inserted, so A falls back to ordinal 1. The result is [N,A,P,B,C] instead of [N,P,A,B,C].
- evidence: read
- severity: medium
- size: function
- cause: designated root uses an immediate sibling that the same delete removes
- confidence: sure

## Arrangement rollback can read the pose after overwriting it
- where: packages/core/src/core/ops/arrange.ts:64 (createArrangeOp)
- scenario: A plain history adapter stores mutable records by ID, getNode returns the stored record, and setPose assigns its pose field. Arrange A from 10 to 20 and then write B, whose setter rejects the move. The first rollback closure captured A's pose after assigning it, so it writes 20 back. The operation throws with A still moved instead of restoring 10.
- evidence: read
- severity: medium
- size: line
- cause: rollback pose read after the write
- confidence: sure

## A failed reinsertion during cascade preservation leaves the deletion applied
- where: packages/core/src/core/ops/cascade.ts:141 (removeKeeping)
- scenario: Use bare core History with a persistence-backed adapter. Insert A while B already depends on A, then undo the insert. The adapter successfully removes A and cascades to B, but a transient storage error rejects its first attempt to reinsert B before it writes anything. The helper throws with both nodes gone, although the failing undo must leave both in place and History only unwinds ops that completed. Retrying the undo against an adapter with getRemovalClosure can then report a no-op because A is gone.
- evidence: read
- severity: medium
- size: design
- cause: removal and preservation writes lack a shared rollback boundary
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

<!-- done: 5 findings, files read: 12 -->
