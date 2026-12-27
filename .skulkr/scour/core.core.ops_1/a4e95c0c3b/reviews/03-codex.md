## A rebuilt reorder loses the order needed to reverse its inverse
- where: packages/core/src/core/ops/reorder/index.ts:149 (createReorderOp)
- scenario: Move A forward in [A,B,C], serialize the applied op, and rebuild it through the default registry. Its inverse can restore [A,B,C], but inverting that inverse before it applies produces a write of [A,B,C] again instead of [B,A,C]. The same double inversion on the live op preserves [B,A,C].
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: factory wrapper drops serialized wrote
- confidence: sure

## The inverse of a partial cascade insert tries to remove its skipped root
- where: packages/core/src/core/ops/create.ts:111 (createInsertOp)
- scenario: Delete a source A and its dependent D on different layers, then re-add A alone and lock A's layer. Apply the delete's inverse through sceneMutators. It skips the present A and inserts D on the unlocked layer. Invert that insert and apply it. The inverse tries to remove A, which the scene refuses, and D remains in place. Removing D alone would undo the insert without touching the locked source.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/delete.ts, packages/core/src/core/ops/cascade.ts
- size: design
- cause: inverse names the nominal root instead of actual inserted IDs
- confidence: sure

## A delete anchors its target to a sibling the same cascade removes
- where: packages/core/src/core/ops/delete.ts:82 (createDeleteOp)
- scenario: Roots are [X,A,B,C], with B depending on A. Delete A through sceneMutators, which removes A and B, then remove X untracked before applying the inverse. A's separate slot names B, which has yet to be restored, so its original index 1 puts it after C. B then goes before C using its cascade anchor. The result is [B,C,A] instead of [A,B,C]. The cascade capture already found C as the surviving anchor for both nodes.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: primary slot overrides the surviving cascade anchor
- confidence: sure

## A locked skipped dependent prevents rollback of a failed cascade insert
- where: packages/core/src/core/ops/create.ts:86 (createInsertOp)
- scenario: Start with source S and dependents D and E, with distinct layers and roots in that order. Delete S through sceneMutators. Re-add D with its dependency on S, then lock both D's and E's layers. Apply the delete's inverse through the same adapter, as in create.test.ts's rollback case. It inserts S, skips D, and throws when adding E. Rollback tries to remove S, whose closure includes the locked D, so scene.remove refuses before doing anything. S stays inserted after the failed op. Rollback must take back S while leaving D in place.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/cascade.ts, packages/core/src/core/scene/sceneMutators.ts
- size: design
- cause: rollback attempts a full cascade through ordinary lock guards
- confidence: sure

## Arrangement rollback reads the pose after overwriting it
- where: packages/core/src/core/ops/arrange.ts:64 (createArrangeOp)
- scenario: Use createHistory with sceneMutators and apply an arrangement that first moves A and then tries to move B on a locked layer. The first write updates the same node object returned by getNode. When B's write throws, A's rollback writes A's new pose again, leaving A moved after the arrangement failed. It should restore the pose A held before the write.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: live pose snapshot read after in-place write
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
