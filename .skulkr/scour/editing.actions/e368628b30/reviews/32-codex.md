## Gap distribution can move the same selection again on a second invocation
- where: packages/editing/src/actions/distribute/plan.ts:64 (gapKeepsOrder)
- scenario: Select B, A, C in that order, with horizontal starts B=10, A=0, C=20 and widths 40, 20, 40 respectively. Equal gaps of -20 put B at A's start. The next invocation sorts B before A at that tie, using the original selection order, and moves A to 20. Reapplying the distribution should leave the original result in place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero stride permits ties that change the next sort order
- confidence: sure

## Hook alignment reads a deleted key node as though it still existed
- where: packages/editing/src/actions/align/align.ts:142 (useAlign)
- scenario: Retain a node reference in an Align-to control, delete that key node, and align another selected node to the retained reference. The hook calls the adapter's getPose for the missing node, so an adapter that requires a live id throws or passes a missing pose into bounds calculation. The descriptor action checks scene membership and declines the same reference.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: hook reference reader lacks a missing-node result
- confidence: sure

## Clone behaviors receive poses for the unshaped delta after an earlier behavior changes it
- where: packages/editing/src/actions/clone/behaviors.ts:65 (startCloneBehaviors)
- scenario: Install a behavior that constrains horizontal movement followed by one that checks the proposed copy poses for a destination. On a diagonal drag the second behavior receives the constrained transform but sees diagonal poses in ctx.current, so it can choose a destination the constrained copies never reach.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: current poses are computed only before the behavior chain
- confidence: sure

## Transform Again records one offset for clones that moved by different offsets
- where: packages/editing/src/actions/clone/action.ts:176 (placedOffset)
- scenario: Alt-drag two selected rectangles on layers whose planes have different zoom scales. With a 2:1 map from the edited plane into the second layer, a 10-unit drag offsets the first copy by 10 in its stored world axes and the second by 20. The ordinary clone path records 10 for both. Transform Again offsets both new rectangles by 10 in their respective stored world axes, so the second layer's step changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: plane delta recorded as world delta
- confidence: sure

## Lasso release can leave its overlay open and skip behavior cancellation
- where: packages/editing/src/actions/lassoSelect/action.ts:176 (lassoSelectAction)
- scenario: A release arrives beyond the last sampled pointer position and a lasso behavior throws from its onMove while updating a temporary preview. The release sample throws before endLasso closes the scratch overlay or cancels the behavior. A retained handle still returns the overlay and a behavior that owns preview cleanup in onCancel never receives it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release sampling throws before close and cancel
- confidence: sure

## Rotating one item with the each pivot records the union pivot for future repeats
- where: packages/editing/src/actions/rotate/action.ts:65 (rotateAction)
- scenario: Use a rotate binding configured with pivot each on one rectangle, then select two separated rectangles and invoke Transform Again. Both rectangles orbit the shared selection center instead of turning around their individual centers. The single-item drag erased the explicit pivot mode when it recorded the transform.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/rotate/session.ts
- size: function
- cause: repeat pivot inferred from original operand count
- confidence: sure

## Flip mirrors the selected key object even though the spatial reference keeps it fixed
- where: packages/editing/src/actions/flip/action.ts:119 (flipOps)
- scenario: Select an asymmetric path and another shape and run Flip with the path as the node reference. The pivot resolves to the path's center, but the loop also emits the path's mirror ops, changing the key object's outline. The spatial reference contract says the key object stays fixed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: key object included among reflection targets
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

<!-- done: 7 findings, files read: 36 -->
