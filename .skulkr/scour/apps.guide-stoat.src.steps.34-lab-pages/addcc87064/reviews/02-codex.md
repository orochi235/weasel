## Auto stub overshoots the receiving box when the gap is small

- where: apps/guide-stoat/src/steps/34-lab-pages/route.ts:95 (route)
- scenario: From the opening route trial, pin Leaves by to Right and move the second box left 14 arrow steps. Its left edge is now at x=160, ten units beyond the first box's right edge. Auto stub uses 24, putting the vertical leg at x=174 and approaching the receiving edge through the box. The documented half-gap puts the leg at x=155.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: short positive gaps use a fixed fallback
- confidence: sure

## A release or cancellation of one drag overwrites the other box's movement

- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:38 (BoxHandle)
- scenario: On a touchscreen, press each box with a different finger and drag both. Each pointer session writes a full state from its own press-time snapshot. Releasing either can snap the other box back, and cancelling either can restore both boxes even after the other pointer has committed. Each gesture should preserve the other box's changes or the trial should admit only one active drag.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: independent pointer sessions replace shared state from stale snapshots
- confidence: sure

## Clicking a box handle does not focus it for arrow-key movement

- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:37 (BoxHandle)
- scenario: Click the second box and then press Left. Cancelling the pointer-down default suppresses mouse focus and the handler never focuses the handle. The key goes to the previously focused element, which can even be the other box, instead of moving the box just clicked.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: pointer down cancels native focus without setting focus
- confidence: sure

## Scene links stay attached to the unrotated outline when a box is rotated

- where: apps/guide-stoat/src/steps/34-lab-pages/routingScene.ts:22 (routeOf)
- scenario: Select the first 80-by-48 box in the scene trial and rotate it by 90 degrees with the transform handle enabled by the draw preset. The route still uses the old right-side midpoint, 40 units to the right of center. The visible right edge is now 24 units from center, so the link starts outside the box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/34-lab-pages/route.ts
- size: design
- cause: derived route discards endpoint orientation
- confidence: sure

## Routing settings skip duplicated links

- where: apps/guide-stoat/src/steps/34-lab-pages/routingScene.ts:74 (routeLinksWith)
- scenario: Select the scene's boxes and links and duplicate them with the draw preset's Duplicate action. The copied links have fresh IDs and retain their derivations. Change Style to Straight. Only the two original links change, while the copies retain their old style even though they are in the same trial.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: settings writes enumerate seed IDs instead of live links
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
