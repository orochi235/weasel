## A no-op value write can overwrite a newer value on undo
- where: packages/core/src/core/ops/alreadyHolds.ts:47 (priorFor)
- scenario: Build a data edit from A to B, then let another edit install B before pushing the prepared edit together with a real edit to a second node through createHistory. The first op reports a no-op but keeps A as its inverse destination. History retains this op in the mixed entry because it does not set elideNoop. Undo then writes A over B, even though the entry never changed the first node.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/setData.ts, packages/core/src/core/ops/setPose.ts, packages/core/src/core/ops/setPath.ts, packages/core/src/core/ops/setText.ts, packages/core/src/core/ops/setLayer.ts, packages/core/src/core/ops/setLayout.ts, packages/core/src/core/ops/setDependsOn.ts, packages/core/src/core/ops/nodeFlags.ts
- size: design
- cause: no-op inverse still uses the stale caller baseline
- confidence: sure

## Undo of a no-op selection write restores a stale selection
- where: packages/core/src/core/ops/select.ts:30 (createSetSelectionOp)
- scenario: A batch pairs a pose edit with a prepared selection op from [a] to [b]. If the user has already selected [b] when the batch is pushed through createHistory, the selection op reports a no-op but remains in the mixed entry. Undo switches selection to [a] even though this entry started and ended with [b].
- evidence: read
- severity: medium
- fix:
- size: line
- cause: no-op retains the supplied inverse selection
- confidence: sure

## Undo of a cascade restore can delete nodes that the restore skipped
- where: packages/core/src/core/ops/create.ts:53 (createInsertOp)
- scenario: Push a cascaded insert with a group already present and one missing child. Apply skips the group and inserts the child as documented. Undo uses a delete of the group and removes the pre-existing group and its children instead of removing only what apply inserted. If every entry was present, apply still reports a change and creates an undo entry that deletes the existing group.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: inverse uses the requested root instead of tracking inserted nodes
- confidence: sure

## A recorded arrangement can undo to an outdated pose
- where: packages/core/src/core/ops/arrange.ts:61 (createArrangeOp)
- scenario: Queue a recorded arrangement from x=0 to x=20, then move the node to x=10 before applying it through createHistory. Apply reads x=10 and would restore it if a later placement in the same op threw, but discards it after success. Undo writes x=0 even though the arrangement replaced x=10.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the live prior pose is saved only for immediate rollback
- confidence: sure

## An unchanged arrangement creates an undo entry
- where: packages/core/src/core/ops/arrange.ts:62 (createArrangeOp)
- scenario: Replay a recorded arrangement after the node already reached its destination pose. The adapter can write nothing and the op still reports a change because placed is nonempty. In core history this records an undo step that can move the node back to the old from pose.
- evidence: read
- severity: low
- fix:
- size: function
- cause: counts requested placements instead of effective writes
- confidence: sure

## A failed undo of a directional reorder can change the order
- where: packages/core/src/core/ops/reorder/index.ts:133 (createPartitionedReorderOp)
- scenario: In core history, push a batch whose later op brings a forward from [a,b,c] to [b,a,c] and whose earlier op can fail on undo. Change the order outside that history to [b,c,a]. Undo first restores [a,b,c], then hits the earlier inverse's failure. Rollback runs the original directional command and leaves [b,a,c]. A failed undo should leave [b,c,a].
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the inverse replaces the exact order it captured with a fresh relative reorder
- confidence: sure

## Moving to a sibling index has the same rollback error after a failed undo
- where: packages/core/src/core/ops/reorder/index.ts:213 (createMoveToIndexOp)
- scenario: Push a batch ending with a move of a to index 1 from [a,b,c], then independently set the order to [b,c,a]. If undo restores [a,b,c] and then an earlier inverse throws, rollback re-executes the move to index 1, producing [b,a,c] instead of the order held at the start of undo.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the inverse overrides exact snapshot rollback with the original index command
- confidence: sure

## A reparent to the end can replay at the beginning after JSON restore
- where: packages/core/src/core/ops/reparent.ts:50 (placeAt)
- scenario: Move a node into a group with siblings using toIndex: Infinity, the end-of-list convention also used in scene ordering. Serialize the undone entry through JSON and restore it. Infinity in the destination slot becomes null, which passes resolveSlot's nonnegative test. Math.min then coerces it to zero, so redo puts the node before the group's other children.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/slot.ts
- size: line
- cause: the destination ordinal is not normalized before serialization
- confidence: sure

## The write recorder drops the resize anchor and reports an unquantized pose
- where: packages/core/src/core/ops/writtenBy.ts:61 (createRecorder)
- scenario: On a scene with an output grid and an anchored resize, run the path-edit transform follower over a setPose op. The recorder puts the raw destination pose into the follower's view. The commit quantizes the pose with the resize anchor, so the follower can compute its edits against a different position and size from the committed geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the recorder does not model the stored-pose write or forward its options
- confidence: likely

## The write recorder accepts reparenting under a missing container
- where: packages/core/src/core/ops/writtenBy.ts:105 (createRecorder)
- scenario: Build a reparent and pose batch while group g exists, then remove g before evaluating the batch. writtenBy stages the moved node under g and returns a pose in g's frame. The scene's move rejects the missing parent. writtenBy should give its unreadable result rather than expose a frame the batch cannot produce.
- evidence: read
- severity: low
- fix:
- size: function
- cause: staged parent changes do not validate the destination
- confidence: sure

## Polygon path ops lose their command buffers in JSON history
- where: packages/core/src/core/ops/setPath.ts:47 (createSetPathOp)
- scenario: Push a setPath edit between two polygons through core createHistory, save the history through JSON, and restore it. The op puts the PolygonPath typed arrays directly into args. JSON turns them into numeric-keyed objects with no length and the built-in factory passes them through unchanged. Undo passes that malformed path to setPath instead of restoring the original polygon.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/registry.ts
- size: function
- cause: the wire form uses live typed arrays without an encoding and revival step
- confidence: sure

## Undoing a fresh insert removes pre-existing dependents
- where: packages/core/src/core/ops/create.ts:61 (createInsertOp)
- scenario: A scene already holds a derived mark referring to an id that will be inserted later, a case anticipated by treeEdits.addPayload's dependedBy capture. Apply an insert for that id through core createHistory with sceneMutators. Undo calls createDeleteOp, whose removeNode takes the dependent along with the insert. Undo should restore the prior scene, including the mark that was already there.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/delete.ts, packages/core/src/core/scene/sceneMutators.ts
- size: design
- cause: inverse uses a general cascade delete without remembering prior dependents
- confidence: sure

## Reading an unnamed op can consume state needed by its real apply
- where: packages/core/src/core/ops/writtenBy.ts:30 (writtenBy)
- scenario: Give a path-edit transform follower an unnamed custom op that records a first-apply pose in a closure to produce its inverse. writtenBy applies the original op to its recorder, so the next apply uses state captured during the prediction. If the document changed between predictions and commit, undo can restore the earlier pose, even though this is the op's first real apply.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unnamed ops run directly on the recorder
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

<!-- done: 13 findings, files read: 25 -->
