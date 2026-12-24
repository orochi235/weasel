## A page drop discards same-parent stacking when another root changes pages
- where: packages/editing/src/actions/move/commit/pageDrop.ts:124 (pageDrops)
- scenario: In above mode, drag two selected marks over a sibling on page B, with one mark already on B and the other coming from page A. Both overlap B at release. The incoming mark lands above the hit sibling, but the mark already on B only translates and keeps its old stack position even if it was below the hit sibling.
- evidence: read
- severity: medium
- size: line
- cause: drop registration checks parent and shift but ignores the sibling
- confidence: sure

## A swap dwell can throw if its target is deleted before the timer fires
- where: packages/editing/src/actions/move/behaviors/swapOnDrop.ts:141 (swapBehavior)
- scenario: Hover a compatible target, delete it while the pointer remains still, then let the dwell expire. The timer calls arm before rechecking eligibility. arm reads the deleted node's layer through a non-null assertion and throws from the timer callback. The target should be disarmed and the move should continue.
- evidence: read
- severity: medium
- size: function
- cause: timer uses an unchecked target captured on an earlier frame
- confidence: sure

## Swap preview outlines the unscrolled location of a target inside scrolled content
- where: packages/editing/src/actions/move/behaviors/swapOnDrop.ts:80 (arm)
- scenario: Dwell over a mark shown at x=55 inside a group scrolled 50 units from its document position at x=105. The hit lands on the visible mark, but arm measures it through documentOf, which omits scrolling, and draws the target outline 50 units away. The check that keeps the swap armed also uses that misplaced outline.
- evidence: read
- severity: medium
- size: function
- cause: target feedback uses the document frame instead of the displayed frame
- confidence: sure

## Releasing several children consults stale sibling poses after the first release reflows them
- where: packages/editing/src/actions/move/commit/layoutRelease.ts:79 (releaseFrom)
- scenario: A strategy implementing releaseDrop puts each released child into the first free slot and can move a remaining sibling to make the slot. Release two children together. The second call sees the returned child's landing pose but the moved sibling's old pose, so it can place the second child in the same slot as the sibling.
- evidence: read
- severity: medium
- size: function
- cause: only the current child's transform is reflected in the next strategy input
- confidence: sure

## A connector's home is computed from only half of a mixed layout and page drop
- where: packages/editing/src/actions/move/commit/layoutRelease.ts:182 (layoutReleaseOps)
- scenario: Select two endpoints of a connector on page A, one directly under the page and one in a layout that lets it exit. Drag both onto page B. The exit pass projects only the layout child onto B and the plain-root page pass projects only the other endpoint onto B. Both see a split-page connector and schedule a move to the run, even though both endpoints finish on B and the connector belongs on B.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/pageDrop.ts, packages/editing/src/actions/move/commit/reparent.ts
- size: design
- cause: follower placement is computed independently for each subset of one batch
- confidence: sure

## A page drop suppresses reparenting for selected roots deeper in the scene
- where: packages/editing/src/actions/move/commit/pageDrop.ts:191 (pageDropOps)
- scenario: In reparent-on-drop into mode, drag a direct child of page A and a mark nested in a plain group on A onto a group on B that admits both. The direct child qualifies for the page drop and enters the group on B. The nested mark only translates in its old parent because it gets STAY and the page commit preempts reparent-on-drop. Dragging the nested mark alone over the same group reparents it.
- evidence: read
- severity: medium
- size: design
- cause: the page behavior claims the full commit while only resolving some roots
- confidence: sure

## Swap geometry stops at the intermediate pose before the final reparent
- where: packages/editing/src/actions/move/commit/geometryData.ts:65 (landingDataOps)
- scenario: Dwell-swap equal marks under parents at x=0 and x=100, each at local x=10, with a geometry projection that translates stored path points. swapOps writes geometry for the intermediate local translation of 100, then reparents and returns the first mark to local x=10. The existing setData makes landingDataOps skip it, so the points retain the intermediate translation and are displaced by 100 in the destination frame.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/swap/swapOps.ts
- size: function
- cause: geometry writes are emitted before the final stored pose is known
- confidence: sure

## A layout drop can store a destination-local pose while leaving the child under another parent
- where: packages/editing/src/actions/move/commit/layoutDrop.ts:46 (layoutDropOps)
- scenario: Preview a reorder inside layout A, then reparent the dragged child into B through another scene edit while the pointer is still. Release at the last accepted pointer position so the cached pass is reused. The saved source is A, so the commit skips reparenting, but rebases the transform into A's frame. The child stays under B and its pose is interpreted in the wrong frame.
- evidence: read
- severity: medium
- size: function
- cause: reparent eligibility uses cached source while pose rebasing uses the destination
- confidence: sure

## Automatic follower departures invalidate the sibling index used for a page drop
- where: packages/editing/src/actions/move/commit/pageDrop.ts:182 (pageDropOps)
- scenario: With the pasteboard on, drag a root onto a page from its left while dragging a selected endpoint off that page's right edge. In above mode the incoming root should land just above the hit mark. A connector earlier in sibling order than that mark moves to the run because only one endpoint remains on the page. Its reparent op runs first, but the incoming root's index still counts the connector, so the root can land one sibling too high.
- evidence: read
- severity: medium
- size: function
- cause: follower reparents are omitted from the simulated child lists
- confidence: sure

## Files read

packages/editing/src/actions/move/behaviors/swapOnDrop.ts
packages/editing/src/actions/move/capture.ts
packages/editing/src/actions/move/commit/geometryData.ts
packages/editing/src/actions/move/commit/index.ts
packages/editing/src/actions/move/commit/layoutDrop.ts
packages/editing/src/actions/move/commit/layoutRelease.ts
packages/editing/src/actions/move/commit/pageDrop.ts

<!-- done: 9 findings, files read: 7 -->
