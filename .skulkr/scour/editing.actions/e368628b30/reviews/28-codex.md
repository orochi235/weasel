## Distribute Gaps can move the same selection again after spacing it
- where: packages/editing/src/actions/distribute/plan.ts:64 (gapKeepsOrder)
- scenario: Four boxes A–D start at x=0,10,25,40 with widths 30,10,30,10. Select C before B. The gap of −10 puts both B and C at x=20. A second invocation sorts the tie by selection order, puts C before B, and moves B again to x=40. A spacing that changes the order should be refused, as it is for strictly negative advances.
- evidence: read
- severity: medium
- size: function
- cause: zero advance can reverse the stable sort order
- confidence: sure

## Alt-drag can preview a path effect at the destination and clone it back at the source
- where: packages/editing/src/actions/clone/action.ts:124 (placedCopyOps)
- scenario: Select a live path effect whose geometry and pose derive from separate source nodes, then Alt-drag the effect alone. The preview supplies a translated pose, but copyOps copies the effect's subtree and only remaps references to nodes included in the copy. The effect's copy still derives from the original sources, which pulls it back to the original location instead of landing at the drag target.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/defaults/copySubtree.ts
- size: design
- cause: clone translates a derived output but omits its external sources
- confidence: likely

## Pathfinder's lock gate misses locked dependents removed with an operand
- where: packages/editing/src/actions/pathfinder/action.tsx:59 (operandLocked)
- scenario: Select two unlocked, intersecting path operands where one is a source of a separate locked live effect. Unite passes the gate because it checks the operand IDs only. The delete ops also remove dependents and the scene refuses removing the locked effect. The action should answer Locked before attempting the replacement, as Delete does.
- evidence: read
- severity: medium
- size: line
- cause: lock check omits the removal closure
- confidence: sure

## A lasso can leave its overlay open when its final movement callback throws
- where: packages/editing/src/actions/lassoSelect/action.ts:171 (onEnd)
- scenario: A lasso behavior draws temporary feedback during movement and removes it on cancel. If its onMove throws when the release point differs from the last move, the release sample throws before endLasso clears open. A retained handle still returns a lasso overlay, and the behavior receives settlement without cancellation.
- evidence: read
- severity: low
- size: function
- cause: final sampling runs before overlay closure and outside cancellation recovery
- confidence: sure

## Unchanged alignment targets can consume a move needed by another target
- where: packages/editing/src/actions/align/action.tsx:53 (alignOps)
- scenario: A caller selects a path effect and one of its sources, with the effect first. Align Left to the effect's existing left edge while the source starts farther right. The effect contributes a zero move, but moveEachOps claims its sources before checking that zero. The selected source's later nonzero move is discarded, so it never reaches the requested edge.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/moveNodes.ts
- size: design
- cause: alignment treats a derived item and its writable sources as independent targets
- confidence: sure

## Align's imperative hook throws when its saved key node has been deleted
- where: packages/editing/src/actions/align/align.ts:142 (useAlign)
- scenario: A caller uses the scene adapter with useAlign and saves a reference of the form { node: keyId }. Delete the key node and invoke alignment with another selected shape. The hook calls the adapter's getPose for the missing reference and throws. The descriptor action explicitly returns no target for the same missing node and leaves the selection in place.
- evidence: read
- severity: medium
- size: design
- cause: hook reference lookup assumes every saved ID still exists
- confidence: sure

## Clone's container preview ignores the individual slots used at release
- where: packages/editing/src/actions/clone/behaviors.ts:68 (shape)
- scenario: Bind the documented snapToContainer clone behavior. Alt-drag two items toward a container that offers each a distinct slot, with spacing different from their original spacing. snapToContainer computes both slot poses, but clone consumes only its shared translation. The second ghost stays at its original offset from the first and jumps to its own slot on release.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/clone/action.ts, packages/core/src/interactions/gestures/types.ts
- size: design
- cause: preview accepts only a shared delta while commit accepts per-root poses
- confidence: sure

## A container can accept a clone at its source position but never receive it
- where: packages/editing/src/actions/clone/action.ts:333 (onEnd)
- scenario: Bind snapToContainer and Alt-drag a node to a different container whose offered slot has the same world position as the original. The behavior snaps the final delta to zero. The action calls cancel instead of asking onEnd for its placement, so it never creates the copy in the destination parent.
- evidence: read
- severity: medium
- size: function
- cause: zero translation suppresses behavior commits that can change parent
- confidence: sure

## Rotate drops geometry projection for both the gesture and its replay
- where: packages/editing/src/actions/rotate/commit.ts:46 (commitRotate)
- scenario: A scene uses the geometryProjection seam for vertices stored as points in the node's parent coordinates, as in the editing package's align and distribute fixtures. Rotate such a node with another around their shared center. Its pose orbits, but the vertex data never moves with it. Transform Again repeats the same pose-only write.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/rotate/action.ts, packages/editing/src/actions/rotate/session.ts, packages/editing/src/actions/rotate/replay.ts
- size: function
- cause: rotation builds only pose ops and omits the stored-frame geometry transform
- confidence: sure

## Swap leaves data-held geometry in the wrong frame after crossing parents
- where: packages/editing/src/actions/swap/swapOps.ts:129 (swapOps)
- scenario: Swap two equal-sized shapes with geometry stored in parent coordinates, one under a translated group and the other under a different translated group. moveEachOps first translates pose and data in each old frame. The reframe then updates the pose alone into the new parent's coordinates. The geometry retains coordinates from the old parent and draws away from the traded position.
- evidence: read
- severity: medium
- size: function
- cause: reparent compensation applies only to pose
- confidence: sure

## Cut and Delete pass different operands to the same custom commit
- where: packages/editing/src/actions/clipboard/action.ts:71 (createClipboardCutAction)
- scenario: Give createClipboardCutAction and createDeleteAction one commit callback that uses the full operand list to determine which page's content to remove. Invoke the commands with a page and its content selected, a combination the editing page-structure integration tests supply. Delete passes both IDs, while Cut strips the page from the callback input. The custom callback should receive the same operands in both commands, while clipboard serialization excludes page structure.
- evidence: read
- severity: low
- size: line
- cause: clipboard filtering is reused as custom commit input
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
