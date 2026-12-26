## Cascaded insert undo deletes nodes the insert skipped
- where: packages/core/src/core/ops/create.ts:53 (createInsertOp)
- scenario: Apply a cascaded insert for a group and its missing child to an adapter that already holds the group. The insert skips the group and restores the child. Its inverse deletes the group along with the child, taking pre-existing children with it. Undo should restore the pre-insert tree.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/delete.ts
- size: design
- cause: inverse ignores the actual inserted set
- confidence: sure

## Cascaded insert reports a change when every node is already present
- where: packages/core/src/core/ops/create.ts:51 (createInsertOp)
- scenario: Apply a cascaded insert through standalone history to a store that already holds every entry. The loop skips every write and returns undefined, which history treats as a mutation. An undo entry is created whose inverse can delete the existing group and its children.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/create.ts
- size: function
- cause: no-op branch returns mutation signal
- confidence: sure

## Reorder undo throws when a former sibling has gone away
- where: packages/core/src/core/ops/reorder/index.ts:125 (createPartitionedReorderOp)
- scenario: Bring B forward in [A, B, C], then remove A outside the standalone history entry. Undo sends [A, B, C] to sceneMutators.setChildOrder, which rejects missing A. Restoring B relative to surviving C should neither require A nor block undo. The moveToIndex inverse supplies the same unchecked snapshot.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/reorder/setChildOrder.ts
- size: design
- cause: inverse replays a strict full sibling snapshot
- confidence: sure

## A stale value op can undo a write it never made
- where: packages/core/src/core/ops/alreadyHolds.ts:47 (priorFor)
- scenario: The adapter already holds text "Draft 2". Apply a batch containing setText from "Draft 1" to "Draft 2" alongside an actual pose change. The text op reports false but retains "Draft 1" as its inverse target. History keeps non-elidable no-ops in a mixed entry, so undo rewrites the text to "Draft 1". The same helper is used by the pose, data, path, layer, layout, dependency, and flag ops.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/setText.ts, packages/core/src/core/ops/setPose.ts, packages/core/src/core/ops/setData.ts, packages/core/src/core/ops/setPath.ts, packages/core/src/core/ops/setLayer.ts, packages/core/src/core/ops/setLayout.ts, packages/core/src/core/ops/setDependsOn.ts, packages/core/src/core/ops/nodeFlags.ts
- size: design
- cause: retained no-op has a mutating inverse
- confidence: sure

## A stale selection op can restore a selection it never replaced
- where: packages/core/src/core/ops/select.ts:31 (createSetSelectionOp)
- scenario: Build an edit and selection op while A is selected, with B as the destination. Select B before applying the batch. The edit changes the document and the selection op reports false, but the mixed entry retains the selection op with A as its inverse. Undo can select A even though B was selected before the batch, on an adapter that owns selection outside the scene history's selection tracking.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/select.ts
- size: function
- cause: retained no-op uses stale selection snapshot
- confidence: sure

## Selection no-op detection ignores scene selection normalization
- where: packages/core/src/core/ops/select.ts:29 (createSetSelectionOp)
- scenario: With group G selected, apply a selection op asking for G and its child. The default adapter delegates to scene selection, which keeps only G. The op compares the unfiltered request with the previous selection, returns undefined, and can create an undo entry although selection never changed.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/select.ts
- size: function
- cause: compares requested selection instead of applied selection
- confidence: sure

## Recorder leaves a relayered group's descendants on their old layers
- where: packages/core/src/core/ops/writtenBy.ts:118 (createRecorder)
- scenario: Relayer a group from base to top, then run a registered op that reads its child's layer with getNode and writes that layer into another node's data. The recorder predicts base. The scene adapter moves the descendants to top too, so the real batch writes top.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/fieldEdits.ts
- size: function
- cause: recorder models a subtree edit as a single-node edit
- confidence: sure

## Recorder accepts pose writes after an invalid reparent
- where: packages/core/src/core/ops/writtenBy.ts:105 (createRecorder)
- scenario: Pass writtenBy a reparent of a group into its own child followed by a pose change. The recorder returns a pose under the child as if the batch could run. The scene refuses the cycle before the pose write, so the batch should yield no prediction.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/treeEdits.ts
- size: function
- cause: recorder skips the scene's parent validation
- confidence: sure

## Recorder keeps selected descendants a scene would filter out
- where: packages/core/src/core/ops/writtenBy.ts:129 (createRecorder)
- scenario: Select a group and its child in a batch, then run a registered op that copies getSelection into a node's data. The recorder predicts both ids. The default scene adapter keeps the outermost ids, so the real data contains only the group.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/sceneSelection.ts
- size: function
- cause: selection recorder only deduplicates ids
- confidence: sure

## JSON-restored polygon ops carry broken geometry buffers
- where: packages/core/src/core/ops/setPath.ts:47 (createSetPathOp)
- scenario: Apply a polygon edit with ordinary PolygonPath commands and coords, then JSON-round-trip the standalone history snapshot. JSON turns Uint8Array and Float32Array into objects with numeric keys and no length. The registry rebuild forwards these objects as path buffers, so undo or redo hands the path adapter malformed geometry instead of restoring a polygon.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/registry.ts
- size: function
- cause: op args contain typed buffers without a JSON codec
- confidence: sure

## Undo can restore a cascaded dependent on the wrong side of a surviving sibling
- where: packages/core/src/core/ops/delete.ts:102 (captureCascade)
- scenario: Root order is [X, A, B, C, D], with C depending on A. Delete A through the op, which takes C too, then remove X separately before undo. A comes back before its surviving anchor B. C uses its old ordinal 3 and lands after D, although its former successor D is still present and could anchor it.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/create.ts
- size: design
- cause: only the primary node's slot retains a sibling anchor
- confidence: sure

## Recorded arrangement undo can overwrite a pose it never replaced
- where: packages/core/src/core/ops/arrange.ts:67 (createArrangeOp)
- scenario: Build an arrangement with a recorded move from x=0 to x=20. Before applying it through standalone history, another edit moves the node to x=10. Apply reads x=10 for failure rollback, but successful undo uses the original x=0. It should restore x=10, the pose the arrangement actually replaced.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/arrange.ts
- size: function
- cause: observed prior pose is retained only for failure rollback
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
packages/core/src/core/ops/writeWithRollback.ts
packages/core/src/core/ops/writtenBy.ts

<!-- done: 12 findings, files read: 25 -->
