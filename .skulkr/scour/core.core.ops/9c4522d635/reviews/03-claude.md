## Value ops check "already holds" against the live node but undo to the stated `from`, so a stale `from` is written back on undo
- where: packages/core/src/core/ops/setPose.ts:46 (createSetPoseOp invert); same shape in setData.ts:33, setText.ts:37, setPath.ts:59, setLayer.ts:35, nodeFlags.ts:32 (flagOp), setDependsOn.ts:38, setLayout.ts:47, select.ts:38
- scenario: each of these ops' `apply` comments that "a stated `from` can be stale" and reads the live node (via `alreadyHolds` / `getSelection`) to decide no-op, but `apply` never records what it actually replaced; `invert()` builds the reverse op from the caller's `from`. A caller whose `from` is stale (built at gesture start, then another write lands — e.g. a layout re-arrange or a second op in the same batch writing the same node first) commits `setPose(id, from: P0, to: P2)` while the node holds P1; undo writes P0, not P1. The same file family answers "what was there" two ways: `delete` and `reparent` re-observe the live state on apply and invert to that, these do not.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/setPose.ts, setData.ts, setText.ts, setPath.ts, setLayer.ts, nodeFlags.ts, setDependsOn.ts, setLayout.ts, select.ts
- size: function
- cause: invert uses caller-supplied `from` instead of the value observed at apply
- confidence: likely

## Reparent never reports a no-op, so a reparent to where the node already sits records an empty undo entry
- where: packages/core/src/core/ops/reparent.ts:85 (createReparentOp apply)
- scenario: dropping a node back into the parent it already has, at the slot it already holds (or with no `toSlot`, when `setParent` to the same parent changes nothing): `apply` returns `undefined`, which history counts as "mutated" (`entryOps.ts:81`), so an undo step that does nothing is pushed. Every sibling op with a cheap read (`reorder`, `moveToIndex`, `setChildOrder`, `setSelection`, the value ops) reports `false` in this case; `alreadyHolds.ts`'s doc names exactly this as the failure it prevents.
- evidence: read
- severity: low
- size: function
- cause: no live-parent/slot comparison before reporting
- confidence: sure

## A restored `arrange` op loses the scene's pose writer and writes through `adapter.setPose`
- where: packages/core/src/core/ops/arrange.ts:62 (registerKitOpFactory 'arrange')
- scenario: the scene builds arrange ops with `write = env.writePose` (`scene.ts:147`, which wraps `scene.setPose` in `poseWrites.layout(...)` so the write is logged as a layout write), and the op's own doc says the scene passes it "since not every adapter an edit is applied through can write poses". The registry factory rebuilds with `createArrangeOp(args)` — no `write` — so after `History.serialize()`/`restore()` undo/redo of an arrangement calls `adapter.setPose` directly: it throws on an adapter without `setPose`, and on the scene adapter the poses are logged as ordinary pose writes rather than layout writes, unlike the same step before the reload.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/arrange.ts, packages/core/src/core/scene/arrivalWindow.ts (or the scene's rebuildOp context)
- size: function
- cause: serializable factory cannot carry the bound `write` closure
- confidence: likely

## Delete's subtree walk duplicates children and puts them first when the adapter's nodes carry no `parent`
- where: packages/core/src/core/ops/delete.ts:78 (captureCascade)
- scenario: `DeleteAdapter` requires only `getNode`/`getChildren`/`removeNode`; `parentOf` reads `node.parent`. For an adapter with no `getRemovalClosure` whose nodes don't store `parent` (the walk branch exists for exactly such adapters), every walked node gets `parentOf === null`, so every one is a detach root: children get `indexIn(roots)` = -1 and sort before the deleted root, and each is emitted again inside the root's `emitSubtree`. Undo (`create.ts:50`) inserts the children at index -1 before their parent exists, then skips the second copies as already present.
- evidence: read
- severity: low
- size: function
- cause: detach-root test trusts `node.parent` instead of the walk's own parent edges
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

<!-- done: 4 findings, files read: 24 -->
