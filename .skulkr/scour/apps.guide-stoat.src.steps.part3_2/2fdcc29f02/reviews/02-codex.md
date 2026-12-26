## Rounded elbow detours can cut through a box that the sharp route clears
- where: apps/guide-stoat/src/steps/33-routing-lab/route.ts:204 (route)
- scenario: Leave the first box at (40,60), move the second to (152,126), and pin a rightward stub of 60 with radius 40. With the lab's 110 × 64 boxes, the clear sharp detour runs from (210,125) left to (151,125) and then down toward (151,158). Rounding the turn at (151,125) cuts into the second box at x > 152 and y > 126. The rendered path should clear the box as the accepted construction does.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: clearance checked before rounding
- confidence: sure

## The minimap extends past the left pane on phone-width embeds
- where: apps/guide-stoat/src/steps/37-views/minimap.ts:14 (minimapRectIn)
- scenario: Open Views in the 375 CSS pixel frame used by the narrow-frame test. The split gives the left pane at most 185 pixels, while the minimap needs 188 for its fixed width and right inset. Its left edge lands at a negative canvas coordinate and clips part of the map. The map and its camera markers should fit in the pane.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: fixed minimap size and fit in a responsive pane
- confidence: sure

## Canceling a seam drag can discard the width saved before the frame narrowed
- where: apps/guide-stoat/src/steps/37-views/Views.tsx:62 (ViewsEditor)
- scenario: Drag the seam to 600 in a wide frame, then narrow the frame until the largest allowed pane is 296. Start dragging the seam left and press Escape. ResizeHandle sends the starting displayed width, 296, through onInput as part of cancellation, overwriting 600. Widening the frame now leaves the pane at 296. Sessions wires its resize handle the same way. A canceled drag should preserve the previous preference so widening restores 600.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/38-sessions/Sessions.tsx
- size: function
- cause: displayed draft and committed width share state
- confidence: sure

## The split budgets four pixels for a five-pixel seam
- where: apps/guide-stoat/src/steps/37-views/split.ts:6 (paneBounds)
- scenario: Mount Views or Sessions in a host with default content-box sizing and a 504-pixel split row, then move the seam to End. The left pane becomes 300 pixels, while the divider's 4-pixel width and 1-pixel border leave 199 pixels on the right. The documented right minimum is 200 pixels.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ResizeHandle/ResizeHandle.module.css
- size: line
- cause: divider border omitted from layout budget
- confidence: sure

## Dots turn into a moving alias pattern at the supported minimum zoom
- where: apps/guide-stoat/src/steps/39-renderer/background.ts:35 (BACKGROUND_GLSL and BACKGROUND_WGSL)
- scenario: Set Dot spacing to 8 and zoom out to 10% on a 1× display. A dot period spans 0.8 screen pixels, so neighboring fragments skip over pattern cells. The shaders estimate coverage from the difference between already wrapped distances. That difference can vanish or stay small even when the footprint spans a full cell, causing the exposed ground to show larger false patterns that shift while panning. At this scale the shader should approach the grid's average coverage.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: derivatives taken after periodic wrapping
- confidence: sure

## A clear pinned-stub detour can cross its own first leg
- where: apps/guide-stoat/src/steps/33-routing-lab/route.ts:175 (elbow)
- scenario: Leave the first box at (40,60), place the second at (300,100), and set a rightward stub of 160 with radius 0. The stub runs from (150,92) to (310,92). The accepted route goes up to y=36, left to x=276, then down to y=132, crossing the first leg at (276,92). The connector can keep both the pinned stub and arrival side without crossing itself by routing above the stub, around the far side of the second box, and underneath it before approaching the left anchor.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: clearance checks ignore crossings between nonadjacent legs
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

<!-- done: 6 findings, files read: 21 -->
