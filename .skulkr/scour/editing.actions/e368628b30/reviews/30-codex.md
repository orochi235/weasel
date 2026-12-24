## A clone behavior that fails to start leaves the snap session open
- where: packages/editing/src/actions/clone/action.ts:281 (cloneAction)
- scenario: Alt-drag with snapping and a CloneBehavior whose onStart throws. The snap session has begun, but the action throws before returning the handle whose onEnd closes it. The session should end on failed start, as it does for Rotate.
- evidence: read
- severity: medium
- size: function
- cause: unguarded behavior startup after acquiring snap session
- confidence: sure

## Clone behaviors receive reshaped deltas paired with stale poses
- where: packages/editing/src/actions/clone/behaviors.ts:65 (startCloneBehaviors)
- scenario: Put a grid-constraining behavior before a behavior that checks the copy's proposed bounds for a drop target. The second sees the constrained transform but reads raw, unconstrained poses from current. A target can be accepted or highlighted for the wrong position. Both inputs should describe the constrained landing.
- evidence: read
- severity: medium
- size: line
- cause: current poses sampled only before the behavior chain
- confidence: sure

## A lasso can remain open when its release sample throws
- where: packages/editing/src/actions/lassoSelect/action.ts:176 (lassoSelectAction)
- scenario: Release at a point beyond the last move while a lasso behavior throws from onMove at that point. The release takes another sample, which throws before endLasso closes the overlay. A retained handle still returns an overlay, and behaviors receive onSettled without onCancel. The failed release should close and cancel the run.
- evidence: read
- severity: medium
- size: function
- cause: final sampling precedes teardown without a cancellation path
- confidence: sure

## Pathfinder enables destructive operations that reach locked dependents
- where: packages/editing/src/actions/pathfinder/action.tsx:63 (operandLocked)
- scenario: Select two overlapping unlocked paths, one of which is a source for a locked live path effect. Unite computes a result and enables because only the direct operands are checked, but removing the source cascades to the locked effect and the batch is refused. The command should answer Locked before committing, as Delete does.
- evidence: read
- severity: medium
- size: line
- cause: lock check only examines direct operands
- confidence: sure

## Align moves a selected key object away from its reference edge
- where: packages/editing/src/actions/align/action.tsx:71 (alignOps)
- scenario: Select a path effect and its source, and align left to the source by node ID. Give the effect a visible left edge to the right of the source's edge. The effect's move rewrites the source, moving the key object itself despite the spatial-reference contract. The reference must stay put, or the alignment must decline if it cannot preserve the reference.
- evidence: read
- severity: medium
- size: function
- cause: reference excluded from neither direct nor indirect writes
- confidence: sure

## Rotate records an explicit each-item turn as a union turn after rotating one item
- where: packages/editing/src/actions/rotate/action.ts:65 (rotateAction)
- scenario: Bind Rotate with pivot each, rotate one rectangle, then select two separate rectangles and invoke Transform Again. Both rectangles orbit the selection center because the one-item gesture stored union. The repeat should turn the rectangles in place using the original each-item mode.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/rotate/session.ts
- size: function
- cause: recorded pivot inferred from the first selection's cardinality
- confidence: sure

## Rotate measures the union pivot from only the rotatable members
- where: packages/editing/src/actions/rotate/session.ts:89 (captureOrigins)
- scenario: On a canvas with both rotatable rectangles and a pose descriptor that opts out of rotation for some nodes, select a rectangle alongside a distant nonrotatable node. The initial handle is drawn for the full selection, but dragging orbits the center of the rectangle alone. Nonrotatable members should stay still while still contributing to the selection box the pointer orbits.
- evidence: read
- severity: medium
- size: function
- cause: rotation support filter also filters pivot measurements
- confidence: likely

## Swap enables a cross-layer exchange that would relayer locked children
- where: packages/editing/src/actions/swap/action.ts:48 (swapAction)
- scenario: Select two unlocked same-size frame groups on different layers with a locked child in one group. The swap gate checks the selected roots and pose/data writes, but the layer exchange also calls scene.setLayer, which refuses to relayer a subtree with a locked child. The swap should answer Locked before issuing that batch.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/swap/swapOps.ts
- size: function
- cause: pose-write inspection omits implicit subtree relayering
- confidence: sure

