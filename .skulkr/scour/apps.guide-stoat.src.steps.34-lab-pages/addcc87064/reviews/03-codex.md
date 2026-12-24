## Returning Leaves by to Auto can leave its resolved value blank
- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:83 (BoxHandles)
- scenario: With the opening boxes, Auto resolves to Right. Pin Right, then return to Auto. The report from the previous Auto stretch expires, but the effect dependencies still contain the same side and stub, so the panel loses the quoted Right value until geometry changes the result. It should quote Right immediately.
- evidence: read
- severity: medium
- size: design
- cause: report effect does not track Auto transitions
- confidence: sure

## Two simultaneous box drags overwrite each other's movement
- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:38 (BoxHandle)
- scenario: Start one finger on each box before either moves, then move and release both. Each pointer session writes its own full press-time snapshot plus one box's displacement. The second release restores the first box to its starting position. The handles should either enforce a single active drag or preserve both moves.
- evidence: read
- severity: medium
- size: function
- cause: independent pointer sessions replace shared state from stale snapshots
- confidence: sure

## Clicking a box handle does not focus it for arrow-key movement
- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:37 (BoxHandle)
- scenario: With focus on a panel control, click a box and press an arrow key. The prevented pointer-down default and lack of an explicit focus call leave the box unfocused, so its nudge handler never receives the key. Clicking the handle should put keyboard focus on it.
- evidence: read
- severity: low
- size: line
- cause: pointer default canceled without restoring focus
- confidence: sure

## Zooming during a box drag detaches the box from the pointer
- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:40 (BoxHandle)
- scenario: Hold a box with the mouse, zoom the trial with the wheel, and continue dragging or release. The handle is drawn with the new camera, but the session converts the entire displacement using the press-time zoom and ignores any change in pan. The grabbed world point should stay under the pointer, or the camera change should end the drag.
- evidence: read
- severity: medium
- size: function
- cause: drag conversion freezes the camera at pointer-down
- confidence: likely

## A small clear gap makes the automatic elbow approach through the destination box
- where: apps/guide-stoat/src/steps/34-lab-pages/route.ts:95 (route)
- scenario: Drag the destination to (160, 100) with the source at its opening position, and set the corner radius to zero. Both levers are Auto. The side-to-side gap is 10 world units, but the elbow runs 24 units before turning, so its final horizontal leg approaches the destination's left anchor from 14 units inside the destination. The documented halfway stub would keep the route in the clear gap.
- evidence: read
- severity: medium
- size: line
- cause: minimum-gap fallback overshoots a positive gap
- confidence: sure

## An elbow can double back through the source when its departure side is pinned
- where: apps/guide-stoat/src/steps/34-lab-pages/route.ts:108 (route)
- scenario: Move the second box to the same y coordinate as the first while it remains to the right. Choose Elbow, pin Leaves by to Left, and set radius to zero. The route goes left from the first box and then reverses along the same horizontal line, passing through the source to reach the target. It should turn around the source while honoring the pinned departure side.
- evidence: read
- severity: medium
- size: design
- cause: three-leg construction has no clearance leg for a reverse departure
- confidence: sure

## Corner radius changes leave marks on the old elbow looking current
- where: apps/guide-stoat/src/steps/34-lab-pages/routeMarks.ts:25 (ROUTE_MARKS)
- scenario: Set the radius to zero, pin a Kink mark to a sharp elbow vertex, then raise the radius. The rendered route no longer goes through that vertex, but the mark stays current because radius is absent from the position dependencies. A mark on the old route should become stale when the corner is reshaped.
- evidence: read
- severity: low
- size: line
- cause: staleness tracks construction vertices instead of the rendered corner
- confidence: sure

## The scene page requests Auto readouts that it never supplies
- where: apps/guide-stoat/src/steps/34-lab-pages/sceneInstrument.tsx:27 (sceneInstrument)
- scenario: Open the scene page with the default elbow configuration. Both Leaves by and Stub request quoted Auto values, but only the route page reports values. In the scene, A to B leaves right and B to C leaves left, with different computed stubs, so a single quoted value could not describe them. The scene's controls should either identify each link's result or omit the single-value quote.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/34-lab-pages/config.ts
- size: function
- cause: single-route quote settings reused for independently routed links
- confidence: sure

## Files read

apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx
apps/guide-stoat/src/steps/34-lab-pages/RouteLength.tsx
apps/guide-stoat/src/steps/34-lab-pages/RoutingLab.css
apps/guide-stoat/src/steps/34-lab-pages/RoutingLab.tsx
apps/guide-stoat/src/steps/34-lab-pages/config.ts
apps/guide-stoat/src/steps/34-lab-pages/layers.ts
apps/guide-stoat/src/steps/34-lab-pages/pages.ts
apps/guide-stoat/src/steps/34-lab-pages/route.ts
apps/guide-stoat/src/steps/34-lab-pages/routeInstrument.tsx
apps/guide-stoat/src/steps/34-lab-pages/routeMarks.ts
apps/guide-stoat/src/steps/34-lab-pages/routingScene.ts
apps/guide-stoat/src/steps/34-lab-pages/sceneInstrument.tsx
<!-- done: 8 findings, files read: 12 -->
