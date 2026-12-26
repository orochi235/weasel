## Reparenting a child to its current slot writes two reorders
- where: packages/core/src/core/ops/reparent.ts:96 (createReparentOp)
- scenario: Apply an op asking to keep the first child of [a, b, c] at index 0 under its existing parent through the scene mutators. setParent moves a to the end, then placeAt moves it back. The op reports false after two real writes. With a bare scene adapter the intermediate order is observable and the two writes can each enter history.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/reparent.ts
- size: function
- cause: replay uses an implicit destination slot whose effect depends on the current parent
- confidence: sure

## Arrange undo restores the supplied pose after a newer pose was overwritten
- where: packages/core/src/core/ops/arrange.ts:56 (createArrangeOp)
- scenario: Build a recorded arrangement with a child's pose changing from x=0 to x=20, then move the child to x=10 before applying the arrangement. Apply reads x=10 for error rollback, but a successful apply followed by undo restores x=0. Undo should restore x=10, the pose the arrangement replaced.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/arrange.ts
- size: function
- cause: live prior pose is kept only for exception rollback
- confidence: sure

## A value op that wrote nothing can undo to a stale value
- where: packages/core/src/core/ops/alreadyHolds.ts:47 (priorFor)
- scenario: Build a setPose op for x=0 → x=10, let another writer bring the node to x=10, then push that op alongside a genuine change to a second node through createHistory with a scene mutator adapter. The pose op returns false, but history retains non-elidable no-ops in mixed batches. Undo applies its inverse and takes the first node to x=0 even though the batch never moved it.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/alreadyHolds.ts, packages/core/src/core/ops/setPose.ts and the other priorFor callers
- size: design
- cause: one prior value serves both replay intent and actual undo state
- confidence: sure

## A normalized selection no-op creates a history entry
- where: packages/core/src/core/ops/select.ts:29 (createSetSelectionOp)
- scenario: With group g selected, apply a selection op requesting g and its child c through a scene-backed selection adapter. The scene's outermost filter keeps [g], but the op compares [g] to the unfiltered [g, c] and reports a mutation, so history records a step that changed nothing.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/select.ts
- size: function
- cause: no-op detection compares the requested selection before normalization
- confidence: sure

## An arrangement that moves nothing still enters history
- where: packages/core/src/core/ops/arrange.ts:62 (createArrangeOp)
- scenario: Apply a nonempty recorded arrangement to a scene where each child already holds its destination pose, as can happen when applying a saved placement again. The scene layout setter leaves the poses alone, but the op reports a mutation solely because the array is nonempty. A history records an arrangement step despite no pose changing.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/arrange.ts
- size: function
- cause: mutation result is derived from requested writes instead of actual changes
- confidence: sure

## The write recorder accepts reparent operations the scene rejects
- where: packages/core/src/core/ops/writtenBy.ts:105 (createRecorder)
- scenario: Reparent a group under its own child in a batch that also poses the group. The recorder accepts the cycle and returns a proposed pose in the child's frame. The live scene refuses that reparent. A transform follower receives a proposed state the batch cannot produce instead of writtenBy returning null.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/writtenBy.ts
- size: function
- cause: recorder changes parent links without validating the destination
- confidence: sure

## The write recorder can run an anonymous op's first apply before the real commit
- where: packages/core/src/core/ops/writtenBy.ts:30 (writtenBy)
- scenario: A host supplies an anonymous op that captures the current pose on first apply, then uses that snapshot for undo. Calling writtenBy for preview consumes that first apply. If the live pose changes before the eventual commit, undo restores the pose read during preview instead of the one replaced by the commit.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/writtenBy.ts
- size: line
- cause: anonymous ops are probed by applying the original object
- confidence: sure

## Recorded layer changes leave descendants on their old layers
- where: packages/core/src/core/ops/writtenBy.ts:118 (createRecorder)
- scenario: A transform batch relayers a group, then runs an op that reads a child's layer to decide which siblings to reorder or what data to write. The scene relayers the whole subtree. The recorder relayers only the group, so the later op reads the old child layer and writtenBy can report different data from the commit.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/writtenBy.ts
- size: function
- cause: recorder models a subtree write as a single-node update
- confidence: sure

## Relayer undo flattens a group's original mix of layers
- where: packages/core/src/core/ops/setLayer.ts:36 (createSetLayerOp)
- scenario: A group on the lower layer has a child on an upper layer. Push a relayer to a third layer through a standalone createHistory using scene mutators. The scene changes both nodes to the third layer. Undo asks the adapter to relayer the group to its old layer, which also moves the child there, losing the child's original upper layer.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/setLayer.ts, packages/core/src/core/scene/sceneMutators.ts
- size: design
- cause: the inverse saves a single layer for a subtree-wide mutation
- confidence: sure

## Undoing a dependency retarget loses which old sources were hidden
- where: packages/core/src/core/ops/setDependsOn.ts:40 (createSetDependsOnOp)
- scenario: A path effect on sources [a, b] records source b as previously hidden in foundHidden. Push a retarget to [a, c] through a standalone createHistory using scene mutators. The scene drops b's foundHidden entry. Undo restores [a, b] but cannot recover the dropped entry, which is needed to preserve b's prior visibility when handing operands back.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/setDependsOn.ts, packages/core/src/core/scene/sceneMutators.ts
- size: design
- cause: undo records the source list without the data changed by retargeting
- confidence: sure

## Undo of a partially skipped cascade insert can delete an existing node
- where: packages/core/src/core/ops/create.ts:53 (createInsertOp)
- scenario: Replay a captured insert for group g and child c in a scene that already contains g but lacks c. Apply skips g and inserts c as specified. Undo deletes g along with c, so it destroys a group the op did not insert.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/create.ts
- size: design
- cause: inverse targets the original cascade root even when apply skipped it
- confidence: sure

## The write recorder keeps selected ids that the scene filters out
- where: packages/core/src/core/ops/writtenBy.ts:129 (createRecorder)
- scenario: A host batch selects a group and its child, then a registered op reads the selection and writes its length to node data. The scene selection contains only the group. The recorder keeps both ids and reports data derived from two selections.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/writtenBy.ts
- size: function
- cause: recorder selection only deduplicates ids
- confidence: sure

## The write recorder drops the data write caused by retargeting a path effect
- where: packages/core/src/core/ops/writtenBy.ts:119 (createRecorder)
- scenario: Probe the path-effect spine retarget op for an effect whose previous spine was recorded in foundHidden. The scene changes the dependency list and removes the old spine's foundHidden entry from the node data. The recorder only changes dependsOn and returns no entry for that node, so a caller inspecting the resulting data misses the change.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/writtenBy.ts
- size: function
- cause: recorder omits the scene adapter's companion data mutation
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