## Bring Forward can spend a step crossing a sibling on another layer
- where: packages/editing/src/actions/reorder/reorder.ts:62 (reorderPlan)
- scenario: Three sibling rectangles are stored as A, B, C, with A and C on the lower layer and B on an upper layer. Bring Forward on A swaps it with B in sibling order, leaving A behind C in layer-major paint order. One step should bring A ahead of C, its next sibling in the same paint layer.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/reorder/index.ts
- size: design
- cause: adjacent reordering uses unpartitioned sibling order
- confidence: sure

## The useAlign hook tries to resolve deleted key objects through the pose adapter
- where: packages/editing/src/actions/align/align.ts:142 (useAlign)
- scenario: Keep a node ID as the alignment reference, delete that node, and invoke useAlign with the stale reference while supplying the documented scene option. The hook asks getPose for the missing ID and can throw through a typed adapter that requires a live node. With a fallback pose it instead aligns to that fallback. The descriptor action checks scene membership and declines a missing key object.
- evidence: read
- severity: low
- size: line
- cause: key-object lookup skips the supplied scene's existence check
- confidence: sure

## Flip chooses different pivots for the same selection in different orders
- where: packages/editing/src/actions/flip/action.ts:89 (flipOps)
- scenario: Select an envelope group with separated children and also one of its children through the selection API. Flip Each reflects that child about the group box if the group is listed first, or about the child's own box if the child is listed first. The group should be reflected as a unit in either order.
- evidence: read
- severity: medium
- size: function
- cause: first source claim wins before selected descendants are removed
- confidence: sure

## Transform Again reuses a clone's edited-plane offset as a stored-world offset
- where: packages/editing/src/actions/clone/action.ts:181 (placedOffset)
- scenario: At a zoom where two editable parallax layers have different zoom factors, select a rectangle on each layer and Alt-drag. Clone carries their poses into one edited plane and back, so the same pointer step produces different offsets in their respective layer coordinates. The repeat records the raw edited-plane delta as a world offset. Transform Again applies that delta directly to both layer poses, so the next copy on the other plane does not advance by the same visible step.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/edit/duplicate.ts
- size: design
- cause: repeat record loses the edited plane and per-layer conversion
- confidence: sure

## Files read

packages/editing/src/actions/align/action.tsx
packages/editing/src/actions/align/align.ts
packages/editing/src/actions/align/index.ts
packages/editing/src/actions/clipboard/action.ts
packages/editing/src/actions/clone/action.ts
packages/editing/src/actions/clone/behaviors.ts
packages/editing/src/actions/delete/delete.ts
packages/editing/src/actions/derivedBox.ts
packages/editing/src/actions/distribute/action.tsx
packages/editing/src/actions/distribute/distribute.ts
packages/editing/src/actions/distribute/index.ts
packages/editing/src/actions/distribute/plan.ts
packages/editing/src/actions/endRun.ts
packages/editing/src/actions/flip/action.ts
packages/editing/src/actions/flip/helpers.ts
packages/editing/src/actions/group/enterGroup.ts
packages/editing/src/actions/lassoSelect/action.ts
packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts
packages/editing/src/actions/lassoSelect/index.ts
packages/editing/src/actions/lassoSelect/options.ts
packages/editing/src/actions/lockedWrites.ts
packages/editing/src/actions/pathfinder/action.tsx
packages/editing/src/actions/pathfinder/booleanGroupAction.ts
packages/editing/src/actions/pathfinder/keymap.ts
packages/editing/src/actions/reorder/reorder.ts
packages/editing/src/actions/rotate/action.ts
packages/editing/src/actions/rotate/commit.ts
packages/editing/src/actions/rotate/frame.ts
packages/editing/src/actions/rotate/replay.ts
packages/editing/src/actions/rotate/session.ts
packages/editing/src/actions/select/areaSelect.ts
packages/editing/src/actions/select/clearSelection.ts
packages/editing/src/actions/swap/action.ts
packages/editing/src/actions/swap/swapOps.ts
packages/editing/src/actions/transformAgain/action.ts
packages/editing/src/actions/transformAgain/transformSelection.ts

<!-- done: 11 findings, files read: 36 -->
