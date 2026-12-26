## Rounding an elbow can put the visible route through a box its construction line clears
- where: apps/guide-stoat/src/steps/33-routing-lab/route.ts:204 (route)
- scenario: Keep the first box at (40,60), move the second to (100,126), and pin Right with stub 0 and radius 12. Both boxes are 110×64. The selected detour goes down the first box's right edge from (150,92) to (150,125), then turns left through the two-pixel gap. The rounded turn at (150,125) cuts inside the first box above y=124. The visible elbow should clear the box just as the accepted construction line does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clearance checked before corner rounding
- confidence: sure

## The minimap extends past the left edge of a phone-width pane
- where: apps/guide-stoat/src/steps/37-views/minimap.ts:14 (minimapRectIn)
- scenario: Open Views inside the 375px frame used by its browser test. Even without subtracting frame padding, the split gives the left canvas at most 185px, so the 180px minimap with an 8px right inset starts at a negative x. Part of the map is clipped by the canvas. The full minimap should fit within the canvas at a width the example explicitly supports.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed map width inside a shrinking pane
- confidence: sure

## Auto stub can turn inside a rotated destination even when the boxes are disjoint
- where: apps/guide-stoat/src/steps/33-routing-lab/route.ts:191 (route)
- scenario: Route rightward from the opening 110×64 box at (40,60) to a 110×64 box at (159,76) rotated by 45 degrees, with Stub on Auto. The destination's anchor is at roughly (168.75,108), so the opening leg goes from (150,92) to (159,92). The destination already begins at about x=152.75 on y=92, so every candidate contains a leg inside it. Auto should pick a shorter stub and route around the rotated box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: automatic stub measures the gap on the arrival centerline instead of checking the departure ray
- confidence: sure

## A selection made after the first page hide can disappear on the next visit
- where: apps/guide-stoat/src/steps/38-sessions/Sessions.tsx:73 (SessionsEditor)
- scenario: Open Sessions, switch browser tabs and back, then select Start in the left canvas with a click that leaves the camera alone. The first hide flushes and clears the pending save. The click updates the session and re-renders its Pane, so SessionsEditor does not schedule a new save. Leave or reload the page and the old selection is restored instead of Start.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: autosave schedules on parent renders without observing pane selection
- confidence: sure

## Canceling a seam drag can overwrite the width remembered for a wider frame
- where: apps/guide-stoat/src/steps/37-views/Views.tsx:62 (ViewsEditor)
- scenario: Start with the preferred left width of 400px, then shrink the row to about 500px so the visible left width is clamped to about 296px. Drag the seam left and press Escape. ResizeHandle restores the visible starting width through onInput, which writes about 296px over the remembered 400px. Widen the row again and the canceled drag has permanently changed its split. The Sessions seam has the same callback wiring.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/37-views/split.ts, apps/guide-stoat/src/steps/38-sessions/Sessions.tsx
- size: function
- cause: shared state for live preview and last committed width
- confidence: sure

## Files read

apps/guide-stoat/src/steps/33-routing-lab/RoutingLab.tsx
apps/guide-stoat/src/steps/33-routing-lab/config.ts
apps/guide-stoat/src/steps/33-routing-lab/layers.ts
apps/guide-stoat/src/steps/33-routing-lab/route.ts
apps/guide-stoat/src/steps/33-routing-lab/routeInstrument.tsx
apps/guide-stoat/src/steps/33-routing-lab/routingScene.ts
apps/guide-stoat/src/steps/33-routing-lab/sceneInstrument.tsx
apps/guide-stoat/src/steps/37-views/Pane.tsx
apps/guide-stoat/src/steps/37-views/Views.css
apps/guide-stoat/src/steps/37-views/Views.tsx
apps/guide-stoat/src/steps/37-views/minimap.ts
apps/guide-stoat/src/steps/37-views/split.ts
apps/guide-stoat/src/steps/37-views/testing/narrowFrame.tsx
apps/guide-stoat/src/steps/38-sessions/Pane.tsx
apps/guide-stoat/src/steps/38-sessions/Sessions.css
apps/guide-stoat/src/steps/38-sessions/Sessions.tsx
apps/guide-stoat/src/steps/38-sessions/documents.ts
apps/guide-stoat/src/steps/38-sessions/saved.ts
apps/guide-stoat/src/steps/39-renderer/Shading.css
apps/guide-stoat/src/steps/39-renderer/Shading.tsx
apps/guide-stoat/src/steps/39-renderer/background.ts

<!-- done: 5 findings, files read: 21 -->
