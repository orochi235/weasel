## Simultaneous box drags overwrite each other's positions
- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:39 (BoxHandle)
- scenario: On a touchscreen, press the two box handles with separate fingers and move them alternately. Each session drafts a full copy of the state captured at its own press, so moving or releasing one finger restores the other box to its captured position. The two moves should preserve each other or the second drag should be rejected.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx
- size: function
- cause: independent pointer sessions write entire stale snapshots
- confidence: sure

## Automatic stubs overshoot the destination as the gap narrows
- where: apps/guide-stoat/src/steps/34-lab-pages/route.ts:95 (route)
- scenario: With default settings, drag the second box left to x=166 while it stays at y=230. The source's right edge is x=150 and the destination's left edge is x=166. The elbow turns at x=174 and then approaches the destination from inside the second box. The documented half-gap stub would turn at x=158. Moving the box one pixel right changes the stub from 24 to 9.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/34-lab-pages/route.ts
- size: line
- cause: discontinuous positive-gap fallback
- confidence: sure

## Route handles bypass the dispatcher that arbitrates competing gestures
- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:35 (BoxHandle)
- scenario: Begin dragging a box, then use the trackpad or wheel to zoom the trial while the pointer remains down. The camera can change independently, while the box handler keeps converting screen deltas with the zoom captured at press time. The grabbed point can move away from the pointer. The reference example should bind the move through the gesture system and arbitrate or account for camera changes during the drag.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx, apps/guide-stoat/src/steps/34-lab-pages/routeInstrument.tsx
- size: design
- cause: standalone drag session uses a press-time camera transform
- confidence: likely

## Rotating a scene box leaves its link attached to the old edge
- where: apps/guide-stoat/src/steps/34-lab-pages/routingScene.ts:22 (routeOf)
- scenario: Use the Scene page's select tool and the draw preset's rotate handle to rotate box A by 90 degrees. The default A–B link uses the midpoint of the unrotated 80-unit right edge, even though the rotated box extends only 24 units horizontally from its center. The link should meet the visible edge, or rotation should be unavailable for these boxes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/34-lab-pages/routingScene.ts, apps/guide-stoat/src/steps/34-lab-pages/sceneInstrument.tsx
- size: design
- cause: editable scene enables rotation while routing reads unturned rectangles
- confidence: likely

## Route picture exports crop boxes moved past the starting frame
- where: apps/guide-stoat/src/steps/34-lab-pages/routeMarks.ts:22 (ROUTE_MARKS.targets)
- scenario: Pan or zoom for room and move the second box to x=480. It and its link are still visible in the live trial, but the picture compositor clips the layers at world x=460. The exported figure cuts off the destination and the final part of the route.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/34-lab-pages/routeMarks.ts
- size: design
- cause: fixed annotation and export bounds for movable geometry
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

<!-- done: 5 findings, files read: 12 -->
