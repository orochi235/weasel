## Deleting the hovered node during swap dwell crashes the timer callback
- where: packages/editing/src/actions/move/behaviors/swapOnDrop.ts:140 (swapBehavior)
- scenario: Start a swap dwell over a mark and delete that mark through a scene update before the timer fires, with the pointer stationary. The callback still calls arm with the deleted ID, where reading the target's layer throws. The swap should remain unarmed.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/behaviors/swapOnDrop.ts
- size: function
- cause: dwell callback uses an unchecked hit
- confidence: sure

## Swap leaves data-held paths in the old parent frame
- where: packages/editing/src/actions/move/commit/geometryData.ts:65 (landingDataOps)
- scenario: Dwell-swap two equal-size marks storing paths in data.path under two translated groups, with PATH_GEOMETRY_PROJECTION enabled. swapOps translates each pose and path in its old frame, then reparents and rebases the pose to the new frame. The existing setData causes landingDataOps to skip the mark entirely, leaving the path at its intermediate coordinates and the pose at its final coordinates.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/swap/swapOps.ts, packages/editing/src/actions/move/commit/geometryData.ts
- size: function
- cause: intermediate data write suppresses final geometry update
- confidence: sure

## A page crossing suppresses reparent-on-drop for a selected node nested inside a group
- where: packages/editing/src/actions/move/commit/pageDrop.ts:193 (pageDropOps)
- scenario: With reparent-on-drop enabled, drag a direct child of page A and a mark nested under another group on A onto an accepting group on page B. The direct child moves to the group on B. The nested mark receives the plain translation under its old parent because the page drop claims the batch. Dragged alone, that mark would reparent into the group on B.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/pageDrop.ts, packages/editing/src/actions/move/commit/layoutRelease.ts
- size: function
- cause: one page placement claims all residual roots
- confidence: sure

## An exit-claimed connector can receive a second pose and data write from the plain-root pass
- where: packages/editing/src/actions/move/commit/layoutRelease.ts:184 (layoutReleaseOps)
- scenario: Drag a layout child, its selected path-derived connector, and an unrelated plain root together. The child exits onto another page, and the connector follows it through followerOpsFor. If the plain root does not claim a drop, the fallback still includes that connector and translates its pose and geometry from the old frame after the follower operations have rebased it.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/layoutRelease.ts
- size: function
- cause: follower writes excluded from neither residual root selection nor fallback translation
- confidence: sure

## A second release hook sees stale sibling poses after the first release rearranges them
- where: packages/editing/src/actions/move/commit/layoutRelease.ts:79 (releaseFrom)
- scenario: Release two selected children outside a layout whose releaseDrop returns a child to the first free slot and may shift occupying siblings to open that slot. When the first release shifts an existing sibling, the next hook invocation receives the original sibling pose plus the first child's new pose. Its slot calculation can place the second child on an occupied slot.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/layoutRelease.ts
- size: function
- cause: cumulative strategy state only tracks the returned child
- confidence: sure

## Page drops discard same-parent sibling ordering in a mixed-page selection
- where: packages/editing/src/actions/move/commit/pageDrop.ts:124 (pageDrops)
- scenario: With reparentOnDrop set to above, drop two selected marks over a sibling on page B. One mark already belongs to page B and overlaps it after the drag, while the other comes from page A and also overlaps B. The crossing mark is stacked above the hit sibling, while the resident mark keeps its old sibling slot because its parent matches the target. Both should participate in the above placement.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/pageDrop.ts
- size: line
- cause: same-parent drop ignores above placement
- confidence: sure

## A connector goes to the page run when both endpoints move to the same page
- where: packages/editing/src/actions/move/commit/layoutRelease.ts:181 (layoutReleaseOps)
- scenario: Drag a layout child and a plain page child connected by a wire from the same page to a second page. The layout exit computes follower homes before the plain child lands, so the wire is sent to the page run as if its endpoints were now on different pages. The plain page drop independently computes follower homes before the layout child lands and also sees split endpoints. Both endpoints end on the second page, where the wire should also land.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/layoutRelease.ts, packages/editing/src/actions/move/commit/pageDrop.ts
- size: design
- cause: follower homes computed from partial landings
- confidence: sure

## Files read

packages/editing/src/actions/move/behaviors/swapOnDrop.ts
packages/editing/src/actions/move/capture.ts
packages/editing/src/actions/move/commit/geometryData.ts
packages/editing/src/actions/move/commit/index.ts
packages/editing/src/actions/move/commit/layoutDrop.ts
packages/editing/src/actions/move/commit/layoutRelease.ts
packages/editing/src/actions/move/commit/pageDrop.ts

<!-- done: 7 findings, files read: 7 -->
