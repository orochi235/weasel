## A rounded detour can cut into the box it leaves

- where: apps/guide-stoat/src/steps/33-routing-lab/route.ts:203 (route)
- scenario: Move the second box to (0, 130), pin Left and set Stub to 0. The elbow runs down the first box's left edge from (40, 92) to (40, 127), then right across the gap. The default radius of 12 rounds that turn into the first box, whose bottom is at y=124. The visible curve should stay outside the box as the sharp construction does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clearance is checked before rounding
- confidence: sure

## The minimap is clipped in the phone-width split

- where: apps/guide-stoat/src/steps/37-views/minimap.ts:14 (minimapRectIn)
- scenario: Open Views in the 375px frame used by the guide's narrow-layout check. Even without padding, the left pane can be at most 185px wide. The fixed 180px minimap plus its 8px right inset puts its left edge outside the canvas, where the canvas clips it. The map and its viewport markers should fit inside the pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed map width in a responsive pane
- confidence: sure

## Canceling a resize forgets the preferred width of a clamped pane

- where: apps/guide-stoat/src/steps/37-views/Views.tsx:62 (ViewsEditor)
- scenario: Leave the preferred width at 400px, narrow the split row to 454px so the pane clamps to 250px, drag the seam left, then press Escape. The handle rolls back through onInput to its displayed starting width of 250px, which overwrites the remembered width. Widening the row leaves the pane at 250px. It should return to 400px after a canceled edit. The Sessions seam uses the same wiring.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/38-sessions/Sessions.tsx
- size: function
- cause: draft and rollback inputs overwrite the committed preference
- confidence: sure

## A selection made after the first backgrounding can be lost

- where: apps/guide-stoat/src/steps/38-sessions/Sessions.tsx:73 (SessionsEditor)
- scenario: Open the example, switch to another browser tab, then return and click Start in the right pane without moving its camera. Close or reload the tab. The first visibility change consumes the pending save. The selection change re-renders the pane via its subscription, leaving SessionsEditor and its autosave effect untouched. The later leave can therefore restore the earlier empty selection instead of Start.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: autosave scheduling has no selection subscription
- confidence: sure

## Straight routing can run inward through the chosen departure side

- where: apps/guide-stoat/src/steps/33-routing-lab/route.ts:193 (route)
- scenario: Keep the opening boxes, select Straight and pin Leaves by to Left. The segment starts at (40, 92) and heads right toward (300, 262), crossing the interior of the first box. A departure from its left side should head out of the box. The settings need to account for combinations where a straight segment cannot honor the chosen departure.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/33-routing-lab/config.ts
- size: design
- cause: straight mode accepts incompatible departure sides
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
