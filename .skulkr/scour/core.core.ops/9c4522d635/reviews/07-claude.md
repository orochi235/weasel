# Findings: core.core.ops

## A rebuilt `arrange` op writes through `adapter.setPose` instead of the scene's layout-labeled `writePose`
- where: packages/core/src/core/ops/arrange.ts:62 (registerKitOpFactory 'arrange')
- scenario: the scene appends `createArrangeOp({}, settle, env.writePose)` (arrivalWindow.ts:161). `env.writePose` is `poseWrites.layout(() => scene.setPose(...))` (scene.ts:147), so the scene logs the writes as layout-made. A history that is serialized and restored rebuilds the op through the registry as `createArrangeOp(args)` with no `write`. Undo or redo of that step then sends every pose through `adapter.setPose` as a plain pose write. That is not layout-labeled, and on an adapter with no `setPose` it throws. The op's own doc says the scene passes `write` because not every adapter can write poses, and a restore drops it. It should replay the same way the live op does.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/arrange.ts, packages/core/src/core/scene/scene.ts (or wherever the scene's restore resolves ops)
- size: function
- cause: `write` is a closure that never reaches the registry factory
- confidence: likely

## Deleting a node an earlier delete in the same batch already cascaded away throws and aborts the batch
- where: packages/core/src/core/ops/delete.ts:110 (createDeleteOp apply)
- scenario: a batch `[delete(A), delete(E)]` where E depends on A (or sits in A's subtree) and the caller did not filter E out. `delete(A)` takes E through `getRemovalClosure`. `delete(E)` then finds nothing (`captureCascade` returns `[]`, because `removalClosure` hands back absent ids unchanged and `getNode` misses), and still calls `a.removeNode(E)`. `scene.remove` on a missing id throws, so the all-or-nothing apply unwinds the whole edit. Selecting a shape and the edge attached to it, then deleting, is ordinary use. The op should report a no-op when the node is already gone, as `placeAt` does in reparent.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/delete.ts
- size: line
- cause: no presence check before `removeNode`
- confidence: likely

## No-op detection falls back to `from === to` in some ops and to "mutated" in others
- where: packages/core/src/core/ops/setData.ts:29 (createSetDataOp apply); also setLayer.ts:31, setDependsOn.ts:33, setLayout.ts:41, nodeFlags.ts:29
- scenario: an adapter with no `getNode` makes `alreadyHolds` return `null`. setText, setPose, setPath and setSelection then fall back to comparing `from` with `to` and report a no-op. setData, setLayer, setDependsOn, setLayout, setHidden and setLocked turn `null` into "mutated" (`held ? false : undefined`). So `setData({from: d, to: d})`, or `setHidden({from: true, to: true})`, pushes an undo entry that changes nothing through the same adapter where `setText({from: 'a', to: 'a'})` pushes none. One decision is answered two ways.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/alreadyHolds.ts, setData.ts, setLayer.ts, setDependsOn.ts, setLayout.ts, nodeFlags.ts
- size: function
- cause: fallback not shared through `alreadyHolds`
- confidence: sure

## The `from`/`to` fallback compares shallowly where the node read compares deeply
- where: packages/core/src/core/ops/setPose.ts:46 (poseShallowEqual); packages/core/src/core/ops/setPath.ts:83 (shallowEqual for params)
- scenario: setPose checks the node with `sameValue` (deep) but falls back to `poseShallowEqual` (one level). A nested pose, such as a 3D pose `{ position: {x,y,z}, ... }` or any pose holding an array, with equal but distinct `from`/`to` objects, counts as a no-op when `getNode` exists and as a change when it does not. setPath compares `params` with `shallowEqual` in both cases, so parametric params holding an array or object (for example a list of radii) are never seen as unchanged, and an unchanged write records an entry. These should use `sameValue`, the scene's own equality.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/setPose.ts, packages/core/src/core/ops/setPath.ts
- size: function
- cause: hand-rolled shallow equality beside `sameValue`
- confidence: sure

## `writtenBy` drops the pose or data a batch writes to a node it also inserts
- where: packages/core/src/core/ops/writtenBy.ts:22 (writtenBy, `current`/`write`)
- scenario: ops `[insert(N), setPose(N, p)]`. The recorder's `insertNode` is a no-op, so `current('N')` finds N in neither `after` nor the scene and returns `null`, and `write` silently drops the pose. The result has no entry for N, though the doc excludes only a node that is "only … inserted". A caller such as `writesLocked` or `posesMovedBy` misses that write. `insertNode` should seed `after` with the inserted node's pose and data.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/writtenBy.ts
- size: line
- cause: recorder `insertNode` is a no-op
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

<!-- done: 5 findings, files read: 24 -->
