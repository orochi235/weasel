## Delete box can delete an older box after grouping
- where: apps/guide-stoat/src/steps/08-selection/edits.ts:47 (deleteBox)
- scenario: Add three boxes and group Box 1 with Box 3. The group occupies Box 3's place, so added boxes now paint in order 2, 1, 3. Click Delete box twice. The first click deletes Box 3 and the second deletes Box 1 despite Box 2 having been added later.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/drawBox.ts
- size: design
- cause: paint order used as creation order
- confidence: sure

## Add box can reuse an occupied slot
- where: apps/guide-stoat/src/steps/08-selection/edits.ts:30 (addBox)
- scenario: Add three boxes, group Box 1 with Box 3, and click Delete box twice. Box 2 survives in the second slot. Add box uses the remaining count of one as the next slot index, creating a second Box 2 directly over the survivor.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/drawBox.ts
- size: design
- cause: box count used as slot occupancy
- confidence: sure

## Path readout reports group-local coordinates as world coordinates
- where: apps/guide-stoat/src/steps/24-paths/PathReadout.tsx:26 (PathReadout)
- scenario: Use the enabled Group command on the starting shapes, enter the group, and select the rectangle. The readout resolves the stored child pose, so the SVG coordinates omit the group's translation and no longer describe the visibly unchanged rectangle in world space.
- evidence: read
- severity: medium
- size: line
- cause: stored node used in place of the composed node
- confidence: sure

## Simultaneous box drags overwrite one another
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:39 (BoxHandle)
- scenario: On a touchscreen, press both boxes before moving either finger, then move each finger in turn. Each pointer session writes a full state based on its press snapshot, so moving the second box snaps the first back. A release or cancellation can also undo the other finger's changes.
- evidence: read
- severity: medium
- size: function
- cause: concurrent sessions replace the entire state from captured snapshots
- confidence: sure

## Auto stub overshoots the destination edge for small positive gaps
- where: apps/guide-stoat/src/steps/33-routing-lab/route.ts:98 (route)
- scenario: With the default elbow and Auto stub, put the second box 10 units to the right of the first box's right edge and slightly below it. Auto chooses 24 instead of the documented half-gap of 5. The vertical leg then runs at an x coordinate inside the second box's footprint and the final segment reaches its left edge from the interior.
- evidence: read
- severity: medium
- size: function
- cause: small positive gaps use a fixed fallback longer than the gap
- confidence: sure

## An oversized pinned stub makes an elbow enter the destination through its body
- where: apps/guide-stoat/src/steps/33-routing-lab/route.ts:110 (route)
- scenario: Keep the opening route boxes and set Stub to 160. The start is at x=150 and the second box's left edge is x=300. The elbow turns at x=310 and approaches that left-edge anchor from the right, through the second box. With horizontally aligned boxes the same overshoot makes the line double back over itself.
- evidence: read
- severity: medium
- size: design
- cause: fixed three-leg construction assumes the turn lies before the destination edge
- confidence: sure

## The fixed left pane can consume all the space available to the right canvas
- where: apps/guide-stoat/src/steps/37-views/Views.css:32 (.views-pane--left)
- scenario: On a narrow guide window with less than 400 CSS pixels available to the flex row, the default left pane still takes 400 pixels and cannot shrink. The right pane can collapse to zero, making its editable view inaccessible. The same happens in a wider window when the seam is dragged beyond the available width.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/37-views/Views.tsx
- size: function
- cause: split width is independent of available row width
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

<!-- done: 7 findings, files read: 18 -->
