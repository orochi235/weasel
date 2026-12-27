## An insert inverse can delete a root the insert skipped
- where: packages/core/src/core/ops/create.ts:104 (createInsertOp)
- scenario: A cascaded insert restores a missing child under a group that is already present, as can happen when replaying a delete inverse after the group was restored separately. Apply skips the group and inserts the child. Invert still targets the group, and the delete removes both. Undo should remove only the child.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/delete.ts
- size: design
- cause: inverse targets the declared root instead of the actual inserted ids
- confidence: sure

## A delete inverse can restore its root on the wrong side of a surviving sibling
- where: packages/core/src/core/ops/delete.ts:81 (createDeleteOp)
- scenario: Root order is [a, b, c, target, dependent, tail, last], and dependent depends on target. Delete target, then remove a and b before applying the inverse. The target's captured slot points to dependent, which is still absent when target is reinserted, so the original ordinal places target after last. The cascade snapshot already captures tail as the surviving anchor, which would put target and dependent before tail.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/create.ts
- size: line
- cause: the root's separately captured slot overrides its cascade-aware slot
- confidence: sure

## Rebuilding a reorder drops the order its apply wrote
- where: packages/core/src/core/ops/reorder/index.ts:149 (createReorderOp)
- scenario: Apply Bring forward on a in [a, b], producing [b, a], and round-trip the op through the registry. Inverting the rebuilt op twice before applying either inverse produces a fitted order of [a, b], so replay leaves the original order in place. The same double inversion on the live op produces [b, a].
- evidence: read
- severity: low
- fix:
- size: line
- cause: the public factory drops serialized wrote
- confidence: sure

## Arrangement rollback rereads the pose after overwriting it
- where: packages/core/src/core/ops/arrange.ts:64 (createArrangeOp)
- scenario: Apply an arrangement directly through sceneMutators, or through a standalone history using that adapter. The first placement moves an unlocked node and the second targets a locked node, so it throws. The adapter returns the live node object and updates its pose in place. The rollback reads the new pose from that object and writes it again, leaving the first node moved after the failed operation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: rollback value is read after the write
- confidence: sure

## A no-op flag write in a mixed batch can change a node during undo
- where: packages/core/src/core/ops/nodeFlags.ts:31 (flagOp)
- scenario: Build a batch to hide two visible nodes. A separate edit hides the first before the batch applies. Its flag op reports no change, but history retains it because the second hide changed state and the first op is not elidable. Undo shows both nodes, taking back the separate edit to the first node as well. The same sequence applies to locking.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: an unchanged flag write keeps an actionable inverse in a mixed batch
- confidence: sure

## A locked dependent prevents rollback of a failed cascade insert
- where: packages/core/src/core/ops/cascade.ts:141 (removeKeeping)
- scenario: In the cascade-insert rollback sequence covered by create.test.ts, restore and lock the skipped dependent D before retrying the cascade insert. Apply inserts S, skips D, and throws inserting E on its locked layer. Rollback calls scene.remove(S), which checks locks across its closure and refuses to remove D. S is left present after the failed apply. Likewise, a standalone history cannot undo a successful fresh insert when an already-locked node was waiting on its id.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/create.ts, packages/core/src/core/scene/sceneMutators.ts, packages/core/src/core/scene/treeEdits.ts
- size: design
- cause: selective removal first tries to delete the nodes it intends to keep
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

<!-- done: 6 findings, files read: 12 -->
