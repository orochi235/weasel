## Auto stub jumps backwards as the forward gap grows through 16 px
- where: apps/guide-stoat/src/steps/34-lab-pages/route.ts:95 (route)
- scenario: Move the second box horizontally while keeping the opening vertical offset. At a 16 px gap the auto stub is 24 px and the route doubles back into the destination side. At a 17 px gap the stub drops to 9 px. The documented half-gap rule would put both turns between the facing sides and move them smoothly.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: discontinuous fallback applied to positive gaps
- confidence: sure

## Radius changes leave marks on displaced elbow segments current
- where: apps/guide-stoat/src/steps/34-lab-pages/routeMarks.ts:25 (ROUTE_MARKS.targets)
- scenario: Mark the visible bend with Corner radius set to 0, then set it to 40. The rounded path no longer passes through the marked turn, but the mark remains current because the radius is absent from the position signature.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: signature tracks the construction frame instead of the drawn path
- confidence: sure

## Changes to hidden levers mark an unchanged route stale
- where: apps/guide-stoat/src/steps/34-lab-pages/routeMarks.ts:25 (ROUTE_MARKS.targets)
- scenario: Mark a Straight route, switch to Curved, change Tension, and switch back to Straight. The route is identical to the marked one because the Straight branch ignores Tension, but the mark remains stale. Stub likewise participates in stale checks for styles that ignore it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unconditional position dependencies for style-specific settings
- confidence: sure

## A rotated scene box leaves its connector attached to the old edge
- where: apps/guide-stoat/src/steps/34-lab-pages/routingScene.ts:22 (routeOf)
- scenario: Select one of the initial 80 by 48 boxes and rotate it 90 degrees with the Draw preset's rotate handle. The route still uses the original side midpoint 40 units from the center horizontally, although the visible vertical edge is now 24 units from the center.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/34-lab-pages/sceneInstrument.tsx, apps/guide-stoat/src/steps/34-lab-pages/route.ts
- size: design
- cause: the scene offers rotation while deriving anchors from unturned rectangles
- confidence: sure

## Concurrent box drags overwrite each other's positions
- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:38 (BoxHandle)
- scenario: On a touchscreen press the two boxes with different fingers before moving either. Move the first and then the second. Each pointer session writes its own full press-time snapshot with only its own box changed, so the second move resets the first box. Releasing or cancelling either pointer can likewise overwrite the other box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independent pointer sessions replace shared state from captured snapshots
- confidence: sure

## Switching zoom during a box drag breaks pointer tracking
- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:40 (BoxHandle)
- scenario: Hold a box with the mouse and zoom the trial using the wheel during the drag. The box overlay uses the new trial view, but subsequent pointer moves and the release still divide the entire drag displacement by the zoom from the press. The box no longer follows the pointer at its grabbed position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pointer mapping is frozen while the rendered camera can change
- confidence: likely

## A pinned elbow that points away from an aligned destination doubles back through its own box
- where: apps/guide-stoat/src/steps/34-lab-pages/route.ts:106 (route)
- scenario: Align the boxes horizontally, leave the destination on the right, and pin Leaves by to Left in Elbow mode. The two turn points coincide. Removing the duplicate leaves a reversal followed by a segment through the source box, rather than an elbow that routes around it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the elbow only allows one transverse leg, which collapses for aligned anchors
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
<!-- done: 7 findings, files read: 12 -->
