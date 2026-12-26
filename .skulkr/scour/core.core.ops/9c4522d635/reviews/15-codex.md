## Arrangement undo restores the requested baseline after overwriting a newer pose
- where: packages/core/src/core/ops/arrange.ts:56 (createArrangeOp)
- scenario: Build a replayable arrangement from x=10 to x=30. Before it applies, another edit moves the node to x=20. The adapter can read x=20 and the failure rollback would restore it, but a successful apply followed by invert restores x=10. Undo should restore x=20, the pose this apply replaced.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/arrange.ts
- size: function
- cause: live before-state is used only for failure rollback
- confidence: sure

## Rolling back a cascade insertion can delete a node the insertion skipped
- where: packages/core/src/core/ops/create.ts:56 (createInsertOp)
- scenario: Undo a delete of source S and its dependents D and E after D has already been restored independently. The scene allows a node to name a source before it exists, as treeEdits.addPayload's dependedBy capture documents. The insert skips D, restores S, and then fails to restore E because E's destination layer is locked. The compensating remove of S cascades to D. D existed before the apply and should survive the failed undo.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/create.ts, packages/core/src/core/scene/sceneMutators.ts
- size: design
- cause: cascade removal used as an insert compensator
- confidence: sure

## Undo during a delete animation leaves the deletion scheduled
- where: packages/core/src/core/ops/create.ts:53 (createInsertOp)
- scenario: Use core history with a scene-backed adapter wrapped by the documented animateLifecycle with exitTo and a nonzero duration. Delete a node and undo before its exit ends. Delete captured a nonempty cascade, but the node is still readable during the exit, so the inverse skips it. The skipped insertNode call is what would have hastened the exit and put the node back. The animation finishes and removes the node after undo.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/create.ts, packages/core/src/animation/wrappers/animateLifecycle.ts
- size: design
- cause: presence check treats a pending deletion as an already-restored node
- confidence: sure

## A no-op value write can undo someone else's edit in a mixed batch
- where: packages/core/src/core/ops/alreadyHolds.ts:47 (priorFor)
- scenario: Queue a setData op from A to B. Another edit has already written B before the queued op runs. Push the queued op together with an actual change to a second node through core createHistory. The first op reports false but retains A as its inverse target. History's recordedOps retains it because it has no elideNoop flag. Undo restores A on the first node even though the batch only changed the second node. The same issue affects the other priorFor-backed value ops.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/nodeFlags.ts, packages/core/src/core/ops/setData.ts, packages/core/src/core/ops/setDependsOn.ts, packages/core/src/core/ops/setLayer.ts, packages/core/src/core/ops/setLayout.ts, packages/core/src/core/ops/setPath.ts, packages/core/src/core/ops/setPose.ts, packages/core/src/core/ops/setText.ts
- size: design
- cause: mixed-batch undo keeps an inverse for a write that reported no change
- confidence: sure

## A selection request filtered back to the existing selection records an undo step
- where: packages/core/src/core/ops/select.ts:29 (createSetSelectionOp)
- scenario: With group G already selected, apply a selection op to [G, childOfG] through defaultCommitAdapter. Scene selection keeps only G, but the op compares the unfiltered request to [G] and reports a mutation. Pushing through core history adds an entry even though selection and document are unchanged.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/select.ts
- size: function
- cause: no-op detection compares against the request before selection normalization
- confidence: sure

## The reorder button predicates disagree with layer-aware reorder ops
- where: packages/core/src/core/ops/reorder/algorithms.ts:76 (canBringForward, canSendBackward)
- scenario: Follow the exported helper's toolbar guidance for siblings [A on layer 1, B on layer 2]. canBringForward enables the button for A and canSendBackward enables it for B. createReorderOp does nothing in both cases because each node occupies its layer's only slot, so an enabled control has no effect.
- evidence: read
- severity: low
- fix: packages/core/src/core/ops/reorder/algorithms.ts, packages/core/src/core/ops/reorder/index.ts
- size: design
- cause: toolbar guidance pairs a flat-list predicate with a layer-partitioned command
- confidence: sure

## Undoing a reorder throws after an unrelated sibling is removed
- where: packages/core/src/core/ops/reorder/index.ts:129 (createPartitionedReorderOp.invert)
- scenario: Use core history with sceneMutators. Reorder A forward in [A, B, C], then remove C outside that history, for example through a scene.untracked edit. The inverse submits the original [A, B, C] to setChildOrder. The scene rejects C as a non-child, leaving A and B reordered and blocking the undo entry. The moveToIndex inverse has the same failure at line 210. Undo should restore A and B's order while leaving C deleted.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/reorder/index.ts, packages/core/src/core/ops/reorder/setChildOrder.ts
- size: function
- cause: full sibling snapshot replayed without reconciling live membership
- confidence: sure

## Recorded layer changes leave descendants on the wrong layer for later ops
- where: packages/core/src/core/ops/writtenBy.ts:118 (createRecorder)
- scenario: Inspect a batch that relayers group G and then runs a registered host op that reads G's child's layer to choose which data to write, using the documented custom-op registry and adapter getNode. writtenBy calls the host op with the child still on its old layer. On commit, the scene's setLayer relayers the whole subtree, so the same host op writes different data. A transform follower consuming writtenBy can therefore compute from the wrong staged data.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/writtenBy.ts
- size: function
- cause: recorder implements a subtree mutation as a single-node update
- confidence: sure

## Inspecting an anonymous op can consume its real first apply
- where: packages/core/src/core/ops/writtenBy.ts:30 (writtenBy)
- scenario: Pass writtenBy a pose op together with an anonymous guide move of the form exercised by recordEntryInBatch.test.ts. The guide op captures the current guide position and writes a closed-over value from apply. The inspection moves the real guide, and the later commit captures that new position as the guide's undo baseline. The guide should stay in place until commit and return to its original position on undo.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/writtenBy.ts
- size: line
- cause: anonymous ops are applied by reference during inspection
- confidence: sure

## Relayer undo collapses a mixed-layer subtree onto one layer
- where: packages/core/src/core/ops/setLayer.ts:35 (createSetLayerOp.invert)
- scenario: Use core createHistory with sceneMutators over a scene. Group G is on layer 1 and its child is on layer 2, a legal parent-child arrangement. Relayer G to layer 3 and undo. The adapter's setLayer moves the whole subtree on each call. Invert only remembers G's old layer, so both nodes land on layer 1 and the child's former paint layer is lost. Scene-owned applyBatch captures the individual writes, but direct op history relies on this inverse.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/setLayer.ts, packages/core/src/core/scene/sceneMutators.ts
- size: design
- cause: scalar inverse for a subtree mutation
- confidence: sure

## Undoing a layout assignment keeps the newly arranged poses in direct op history
- where: packages/core/src/core/ops/setLayout.ts:55 (createSetLayoutOp.invert)
- scenario: Use core createHistory with sceneMutators. Apply a named stack layout to an absolute-positioned group whose child is away from the stack slot. setLayout reflows the child into the slot. Undo sets layout back to null, which has no strategy to restore the child's former position. The child stays at the stack slot. Scene-owned applyBatch captures the reflow writes, but direct op history relies on this inverse.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/setLayout.ts, packages/core/src/core/scene/sceneMutators.ts
- size: design
- cause: inverse captures the strategy and loses its pose side effects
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

<!-- done: 11 findings, files read: 25 -->
