## Auto stub jumps past the destination at small positive gaps
- where: apps/guide-stoat/src/steps/34-lab-pages/route.ts:95 (route)
- scenario: Start with the route page's boxes and move the second to x=166, y=100. The boxes still face horizontally and their facing sides are 16 units apart. Auto runs 24 units from x=150 to x=174, then doubles back to x=166. The documented half-gap would run 8 units to x=158. Moving the second box one unit farther right drops the auto stub from 24 to 9.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/34-lab-pages/route.ts
- size: line
- cause: fallback replaces the half-gap for positive gaps up to 16
- confidence: sure

## Two touch drags overwrite each other's box positions
- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:38 (BoxHandle)
- scenario: On the route page, put one finger on each box before moving either, then drag both. Each pointer has a separate session and writes a full state built from its press snapshot. Moving or releasing either finger restores the other box's old position. Canceling one drag after releasing the other can also erase the completed move.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx
- size: function
- cause: concurrent sessions replace the entire state from independent press snapshots
- confidence: sure

## Clicking a box fails to focus its arrow-key control
- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:37 (BoxHandle)
- scenario: Click the first box and then press ArrowRight. Canceling the pointerdown default prevents the browser from focusing the tab-focusable handle, and the handler never focuses it explicitly. The arrow therefore does not move the clicked box unless it already had focus.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx
- size: line
- cause: pointer press suppresses default focus
- confidence: sure

## Rotating a scene box leaves its link attached to the old edge
- where: apps/guide-stoat/src/steps/34-lab-pages/routingScene.ts:22 (routeOf)
- scenario: Use the scene page's select tool and the draw preset's rotate handle to turn box a by 90 degrees. The right-side midpoint of its original 80-by-48 rectangle is now outside the drawn box, yet the a-b link still starts there. The link should meet the painted box after the edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/34-lab-pages/routingScene.ts, apps/guide-stoat/src/steps/34-lab-pages/route.ts
- size: design
- cause: a rotatable pose is passed to an axis-aligned routing model
- confidence: sure

## Pinning the scene page's auto levers changes the links immediately
- where: apps/guide-stoat/src/steps/34-lab-pages/sceneInstrument.tsx:17 (SceneBody)
- scenario: Open a fresh scene page and pin Leaves by. With auto the b-c link leaves left, but the panel has no reported route value and pinning uses the schema's right default, flipping the link. Pinning Stub likewise uses the schema default of 40 even though a-b runs 48. The page needs a control that represents the per-link auto values so a pin does not silently substitute an unrelated fallback.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/34-lab-pages/sceneInstrument.tsx, apps/guide-stoat/src/steps/34-lab-pages/config.ts
- size: design
- cause: a shared auto control has no scene-derived reading for independently routed links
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
