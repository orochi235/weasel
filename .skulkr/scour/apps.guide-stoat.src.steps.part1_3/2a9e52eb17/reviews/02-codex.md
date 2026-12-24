## Grouping can make Delete box remove an older addition and leave its slot reusable over another box
- where: apps/guide-stoat/src/steps/08-selection/edits.ts:47 (deleteBox)
- scenario: Add Box 1, Box 2, and Box 3. Group Box 1 with Box 3 using their list rows. The new group paints in Box 3's place, with Box 1 after Box 2 in the overall paint order. Delete box twice. The second deletion removes Box 1 although Box 2 is the newest surviving addition. Clicking Add box then assigns slot 2 based on the count and draws over the surviving Box 2 with the same label.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: paint order substitutes for creation order and count substitutes for slot occupancy
- confidence: sure

## The automatic elbow overshoots a nearby destination
- where: apps/guide-stoat/src/steps/33-routing-lab/route.ts:98 (route)
- scenario: Drag the second box to x=160 while leaving it roughly 80 units below the first box, whose right edge is x=150. With automatic side and stub, the horizontal gap is 10. The advertised halfway turn would be at x=155, but the turn is at x=174 and the final leg reaches the destination's left anchor from inside the destination.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fallback stub exceeds a positive gap
- confidence: sure

## A pinned elbow side can send the final leg through the destination box
- where: apps/guide-stoat/src/steps/33-routing-lab/route.ts:110 (route)
- scenario: With the opening boxes, keep Leaves by on Right and set Stub to 160. The second turn lands at x=310 inside the destination, whose left anchor is x=300. The final leg doubles back to that anchor through the fill. The elbow should retain the pinned first leg and approach the destination anchor from outside.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: final leg has no destination approach constraint
- confidence: sure

## Two simultaneous touch drags overwrite one another's box positions
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:39 (BoxHandle)
- scenario: On a touchscreen, put one finger on each box and drag both. Each pointer session writes a full state derived from its own press snapshot. A move or release on either finger restores the other box to the position captured at that finger's press. The trial should either move both independently or accept only one box drag at a time.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: concurrent pointer sessions replace state from stale snapshots
- confidence: sure

## The left pane can consume the entire width of the two-view example
- where: apps/guide-stoat/src/steps/37-views/Views.css:32 (.views-pane--left)
- scenario: Open chapter 37 on a 390 px wide viewport, or drag the seam to 600 px in a 600 px wide embed. The left pane reserves its full fixed width and the seam takes additional space, leaving the right pane with no usable canvas width. Scrolling the chapter cannot recover space that the flex layout never allocated. The split should preserve a usable second view or adapt the layout to the available width.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/37-views/Views.tsx
- size: design
- cause: split width is independent of available space
- confidence: sure

## Files read
apps/guide-stoat/src/steps/08-selection/drawBox.ts
apps/guide-stoat/src/steps/08-selection/edits.ts
apps/guide-stoat/src/steps/08-selection/groups.ts
apps/guide-stoat/src/steps/24-paths/PathReadout.tsx
apps/guide-stoat/src/steps/24-paths/Paths.css
apps/guide-stoat/src/steps/24-paths/Paths.tsx
apps/guide-stoat/src/steps/24-paths/document.ts
apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx
apps/guide-stoat/src/steps/33-routing-lab/RoutingLab.css
apps/guide-stoat/src/steps/33-routing-lab/RoutingLab.tsx
apps/guide-stoat/src/steps/33-routing-lab/config.ts
apps/guide-stoat/src/steps/33-routing-lab/layers.ts
apps/guide-stoat/src/steps/33-routing-lab/route.ts
apps/guide-stoat/src/steps/33-routing-lab/routeInstrument.tsx
apps/guide-stoat/src/steps/33-routing-lab/routingScene.ts
apps/guide-stoat/src/steps/33-routing-lab/sceneInstrument.tsx
apps/guide-stoat/src/steps/37-views/Pane.tsx
apps/guide-stoat/src/steps/37-views/Views.css
<!-- done: 5 findings, files read: 18 -->
