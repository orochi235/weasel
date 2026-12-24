## A paged drop drops same-parent stacking when another root changes pages
- where: packages/editing/src/actions/move/commit/pageDrop.ts:124 (pageDrops)
- scenario: Select a top-level shape on each of two neighboring pages and drag in reparent-on-drop above mode. Release over a sibling on the destination page with both dragged boxes overlapping that page. The incoming root gets the above-sibling position, while the root already under the destination page is translated at its old stacking index. Both roots should land above the hit sibling in drop order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a drop entry requires a parent change or page clamp
- confidence: sure

## Each source release sees stale sibling poses from earlier releases
- where: packages/editing/src/actions/move/commit/layoutRelease.ts:79 (releaseFrom)
- scenario: Drag two children out of a custom layout whose releaseDrop returns the released child and reflows siblings, using the current children poses to choose the next free slot. The first release moves a remaining sibling from slot 2 to slot 1. The second release still sees that sibling in slot 2 and can place the next child into occupied slot 1. The children passed to the second release should include the first release's sibling moves.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only the released child's transform updates the accumulated layout
- confidence: sure

## A group can refuse a page drop that would never land in it
- where: packages/editing/src/actions/move/commit/pageDrop.ts:104 (pageDrops)
- scenario: Grab a page child near its edge and release with the pointer over a refusing group just inside a neighboring page. Snapping or a drag constraint can leave the entire dragged box on the original page even while the pointer is over the group. The drop returns the group's refusal before checking overlap, although the per-root page rule would keep the shape on its original page and never ask that group to take it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: group refusal is evaluated before identifying roots that land on the pointer page
- confidence: sure

## Releasing a layout child can overwrite a selected follower's rehomed pose
- where: packages/editing/src/actions/move/commit/layoutRelease.ts:184 (layoutReleaseOps)
- scenario: Select a layout child together with a connector that follows it, then move the child onto another page with reparent-on-drop off. The exit rehomes the connector and rebases its pose through followerOpsFor. The fallback translate still includes the selected connector and writes its old-parent local pose after that rebase, placing its free end or bends in the wrong place under the new parent. Translation needs to preserve the rehomed frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback translation does not account for follower rehome ops
- confidence: sure

## Removing a pending swap target can throw from the dwell timer
- where: packages/editing/src/actions/move/behaviors/swapOnDrop.ts:141 (swapBehavior)
- scenario: Hold a dragged shape over a swappable peer, then delete or remotely remove the peer before the dwell expires while the pointer remains still. The timer calls arm with the removed id, which dereferences the missing node's layer before the refresh can recheck whether swapping is allowed. The timer should withdraw the pending target.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: dwell callback assumes the target still exists
- confidence: sure

## A page transition suppresses reparenting for deeper roots in the same move
- where: packages/editing/src/actions/move/commit/pageDrop.ts:189 (pageDropOps)
- scenario: In a paged scene, select a page child and a child of a plain group on the same page. With reparent-on-drop enabled and no layout handling either root, release over an accepting group on another page. The page child lands in the receiving group, while the deeper root stays under its original group and translates there. Dragging the deeper root alone would run reparent-on-drop and land it in the receiving group.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/behaviors/pageDrop.ts
- size: design
- cause: one page transition claims the move and translates roots outside the page rule
- confidence: sure

## Files read

packages/editing/src/actions/move/behaviors/swapOnDrop.ts
packages/editing/src/actions/move/capture.ts
packages/editing/src/actions/move/commit/geometryData.ts
packages/editing/src/actions/move/commit/index.ts
packages/editing/src/actions/move/commit/layoutDrop.ts
packages/editing/src/actions/move/commit/layoutRelease.ts
packages/editing/src/actions/move/commit/pageDrop.ts

<!-- done: 6 findings, files read: 7 -->
