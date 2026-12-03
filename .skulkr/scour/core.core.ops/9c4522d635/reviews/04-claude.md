## setPose's no-op fallback compares poses shallowly, so a nested pose (kernel3d's Pose3) is never seen as unchanged
- where: packages/core/src/core/ops/setPose.ts:36 (createSetPoseOp apply / poseShallowEqual)
- scenario: an adapter with no `getNode` (anything but a scene adapter) applies `createSetPoseOp({ id, from: p, to: structuredClone(p) })` where `p` is a `Pose3` `{ position, rotation, scale }`. `poseShallowEqual` compares `position` etc. by `===`, finds different objects, and the op reports a write, so history records an entry that changes nothing. Through `getNode` the same op compares with `sameValue` (structural) and is a no-op. One decision, two answers depending on which adapter the op is applied through.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/setPose.ts
- size: line
- cause: fallback uses shallow equality, getNode path uses sameValue
- confidence: sure

## Six ops never report a no-op through an adapter without `getNode`, while setText/setPose/setPath/setSelection fall back to comparing `from` with `to`
- where: packages/core/src/core/ops/setData.ts:28 (createSetDataOp apply); also setLayer.ts:31, setDependsOn.ts:33, setLayout.ts:42, nodeFlags.ts:28
- scenario: an app adapter with `setData`/`setLayer`/`setHidden`/… but no `getNode` applies `createSetLayerOp({ id, from: 'a', to: 'a' })` (or setHidden from false to false). `alreadyHolds` returns `null`, `held ? false : undefined` treats that as "wrote", and history pushes an undo entry that does nothing. `createSetTextOp` in the same situation answers `?? from === to` and reports the no-op. The fallback is decided per op, two different ways.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/setData.ts, packages/core/src/core/ops/setLayer.ts, packages/core/src/core/ops/setDependsOn.ts, packages/core/src/core/ops/setLayout.ts, packages/core/src/core/ops/nodeFlags.ts
- size: function
- cause: missing `?? same(from, to)` fallback after alreadyHolds
- confidence: sure

## setPath compares `params` shallowly, so a parametric shape whose params hold an array or object never reports a no-op
- where: packages/core/src/core/ops/setPath.ts:62 (fieldsEqual → shallowEqual)
- scenario: a `setPath` whose `to.params` is a fresh copy of the node's params with a nested value (e.g. `{ radii: [4, 4, 4, 4] }`) — the shape a re-emitted parametric edit produces — compares `radii` by `===`, fails, and the op is recorded as a change even though path, closed and params are all equal. The same op file uses `samePolygon` for structural path equality, and setData/setPose use `sameValue`; params alone get identity.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/setPath.ts
- size: line
- cause: shallow equality on nested params
- confidence: likely

## A reparent never reports a no-op, so moving a node to the parent and slot it already holds records an empty undo entry
- where: packages/core/src/core/ops/reparent.ts:84 (createReparentOp apply)
- scenario: `createReparentOp({ id, fromParentId: 'g', toParentId: 'g', toIndex: <its current index> })` (a drag that drops a child back where it started) calls `setParent` and `placeAt`, which finds `from === to` and writes nothing, yet `apply` returns `undefined`, so history pushes a "Reparent" entry whose undo changes nothing. Every other single-field op in the area reports `false` when the node already holds its target.
- evidence: read
- severity: low
- size: function
- cause: apply has no unchanged check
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
