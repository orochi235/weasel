## A delete op whose node an earlier op in the batch already cascaded away throws, and its undo would re-insert a stale copy
- where: packages/core/src/core/ops/delete.ts:117 (createDeleteOp apply)
- scenario: `snapBackOrDelete` (packages/editing/src/actions/move/behaviors/snapBackOrDelete.ts:85) emits one `ops.delete` per dragged root, topmost first. Drag A and D off the canvas where D `dependsOn` A and A is topmost: A's delete takes D through `getRemovalClosure`, then D's delete runs. `captureCascade` finds nothing (`getNode(D)` is undefined), `captureSlot` returns null, and `a.removeNode(D)` is still called; through `sceneMutators` that is `scene.remove(D)` → `removalClosure` → `removeSnapshot` → `store.requireNode(D)`, which throws, so the whole batch aborts. On an adapter whose `removeNode` tolerates a missing id, the op reports a mutation, and its inverse (an insert of the snapshot node with no `cascaded`) runs first on undo, adding D before A exists; A's cascade then skips D as already present, so D comes back from the build-time snapshot, not as it was removed. Expected: when the capture finds no node, the op removes nothing, reports `'noop'`/`false`, and inverts to nothing.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/delete.ts
- size: function
- cause: removeNode and invert run unconditionally on an empty capture
- confidence: likely

## Ops disagree on what "already holds `to`" means when the adapter has no `getNode`
- where: packages/core/src/core/ops/nodeFlags.ts:29 (flagOp apply)
- scenario: an adapter without `getNode`, with an op whose `from === to`. `setText`, `setPose`, `setPath` and `setSelection` fall back to comparing `from` with `to` and report a no-op, so history records no entry. `setHidden`/`setLocked` (nodeFlags.ts:29), `setData` (setData.ts:29), `setLayer` (setLayer.ts:31) and `setDependsOn` (setDependsOn.ts:34) take `alreadyHolds`'s `null` as "changed" and record an undo entry that does nothing. `setPose` also uses two different equalities: deep `sameValue` through `getNode` (setPose.ts:36) but `poseShallowEqual` in the fallback, so a nested pose (for example a 3D pose with an inner object) equal to `from` counts as changed only on the fallback path. Expected: one rule for all ops, either a `from`-vs-`to` fallback everywhere with the same equality the `getNode` path uses, or none.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/nodeFlags.ts, packages/core/src/core/ops/setData.ts, packages/core/src/core/ops/setLayer.ts, packages/core/src/core/ops/setDependsOn.ts, packages/core/src/core/ops/setPose.ts, packages/core/src/core/ops/alreadyHolds.ts
- size: function
- cause: the no-getNode fallback is decided per op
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

<!-- done: 2 findings, files read: 24 -->
