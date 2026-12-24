## A clone behavior that throws on start leaves the snap session open
- where: packages/editing/src/actions/clone/action.ts:281 (cloneAction start)
- scenario: Enable snapping and provide a clone behavior that throws from onStart, for example when its host rejects initialization. The action has already opened the snap session, and start exits before returning the handle whose onEnd closes it. The failed start should close the session as well as running the existing behavior cleanup.
- evidence: read
- severity: low
- fix:
- size: function
- cause: snap acquisition outside failed-start cleanup
- confidence: sure

## A lasso release callback can leave the overlay open
- where: packages/editing/src/actions/lassoSelect/action.ts:176 (onEnd)
- scenario: A lasso behavior throws from onMove during the final sample when the release is past the last move. The handle settles, but its overlay still returns the open lasso and the behavior never receives onCancel. A failed final sample should close the overlay and cancel the behavior.
- evidence: read
- severity: low
- fix:
- size: function
- cause: final sampling precedes teardown without a failure path
- confidence: sure

## Clone previews a shared offset even when the copies commit to separate slots
- where: packages/editing/src/actions/clone/behaviors.ts:70 (shape)
- scenario: Alt-drag two selected nodes with the built-in snapToContainer behavior into a container that supplies individual slots with different offsets. The behavior supplies per-node preview poses, but clone keeps only the primary node's translation. On release copyOps uses the individual slots, so the other ghost jumps to a different position on commit.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/clone/action.ts, packages/core/src/interactions/gestures/types.ts
- size: design
- cause: clone drops per-node behavior poses
- confidence: sure

## A second clone behavior reads poses from before the first behavior's adjustment
- where: packages/editing/src/actions/clone/behaviors.ts:65 (shape)
- scenario: Bind a behavior that constrains the drag horizontally followed by a behavior that checks each current pose against a drop zone. The second receives the constrained translation but reads positions that still include the vertical motion from gctx.current. Both inputs should describe the same candidate landing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: gesture poses initialized once before the behavior chain
- confidence: sure

## A no-op clone override erases Transform Again history
- where: packages/editing/src/actions/clone/action.ts:212 (commitClone)
- scenario: Record a move, then Alt-drag with a clone behavior that claims the gesture with an empty Op array. No ops run, but onSettled receives true and the clone action forgets the move, so Transform Again falls back to Duplicate.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty replacement batch classified as committed
- confidence: sure

## Pathfinder enables destructive commands that would remove locked dependents
- where: packages/editing/src/actions/pathfinder/action.tsx:63 (operandLocked)
- scenario: Select two overlapping unlocked paths, one used by a locked derived path. Unite has a result and the operand-only gate enables it. The delete op also removes dependents, so the scene lock guard refuses the batch. The action should answer Locked before attempting the edit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: lock check omits the removal closure
- confidence: sure

## A single-item rotate loses an explicitly requested each pivot on replay
- where: packages/editing/src/actions/rotate/action.ts:65 (onEnd)
- scenario: Bind rotation with pivot each, rotate one ordinary rectangle, select two separated rectangles, and run Transform Again. It orbits the new selection around its union because recording inferred the pivot from the original count. It should turn each rectangle in place as the binding requested.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/rotate/session.ts
- size: function
- cause: replay stores the effective pivot inferred from selection size
- confidence: sure

## A zero-spacing lasso treats repeated stationary samples as a polygon
- where: packages/editing/src/actions/lassoSelect/action.ts:143 (sample)
- scenario: Configure the documented minVertexSpacing of zero with a hitTestArea-only dep. Move far enough to start the drag and return to the press before its first sampled move, then release at that point. Sampling the press coordinate appends a duplicate vertex, so the gesture tests a zero-size area rather than clearing selection as a click. Vertex recording can preserve every sample while commit checks for actual extent.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts
- size: line
- cause: vertex count used as a proxy for nonzero extent
- confidence: likely

## Swap writes data geometry in the old parent frame
- where: packages/editing/src/actions/swap/swapOps.ts:68 (reframed)
- scenario: Swap same-sized nodes with data-held path geometry across groups with different translated frames. moveEachOps translates the geometry in the old frame, then reframed changes only the pose to the new frame. The geometry stays expressed in the old frame and draws at the wrong world coordinates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reparent compensation rewrites pose without geometry data
- confidence: likely

## Align can leave a selected child off the alignment edge
- where: packages/editing/src/actions/align/action.tsx:61 (alignOps)
- scenario: Select an envelope group and its child with an ordinary sibling inside the envelope extending farther left, then align left. The envelope and child are both measured because the envelope is no pose frame. The envelope's move claims the child first, even when the envelope's alignment delta is zero, so the child never receives the separate delta the plan assigned to it. Selecting the same IDs in reverse order changes the result. Measurement and writes should use the same effective members.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/distribute/action.tsx
- size: function
- cause: alignment members can have overlapping translation targets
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

<!-- done: 10 findings, files read: 36 -->
