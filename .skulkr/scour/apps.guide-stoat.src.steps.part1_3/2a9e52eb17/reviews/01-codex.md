## Grouping can make Delete box remove an older box
- where: apps/guide-stoat/src/steps/08-selection/edits.ts:46 (deleteBox)
- scenario: Add boxes 1, 2, and 3. Group 1 with 3, which moves 1 after 2 in paint order. Delete twice. The first deletion removes 3, and the second removes 1 while leaving 2. The documented behavior is to delete the newest remaining added box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/edits.ts
- size: function
- cause: paint order used as creation order
- confidence: sure

## Add box can place a new box on an occupied slot
- where: apps/guide-stoat/src/steps/08-selection/edits.ts:28 (addBox)
- scenario: Add boxes 1, 2, and 3, group 1 with 3, then use Delete box twice. Box 2 remains in slot 1. Add box uses the remaining count of one as its slot, so it draws a second Box 2 at the exact same position.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/edits.ts
- size: function
- cause: remaining count used as free slot index
- confidence: sure

## A second touch can erase the first box's drag
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:39 (BoxHandle)
- scenario: Put one finger on each box before moving either. Each pointer session snapshots both starting boxes. Move and release the first finger, then move and release the second. The second session writes its entire old snapshot plus its own move, returning the first box to its original position.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx
- size: function
- cause: independent pointer sessions write whole stale state
- confidence: sure

## Hidden boxes still intercept canvas drags
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:91 (BoxHandles)
- scenario: Uncheck Show Boxes, then drag from a point the first box used to occupy. The transparent handle is still mounted and moves the invisible box, changing the route while denying the canvas pan available immediately outside that rectangle.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx
- size: function
- cause: overlay ignores box layer visibility
- confidence: sure

## A positive horizontal gap can pick a stub longer than the gap
- where: apps/guide-stoat/src/steps/33-routing-lab/route.ts:98 (route)
- scenario: In the Route trial, drag the second box to (160, 80), leaving a 10-unit gap at the right side of the first box. Auto picks a 24-unit stub instead of the documented 5, turns at x=174 inside the second box, then doubles back to its left edge at x=160.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/33-routing-lab/route.ts
- size: line
- cause: fallback for short positive gaps overshoots destination
- confidence: sure

## Auto stub values can exceed the range a reader can pin
- where: apps/guide-stoat/src/steps/33-routing-lab/config.ts:19 (routingConfig)
- scenario: Drag the destination more than 320 units beyond the source edge along the departure axis, using pan or zoom for room. The route uses half that gap, above 160, but the Stub slider's maximum is 160. The reader cannot pin the current route by setting the slider to the reported automatic value.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/33-routing-lab/config.ts, apps/guide-stoat/src/steps/33-routing-lab/route.ts
- size: design
- cause: automatic and pinned stubs have different ranges
- confidence: sure

## Scene links ignore box rotation
- where: apps/guide-stoat/src/steps/33-routing-lab/routingScene.ts:23 (routeOf)
- scenario: In a Scene trial, select box A and rotate it 90 degrees using the rotate handle provided by the draw preset. Its drawn horizontal half-extent becomes 24, but the link still starts 40 units right of center, so the endpoint floats 16 units from the rotated box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/33-routing-lab/routingScene.ts, apps/guide-stoat/src/steps/33-routing-lab/route.ts
- size: design
- cause: link routing treats transformed poses as unturned rectangles
- confidence: sure

## Scene trials request automatic value quotes without supplying them
- where: apps/guide-stoat/src/steps/33-routing-lab/sceneInstrument.tsx:15 (SceneBody)
- scenario: Add a Scene trial and leave Leaves by and Stub on Auto. The shared settings schema requests quoted values, but the scene trial never calls reportAuto and has no schema resolver. Its links compute values individually, so the panel cannot quote the settings the scene used.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/33-routing-lab/sceneInstrument.tsx, apps/guide-stoat/src/steps/33-routing-lab/config.ts
- size: design
- cause: shared quote settings assume one route per trial
- confidence: sure

## The left pane can consume the right pane's entire drawable width
- where: apps/guide-stoat/src/steps/37-views/Views.css:30 (.views-pane--left)
- scenario: Open Views on a 600-pixel-wide window and use the seam's keyboard control to grow the left view toward its 600-pixel maximum. The fixed-width left pane plus the seam exceeds the inner container width, and the right canvas can collapse to zero width.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/37-views/Views.css, apps/guide-stoat/src/steps/37-views/Views.tsx
- size: function
- cause: fixed split limits ignore available width
- confidence: sure

## Returning a setting to Auto can leave its quote blank
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:86 (BoxHandles)
- scenario: Pin Leaves by while it is automatically Right, keeping Right selected, then unpin it. The computed side and stub and the report callback are all unchanged, so the effect does not run. Labkit invalidates the old report when the setting returns to Auto, leaving the quote blank until a later edit changes an effect dependency.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx
- size: line
- cause: report effect misses auto transitions with unchanged values
- confidence: sure

## Clicking a box handle does not focus it for arrow-key movement
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:38 (BoxHandle)
- scenario: Click a box and then press an arrow key to nudge it. Pointer down cancels the default focus action and never explicitly focuses the tab stop, so the key is handled by the previously focused control or the page.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx
- size: line
- cause: canceled pointer focus without replacement
- confidence: sure

## An elbow pinned away from an aligned destination doubles back through its source
- where: apps/guide-stoat/src/steps/33-routing-lab/route.ts:110 (route)
- scenario: Drag the second box to the first box's vertical centerline at y=92 and pin Leaves by to Left while the second box remains to the right. The path goes left from x=40 to x=16, reverses on the same line, then crosses the source's full width on its way to the destination. It needs a detour to honor the pinned exit without painting through the box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/33-routing-lab/route.ts
- size: function
- cause: collapsed perpendicular leg leaves a reversal through the source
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

<!-- done: 12 findings, files read: 18 -->
