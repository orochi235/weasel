# Findings: core.core.ops

## A delete op whose node is already gone still calls `removeNode`, and its undo inserts a node that was never there
- where: packages/core/src/core/ops/delete.ts:108 (createDeleteOp apply)
- scenario: one batch holds two deletes where the first one's removal closure already takes the second node. For example, `snapBackOrDelete` (editing) releases a dragged selection holding node `A` and connector `D`, where `D.dependsOn` names `A` and `A` sits above `D`. It emits `delete(A)`, `delete(D)` (topmost first; `outermost` filters only by parent, so a dependent stays a root). `delete(A)` cascades `D` away. Then `delete(D)` finds nothing: `captureCascade` returns `[]`, `captureSlot` returns `null`, and `a.removeNode('D')` still runs. On the scene adapter, `scene.remove` of an absent id goes through `removalClosure`/`removeSnapshot`'s `requireNode`, which throws, so the whole batch unwinds and nothing is deleted. On an adapter whose `removeNode` tolerates a missing id, apply returns `undefined` (counted as a mutation), and its inverse, an `insert` of the stale `node` with no `cascaded`, runs first on undo. That re-adds `D` before `A` exists, and the later `insert(A)` skips `D` because it is already present. Expected: deleting a node that is already gone is a reported no-op (`'noop'`), skips `removeNode`, and inverts to a no-op.
- evidence: read (delete.ts apply; sceneMutators.ts `removeNode` → `scene.remove`; treeEdits.ts `removeMany` → `removeSnapshot` → `store.requireNode`; snapBackOrDelete.ts:85-91)
- severity: medium
- fix: packages/core/src/core/ops/delete.ts
- size: function
- cause: no guard for an absent node before removal; stale inverse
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

<!-- done: 1 findings, files read: 24 -->
