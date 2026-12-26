## An aligned overlap makes the elbow retrace its first leg
- where: apps/guide-stoat/src/steps/33-routing-lab/route.ts:175 (elbow)
- scenario: In the Route trial, move the second box to x=100, y=60, keeping the first at its initial x=40, y=60 and leaving Auto on. The route starts at (150,92), runs to (174,92), then reverses over that same segment on the way to (100,92). The overlapping boxes require some interior crossing, but the route can still keep its outward and inward legs without retracing itself. The fallback discards every detour when the boxes overlap on both axes, even if its direct route failed the no-reversal check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overlap fallback bypasses the direction check
- confidence: sure

## A phone-width layout clips the minimap and its controls
- where: apps/guide-stoat/src/steps/37-views/minimap.ts:15 (minimapRectIn)
- scenario: Open Views in the 375px frame used by its browser test. The split gives each pane at most about 185px even before the example's padding, but the minimap needs 188px just to keep its left edge on the canvas. Its right-aligned rectangle starts at a negative x, clipping its left side and making that part unavailable for navigation. The minimap should fit the measured left pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed minimap width inside a shrinking pane
- confidence: sure

## A rounded elbow can enter a box that the sharp elbow clears
- where: apps/guide-stoat/src/steps/33-routing-lab/route.ts:204 (route)
- scenario: Leave the first Route box at (40,60), move the second to (160,130), and pin Right with stub 70. The sharp route goes through (220,92), (220,127), (155,127), and (155,162) before reaching the second box at (160,162). Raising Corner radius to 40 rounds the turn at (155,127) into the second box's upper-left interior. The collision check tests only the sharp construction, so the drawn route loses the clearance that the construction shows.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: obstacle checks precede corner rounding
- confidence: likely

## Canceling a resize loses the preferred width saved before the frame narrowed
- where: apps/guide-stoat/src/steps/37-views/Views.tsx:62 (ViewsEditor)
- scenario: Open Views at its default 400px split, narrow the split row to 500px, drag the seam left a little, and cancel the drag. ResizeHandle rolls back by sending the displayed starting width of 296px through onInput. That callback replaces the stored width of 400px. Widening the frame now leaves the split at 296px even though the user canceled. Sessions wires both resize callbacks to its stored width the same way.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/38-sessions/Sessions.tsx
- size: function
- cause: transient and committed widths share one state slot
- confidence: sure

## A selection made after returning to the page can be lost on the next visit
- where: apps/guide-stoat/src/steps/38-sessions/Sessions.tsx:73 (SessionsEditor)
- scenario: Open Sessions, switch to another browser tab, then return. The first hide flushes the pending autosave. Click a box to change only a pane's selection, then leave or reload the page. The selection updates the pane through its scene subscription without rendering SessionsEditor, so the autosave has no pending save for the second leave and the old selection comes back.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selection changes do not reschedule autosave
- confidence: sure

## Straight mode can draw through the box it claims to leave
- where: apps/guide-stoat/src/steps/33-routing-lab/route.ts:193 (route)
- scenario: Keep the initial boxes, select Straight, and pin Leaves by to Left. The start is (40,92), but the next point on the segment travels right into the first box and stays inside until it exits at the bottom. The selected side should describe a departure from the box. Straight mode currently accepts a side it cannot leave along for this layout.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/33-routing-lab/config.ts
- size: design
- cause: straight routing accepts an incompatible departure side
- confidence: sure

## The splitter leaves the right pane one pixel below its declared minimum
- where: apps/guide-stoat/src/steps/37-views/split.ts:6 (paneBounds)
- scenario: In a 500px row using the default content-box sizing, press End. The split reserves 4px for the handle and sets the left pane to 296px. The handle occupies 5px including its 1px border, so the right pane is 199px even though the row has room for the promised 200px minimum. Both Views and Sessions use the same calculation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: seam width omits its border
- confidence: sure

## The dot shader flickers between a visible pattern and bare ground at low zoom
- where: apps/guide-stoat/src/steps/39-renderer/background.ts:35 (BACKGROUND_GLSL, BACKGROUND_WGSL)
- scenario: Set Dot spacing to 20, zoom to the 10% floor on a 1× display, and pan the workspace. The period is two pixels and the radius is a quarter pixel. With dot centers on pixel samples, some samples get strong dot ink. With centers half a pixel away on both axes, all samples have the same distance, so fwidth becomes zero and every dot disappears. The dot coverage should remain stable under a subpixel pan at fixed zoom. The WGSL copy at line 59 uses the same wrapped distance for its derivatives.
- evidence: read
- severity: low
- fix:
- size: function
- cause: antialiasing measures the already wrapped distance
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

<!-- done: 8 findings, files read: 21 -->
