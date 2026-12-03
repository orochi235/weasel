## A delete op whose node an earlier op in the same batch already cascaded away throws (scene) and, elsewhere, undoes into a phantom insert
- where: packages/core/src/core/ops/delete.ts:108 (createDeleteOp apply)
- scenario: Batch `[delete(A), delete(E)]` where E is a dependent of A (a connector on A), or a node in A's subtree. `delete(A)` cascades E through `getRemovalClosure`; `delete(E)` then finds nothing: `captureCascade` returns `[]`, `captureSlot` returns null, and it still calls `a.removeNode(E)`. Through `sceneMutators` that is `scene.remove` → `removeMany` → `requireNode` throws "not in the scene", so the whole batch rolls back and the delete fails. Reached by `snapBackOrDelete` (packages/editing/src/actions/move/behaviors/snapBackOrDelete.ts:85), which issues one `ops.delete` per dragged root sorted topmost-first: dragging a node and its connector off-canvas with the node above the connector deletes nothing. On an adapter whose `removeNode` tolerates a missing id, the op instead records an entry whose `invert()` is a plain `createInsertOp` of the stale `node` copy (no `cascaded`, no `getNode` check), so undo re-inserts E before A is back (under a parent that is absent if E was A's child), and A's cascaded insert then skips E. Expected: a delete whose node is already gone reports a no-op and inverts to nothing, the way `Scene.removeMany` absorbs an id another one cascades away.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/delete.ts
- size: function
- cause: no absent-node guard in delete apply
- confidence: likely

## A `setLayout` op naming its layout by registry key never reports a no-op, so re-picking the current layout pushes an empty undo entry
- where: packages/core/src/core/ops/setLayout.ts:41 (createSetLayoutOp apply)
- scenario: Container C has layout `stack` (scene stores the resolved strategy, packages/core/src/core/scene/fieldEdits.ts:116-123). Apply `createSetLayoutOp({ id: C, from: 'stack', to: 'stack' })`, the form the op's own doc recommends for persisted histories. `held` is `false` for any string `to`, so apply returns `undefined`; the scene's `setLayout` returns early (`from === to`) and records no kit op, and per `alreadyHolds`' doc an op that caused no kit op is kept as one that wrote outside the scene, so history gets an undo step that does nothing. Expected: no entry, as with a strategy-valued `to`.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/setLayout.ts, packages/core/src/core/scene/sceneMutators.ts (expose the key's strategy or a layout-key read)
- size: function
- cause: key form cannot be resolved by the op
- confidence: likely

## An `arrange` op rebuilt from a serialized history drops the scene's `write` and replays through plain `adapter.setPose`
- where: packages/core/src/core/ops/arrange.ts:62 (registerKitOpFactory 'arrange')
- scenario: The scene builds its arrange op with `write = env.writePose`, which wraps `scene.setPose` in `poseWrites.layout(...)` so the writes carry origin `'layout'` (packages/core/src/core/scene/scene.ts:147, poseWrites.ts:127), and the doc says this exists because "not every adapter an edit is applied through can write poses". After `History.serialize()`/`restore()`, the registry factory calls `createArrangeOp(args)` with no `write`, so undo/redo of a restored layout arrangement writes through `adapter.setPose`: the writes are reported with a non-layout origin, and on an adapter without `setPose` the replay throws. Expected: a restored arrange writes the same way the live one did.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/arrange.ts, packages/core/src/core/scene (scene registers its own 'arrange' factory or passes write via rebuild context)
- size: function
- cause: write callback not serializable, factory has no substitute
- confidence: likely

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

<!-- done: 3 findings, files read: 24 -->
