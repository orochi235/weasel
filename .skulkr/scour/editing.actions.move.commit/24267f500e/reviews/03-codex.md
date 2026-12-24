## Removing a swap target during dwell throws from the timer
- where: packages/editing/src/actions/move/behaviors/swapOnDrop.ts:141 (swapBehavior)
- scenario: Hold a dragged rectangle over another rectangle, then delete the target through an independent scene edit before the dwell expires, with the pointer stationary. The timer calls arm on the deleted target and dereferences its missing node's layer. It should abandon the pending swap.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/behaviors/swapOnDrop.ts
- size: line
- cause: dwell callback uses eligibility checked before the delay
- confidence: sure

## Locking a layout destination before release can make the drop throw
- where: packages/editing/src/actions/move/commit/layoutDrop.ts:40 (layoutDropOps)
- scenario: Drag a shape onto an accepting layout, then lock the destination while the pointer is stationary and release at the same point. The action reuses the accepted pass and this function checks only that the destination exists before emitting a reparent the scene rejects by throwing. The destination should have to remain eligible at release so the drop can be refused normally.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/behaviors/layoutDrop.ts, packages/editing/src/actions/move/commit/layoutDrop.ts
- size: function
- cause: commit trusts destination admission from the last pointer frame
- confidence: likely

## A layout exit and a plain page drop calculate follower homes separately
- where: packages/editing/src/actions/move/commit/layoutRelease.ts:182 (layoutReleaseOps)
- scenario: Select one shape inside a layout and one directly on page A, with a connector on A following both. Drag both onto page B outside any layout. The layout exit computes the connector's home while the plain shape still appears to be on A. The plain page drop independently does the same while the layout child still appears to be on A. Both calculate the page run as the connector's home even though both endpoints end on B and the connector should go to B.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/layoutRelease.ts, packages/editing/src/actions/move/commit/pageDrop.ts, packages/editing/src/actions/move/commit/reparent.ts
- size: design
- cause: follower placement runs on partial landing maps
- confidence: sure

## Later release hooks see stale sibling poses after an earlier hook moves them
- where: packages/editing/src/actions/move/commit/layoutRelease.ts:79 (releaseFrom)
- scenario: A source layout uses releaseDrop to return selected children to free slots and can move a remaining sibling to make room. When two children are released together, the first hook's transform of the remaining sibling is queued but the next hook receives the sibling at its old slot. A slot search can choose the newly occupied slot. Each hook should see the sibling positions established by the previous hook.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/layoutRelease.ts
- size: function
- cause: staged children only reflect each released child's own pose
- confidence: sure

## A page drop loses same-parent stacking when another selected root changes pages
- where: packages/editing/src/actions/move/commit/pageDrop.ts:124 (pageDrops)
- scenario: With above-mode enabled, drag a selection spanning two pages onto a sibling directly under page B. A selected shape already on B can overlap B and keep its parent while another selected shape changes pages. The page commit records the incoming shape's stacking request but discards the B shape's request and just translates it. Both landing shapes should stack above the hit sibling.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/pageDrop.ts
- size: line
- cause: same-parent landings discard the resolved sibling slot
- confidence: sure

## Selecting a follower changes how a page drop rebases it
- where: packages/editing/src/actions/move/commit/pageDrop.ts:179 (pageDropOps)
- scenario: Select a connector along with both shapes it follows and move the shapes to another page. The connector's computed home enters drops, but selection skips the follower path that preserves its world pose and sends it through the root landing path, adding the pointer delta to its stored geometry. This also shifts any free geometry the connector stores, unlike a layout or plain reparent drop, which excludes already rehomed followers from the selection translation.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/pageDrop.ts
- size: function
- cause: a selected follower's home is treated as an ordinary dragged-root drop
- confidence: likely

## Landing geometry omits shear and reflection stored in a pose
- where: packages/editing/src/actions/move/commit/geometryData.ts:15 (landingAffine)
- scenario: Reparent an asymmetric path under a skewed or reflected group while keeping its displayed pose. Rebasing can change the rectangular pose's transform matrix without changing its bounds or rotation, for example with a centered shear along the x axis. The affine is then returned as identity and data.path stays in the old frame. The geometry projection should receive the stored-frame change including the linear transform.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/geometryData.ts
- size: function
- cause: affine is reconstructed using only bounds and rotation
- confidence: sure

## A page drop suppresses reparenting for selected roots nested inside groups
- where: packages/editing/src/actions/move/commit/pageDrop.ts:99 (pageDrops)
- scenario: Drag one page child and one nested ordinary shape over a group on another page, with a capacity-limited canDropInto policy. Page drop asks the group only about the page child. It reparents that child and claims the whole move, so the nested shape instead translates in its old parent, even if the group would accept both. Without the page child, the nested shape would reparent through the normal reparent behavior. The drop needs a consistent recipient set across admission and commit.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/pageDrop.ts, packages/editing/src/actions/move/commit/reparent.ts
- size: design
- cause: page-specific root filtering also suppresses the plain landing path
- confidence: sure

## Files read

packages/editing/src/actions/move/behaviors/swapOnDrop.ts
packages/editing/src/actions/move/capture.ts
packages/editing/src/actions/move/commit/geometryData.ts
packages/editing/src/actions/move/commit/index.ts
packages/editing/src/actions/move/commit/layoutDrop.ts
packages/editing/src/actions/move/commit/layoutRelease.ts
packages/editing/src/actions/move/commit/pageDrop.ts
<!-- done: 8 findings, files read: 7 -->
