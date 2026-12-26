## Undo during a box drag can be overwritten by the held pointer
- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:61 (BoxHandle)
- scenario: Drag a box and invoke the trial's Undo with the pointer still held. Undo restores the earlier state and ends labkit's draft gesture, but the control drag stays live. The next pointer move drafts another position from the original grip and creates a fresh undo step. Even without another move, releasing can commit the cached position and overwrite the undo.
- evidence: read
- severity: medium
- size: design
- cause: pointer session outlives the trial edit it owns
- confidence: sure

## Rounded elbow detours can cut through a box they were routed around
- where: apps/guide-stoat/src/steps/34-lab-pages/route.ts:199 (route)
- scenario: Keep the first box at its initial bounds (40,60,110,64), move the second to (160,125,110,64), and pin Right and a stub of 40. The clear detour crosses the half-pixel lane at y=124.5 and turns down at x=155. Rounding that turn with the default radius of 12 puts part of the bend at x>160 and y>125, inside the second box. The elbow should preserve the clearance of the detour it selected.
- evidence: read
- severity: medium
- size: function
- cause: clearance is checked before rounding
- confidence: sure

## Overlapping boxes can take a detour despite the overlap routing rule
- where: apps/guide-stoat/src/steps/34-lab-pages/route.ts:172 (elbow)
- scenario: Keep the first box at (40,60,110,64) and move the second to (140,110,110,64). They overlap by 10×14, with both rightward-route anchors exposed. The three-leg path crosses the second box, so the search finds an outside lane at x=16 and y=36 and takes it. The overlap rule in docs/unruled.md says overlapping boxes keep the three legs.
- evidence: read
- severity: low
- size: function
- cause: clear detours are accepted before checking whether the boxes overlap
- confidence: sure

## Route exports crop boxes moved outside the opening picture
- where: apps/guide-stoat/src/steps/34-lab-pages/routeMarks.ts:31 (ROUTE_MARKS.targets)
- scenario: Move the second box down until its bottom is past world y=340, then export the marked picture. The PNG or SVG is limited to the opening 460×340 rectangle and crops the box the reader can still see by panning. The export should contain both boxes and the route, with existing marks staying where they were placed. This is already tracked in docs/TODO.md.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/34-lab-pages/routeMarks.ts, packages/labkit/src/annotations/types.ts, packages/labkit/src/annotations/canvasTarget.ts
- size: design
- cause: the export extent is tied to the fixed mark coordinate frame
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

<!-- done: 4 findings, files read: 12 -->
