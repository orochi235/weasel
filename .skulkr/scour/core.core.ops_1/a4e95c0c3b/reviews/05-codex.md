## A cascaded insert's inverse leaves restored nodes outside the root's current removal closure
- where: packages/core/src/core/ops/create.ts:111 (createInsertOp)
- scenario: Restore a captured target and its dependent by applying a delete's inverse. Before undoing that insertion in bare core history, change the restored dependent's reference to point at a different target. The inverse deletes only the original target and leaves the restored dependent in the scene. Undo should remove both ids the insertion added.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/delete.ts, packages/core/src/core/ops/cascade.ts
- size: design
- cause: inverse removes one root instead of the recorded inserted set
- confidence: sure

## Delete undo loses the root's surviving sibling anchor when its immediate neighbor also cascades
- where: packages/core/src/core/ops/delete.ts:82 (createDeleteOp)
- scenario: In the anchored cascade test's setup, use sibling order [x, a, c, b] with c depending on a. Delete a and then remove x untracked. Undo should restore [a, c, b]. The root's slot names the absent c, so it falls back to index 1 in [b]. The dependent uses its surviving anchor b, yielding [c, b, a].
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/create.ts
- size: function
- cause: root slot overrides the cascade entry's surviving anchor
- confidence: sure

## Failed arrangements leave earlier poses changed with the scene mutator adapter
- where: packages/core/src/core/ops/arrange.ts:64 (createArrangeOp)
- scenario: Apply an arrangement through bare core history with sceneMutators, moving an unlocked node first and a locked node second. Scene.get returns a live node and kit:setPose changes it in place. When the second write throws, rollback writes the first node's new pose back to itself because restore was read after the write. The first node should retain its original pose when the batch fails.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/arrange.ts
- size: line
- cause: rollback reads the live node after mutating it
- confidence: sure

## Rebuilding a reorder drops its recorded forward order
- where: packages/core/src/core/ops/reorder/index.ts:150 (createReorderOp)
- scenario: Apply a forward reorder to [a, b] to make [b, a], rebuild it from its saved args, and use invert().invert() before applying either inverse. The live op produces a write of [b, a]. The rebuilt op instead produces a write with no orders because its inverse received no prevOrders. Both versions should reproduce the recorded forward order.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/reorder/index.ts
- size: line
- cause: public factory omits wrote when forwarding arguments
- confidence: sure

## Failed cascade insertion can leave an inserted locked node behind
- where: packages/core/src/core/ops/create.ts:88 (createInsertOp)
- scenario: Capture a root and a later sibling that depends on it using a delete inside scene.unlocked. The root itself has locked: true. Lock the dependent's layer, then apply the delete's inverse through sceneMutators outside scene.unlocked. Adding the locked root is allowed on its unlocked layer. Adding the dependent is refused. Rollback calls scene.remove on the now-locked root, which also throws, leaving the root inserted after a failed apply.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/cascade.ts, packages/core/src/core/scene/sceneMutators.ts
- size: design
- cause: insert rollback uses ordinary lock-checked removal
- confidence: sure

## Restoring a kept node after a cascade drops its existing selection
- where: packages/core/src/core/ops/cascade.ts:140 (removeKeeping)
- scenario: In the fresh-insert test where M already depends on the absent x, select M on the scene and leave it selected while applying the insert through bare core history with sceneMutators. Undo removes x and cascades to M. The scene prunes M from selection during removal. removeKeeping reinserts M but its selection is lost, even though M is a node this inverse was meant to leave in place.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/create.ts, packages/core/src/core/scene/sceneMutators.ts
- size: design
- cause: preservation implemented by destructive removal and reinsertion
- confidence: sure

## A no-op move-to-index can undo a previous application
- where: packages/core/src/core/ops/reorder/index.ts:190 (createMoveToIndexOp)
- scenario: Apply a move-to-index op that takes [a, b] to [b, a]. Apply the same op again in a new bare-history batch that also changes a node's data. The second move reports false, but remains in the mixed entry and retains [a, b] as its inverse. Undoing the second batch changes the data back and moves a again. The order should stay at [b, a] until the first application is undone.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/reorder/index.ts
- size: line
- cause: no-op keeps the prior order snapshot and is not elided
- confidence: sure

## Serialized delete history loses registered node behaviors from its undo snapshot
- where: packages/core/src/core/ops/delete.ts:74 (createDeleteOp)
- scenario: Delete a clipped group through bare core history with sceneMutators, with its clipFromPose function registered in the scene. Save the history as JSON and restore it with the same registry. Undo reinserts the group without clipping. The delete stores the raw node in its args, so JSON drops the function and the inverse has no registry key to resolve. Live undo retains the function.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/create.ts, packages/core/src/core/ops/cascade.ts, packages/core/src/core/scene/sceneMutators.ts
- size: design
- cause: raw node snapshots used as serialized op arguments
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

<!-- done: 8 findings, files read: 12 -->
