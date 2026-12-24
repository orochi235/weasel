## Removing a swap target during dwell throws from the timer
- where: packages/editing/src/actions/move/behaviors/swapOnDrop.ts:141 (swapBehavior)
- scenario: Start a dwell over a sibling, then delete that sibling through the scene while the pointer stays still. The callback still calls arm with the deleted id and arm dereferences its missing scene node to read layer. The pending swap should expire without arming.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/behaviors/swapOnDrop.ts
- size: function
- cause: timer uses unvalidated node ids
- confidence: sure

## Page drops discard ordering above an existing sibling
- where: packages/editing/src/actions/move/commit/pageDrop.ts:121 (pageDrops)
- scenario: With reparentOnDrop set to above and the pasteboard on, drag a selection containing one page child and one pasteboard mark over a direct child of that same page, with both dragged boxes overlapping it. The pasteboard mark enters and stacks above the hit sibling, while the page child keeps its old stacking position because its parent already matches. The page behavior claims the entire release, so the later reparent behavior cannot apply the missing reorder.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/pageDrop.ts
- size: function
- cause: same-parent drop loses stacking information
- confidence: sure

## A layout release translates a selected follower again after rehoming it
- where: packages/editing/src/actions/move/commit/layoutRelease.ts:190 (layoutReleaseOps)
- scenario: Select a child inside a layout and its page-level connector with a free end. Drag the child out of the layout onto another page that the connector follows it to. The exit emits the connector's reparent and rebased pose, then the fallback translate includes the selected connector again using its old stored frame. The last transform can overwrite its rebased pose. Layout drops use stayingOps to exclude followers already moved by their follower batch.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/layoutRelease.ts
- size: function
- cause: follower writes omitted from fallback exclusions
- confidence: sure

## Appending a released child leaves later release hooks with stale sibling poses
- where: packages/editing/src/actions/move/commit/layoutRelease.ts:79 (releaseFrom)
- scenario: A layout strategy releases multiple selected children back into their container and reflows an unselected sibling after each placement. The first release returns a transform for that sibling. The next release gets the sibling's original pose in children and can compute a placement into the space the first release already assigned it. Later calls should see the working poses written by earlier calls in the same release.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/layoutRelease.ts
- size: function
- cause: release replay only tracks the current dragged child's pose
- confidence: sure

## Follower rehomes invalidate page drop insertion indices
- where: packages/editing/src/actions/move/commit/pageDrop.ts:178 (pageDropOps)
- scenario: Drag a mark from page A to page B and a pasteboard mark onto page A above a stationary sibling. A connector before that sibling in page A's child order follows the first mark out. Its reparent is emitted first, but the child list used to index the pasteboard mark still includes the connector. The incoming mark can be inserted above the next sibling instead of immediately above the hit.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/pageDrop.ts
- size: function
- cause: simulated sibling order omits follower rehomes
- confidence: sure

## A behavior's data edit suppresses projection of geometry it leaves untouched
- where: packages/editing/src/actions/move/commit/geometryData.ts:59 (landingDataOps)
- scenario: A custom layout commit uses the declared Op[] return to position a path-bearing child and update a slot field in its data, spreading the original data so its path is preserved. The generic setData write makes the projection skip the node, so the stored path stays at its old coordinates while the pose changes. The landing needs to preserve the slot edit and update the path.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/geometryData.ts
- size: design
- cause: arbitrary data writes treated as geometry writes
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
