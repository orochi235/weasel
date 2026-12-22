## Layout exits can bypass the page overlap rule
- where: packages/editing/src/actions/move/layout/exits.ts:52 (resolveLayoutExits)
- scenario: Drag two children out of a layout on page A so their selection center is over page B and one child's dragged box still lies wholly on A. With the children and pages on the same layer, a page B with no layout qualifies as a plain group in landingOn. Both children are sent to B, bypassing the per-root overlap rule in landingPage that would keep the child whose box is still on A there.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: structural page treated as a plain container
- confidence: sure

## Reflowed siblings' descendants can follow the preview and stay behind on commit
- where: packages/editing/src/actions/move/layout/dropPass.ts:181 (runDropPass)
- scenario: With absolute poses, drag one tile across grids so a sibling container shifts to close the gap. reflowCarry moves its descendants in the preview, but sourceReflow passes only the sibling pose to layoutDropOps. The scene's departure pass sees the sibling already in its slot, so it carries the descendants by zero and they return to their old positions. The same gap exists on the destination side when commitDrop writes a sibling's final pose and the arrival pass leaves it there.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/layoutDrop.ts
- size: function
- cause: source pose written before departure carry
- confidence: sure

## Source reflow drops pose changes that preserve bounds and rotation
- where: packages/editing/src/actions/move/layout/dropPass.ts:105 (sourceReflow)
- scenario: A custom departure hook mirrors a remaining asymmetric shape around its center when it becomes the first child, leaving its measured box and rotation unchanged. This check drops the returned pose, so the shape stays unmirrored in the drag preview and changes only when the scene applies the departure on commit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pose equality inferred from bounds and rotation
- confidence: sure

## A growing tile grid previews moved children but keeps its old outline
- where: packages/editing/src/actions/move/layout/dropPass.ts:93 (sourceReflow)
- scenario: Move enough tiles from a tileGrid with overflow set to grow into another layout to empty its last row. tileGrid.depart returns packed survivors and smaller bounds. The drag previews the survivors at their packed positions but discards the smaller bounds, so the source grid's body and clipping stay at the old size until release.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/move/layout/types.ts
- size: design
- cause: departure result reduced to child poses
- confidence: sure

## Drop glides start in the wrong place when a layout changes the dragged node's layer plane
- where: packages/editing/src/actions/move/layout/glide.ts:80 (landReleased)
- scenario: In a view painting layers with different plane maps, release a dragged mark onto a layout on the other layer with animated reflow enabled. layoutDropOps moves the mark to that layer. releasedPoses captured the mark's world pose in the original layer, but landReleased interprets it directly in the destination layer when rebasing, so the glide starts with a visible jump instead of starting at the ghost.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release pose has no layer-plane conversion
- confidence: sure

## An inner layout with no available slot blocks a viable outer layout
- where: packages/editing/src/actions/move/layout/dropPass.ts:156 (runDropPass)
- scenario: Put a full reject-overflow tileGrid inside a larger stack layout. Drag an outside mark over the grid in innermost mode. The grid wins the initial spatial ranking but offers no free target, and runDropPass returns no layout pass. The enclosing stack has room and would accept the same drag if ranked by layouts that can actually place it.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/layout/container.ts
- size: function
- cause: container ranking precedes target validation
- confidence: likely

## A layout exit can land inside a clipped-out group
- where: packages/editing/src/actions/move/layout/exits.ts:61 (resolveLayoutExits)
- scenario: Put a plain group in the overflow of a clipped scrolling container, with the group fully beyond the viewport. Drag a child out of an unrelated layout and release over the invisible extension of that group on the same layer. The exit walk descends through the clip, the group's own box passes holds, and the child reparents into a group the user cannot see.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drop hit test ignores ancestor clipping
- confidence: sure

## Files read

packages/editing/src/actions/move/layout/dropPass.ts
packages/editing/src/actions/move/layout/exits.ts
packages/editing/src/actions/move/layout/glide.ts
packages/editing/src/actions/move/layout/types.ts
packages/editing/src/actions/move/layout/view.ts
packages/editing/src/actions/move/refusal.ts
packages/editing/src/actions/move/selectPressedBody.ts
packages/editing/src/actions/move/session.ts
packages/editing/src/actions/move/sessionOf.ts
packages/editing/src/actions/move/translate.ts

<!-- done: 7 findings, files read: 10 -->
