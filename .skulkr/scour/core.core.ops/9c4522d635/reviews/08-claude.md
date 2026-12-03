# Findings: core.core.ops

## A delete op for a node an earlier op in the batch already cascaded away throws, so the whole batch rolls back
- where: packages/core/src/core/ops/delete.ts:108 (createDeleteOp apply)
- scenario: A batch holds `delete(A)` and then `delete(E)`, where E derives from A (`dependsOn: [A]`) or otherwise falls in A's removal closure. `snapBackOrDelete` builds that kind of batch (packages/editing/src/actions/move/behaviors/snapBackOrDelete.ts:85): it reduces only to subtree roots, not to dependents, and sorts topmost first. So in a diagram drag-delete where a node is painted above its edge, the batch deletes the node first, then the edge. `pathEditCommits` builds one delete per removed node, which can produce the same batch. In that batch, `delete(A)` cascades E away. `delete(E)` then captures nothing, because `getNode(E)` is undefined, and calls `removeNode(E)`. That becomes `scene.remove`, then `removeMany([E])`, which "Throws if any id is not in the scene" (packages/core/src/core/scene/types.ts:146). The history rolls the batch back and the delete never happens. It should report a no-op for an absent node, the way `removeMany` absorbs "an id that another one would cascade away". With an adapter whose `removeNode` tolerates a missing id, the op instead inverts to an insert of the stale `node` copy with no `cascaded`. Undo then re-inserts E under a parent that is not back yet, before A's own inverse runs.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/delete.ts
- size: function
- cause: no "already gone" guard in delete apply/invert
- confidence: likely

## A restored history rebuilds `arrange` ops without the scene's pose writer
- where: packages/core/src/core/ops/arrange.ts:62 (registerKitOpFactory 'arrange')
- scenario: An edit moves nodes into a laid-out container, so the scene appends `createArrangeOp({}, settle, env.writePose)` (arrivalWindow.ts:161). The history is then serialized and restored. The registered factory rebuilds the op as `createArrangeOp(args)` with no `write`. Undo and redo of that entry then write each pose through `adapter.setPose` instead of the scene's `writePose`, which wraps the write in `poseWrites.layout(...)` (scene.ts:147). The restored entry therefore records its arranged poses as ordinary pose writes, not layout writes. On an adapter the history applies through that has no `setPose`, the very case the `write` parameter exists for ("not every adapter an edit is applied through can write poses"), the call throws a TypeError and undo fails. A rebuilt op should behave like the original.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/arrange.ts, packages/core/src/core/scene/arrivalWindow.ts (or the scene's op registry)
- size: design
- cause: non-serializable `write` closure lost on rebuild
- confidence: likely

## setPose answers "is the pose already `to`" two ways: deep through `getNode`, shallow by reference without it
- where: packages/core/src/core/ops/setPose.ts:36 (createSetPoseOp apply / poseShallowEqual)
- scenario: Take an adapter with no `getNode` and a nested pose, such as kernel3d's `Pose3` with `position`/`rotation` sub-objects, or any pose rebuilt from JSON. Pass `from` and `to` that are equal in value but are different objects. `poseShallowEqual` compares the sub-objects by reference, so it reports a change, and history records an entry for a write that changed nothing. The live-node path uses `sameValue`, which is deep, and would call the same write a no-op. One equality should serve both paths (`sameValue(from, to)`). setPath repeats the pattern with its own private `shallowEqual` for `params` (setPath.ts:78).
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/setPose.ts, packages/core/src/core/ops/setPath.ts
- size: line
- cause: duplicate shallow comparer instead of sameValue
- confidence: sure

## The no-op fallback on `from` exists in some ops and not in others
- where: packages/core/src/core/ops/setData.ts:28, setLayer.ts:30, setDependsOn.ts:33, setLayout.ts:41, nodeFlags.ts:28
- scenario: When the adapter has no `getNode`, `alreadyHolds` returns `null`. setPose, setText, setPath and setSelection then fall back to comparing `from` with `to`, but setData, setLayer, setDependsOn, setLayout, setHidden and setLocked treat `null` as "changed". So `createSetLayerOp({ id, from: 'a', to: 'a' })` applied through a plain adapter records an undo entry, while `createSetTextOp({ from: 'x', to: 'x' })` through the same adapter does not. That is the same decision answered two ways across sibling ops.
- evidence: read
- severity: low
- fix: the five files named
- size: line
- cause: inconsistent `?? from-vs-to` fallback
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

<!-- done: 4 findings, files read: 24 -->
