## Undo leaves a live box drag able to replay the movement
- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:73 (BoxHandle)
- scenario: Drag a box with the pointer still down, invoke the trial's Undo, then release at the same moved location → Undo restores the box, but the release drafts and settles the old movement again. The pointer session should stop writing when the edit it belonged to is undone.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: drag lifetime is independent of trial history
- confidence: sure

## Canceling a box drag after a parameter edit records the rollback as another undo step
- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:80 (BoxHandle)
- scenario: Move a box with one pointer, change Style with another input, then cancel the drag → the config write ends the state draft gesture, so the cancel's setState snapshots the moved position before restoring the box. The next Undo brings back the canceled movement instead of undoing the Style change.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cancel settles through a state write after an intervening edit ends the draft
- confidence: sure

## An elbow detour can cross its own outgoing stub
- where: apps/guide-stoat/src/steps/34-lab-pages/route.ts:170 (elbow)
- scenario: Keep the first box at (40,60), move the second to (300,110), and pin Stub at 270. With radius 0 the route goes from (150,92) to (420,92), then through (420,36), (276,36), and (276,142) to (300,142). The vertical return crosses the outgoing stub at (276,92). The equally short lower lane at y=198 clears both boxes and avoids the crossing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: detour validation checks consecutive legs and box interiors but misses nonconsecutive intersections
- confidence: sure

## Rounding a clear elbow can push the route inside a box
- where: apps/guide-stoat/src/steps/34-lab-pages/route.ts:199 (route)
- scenario: Keep the first box at (40,60), move the second to (145,126), pin Leaves by to Right and Stub to 1, and set Corner radius to 40. The elbow takes the clear lane at y=125 through (151,125) and (121,125). Rounding (151,125) cuts through the first box's lower-right interior. The radius should be reduced where the requested rounding consumes the available clearance.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: obstacle clearance is checked before corner rounding
- confidence: sure

## Touching facing anchors produce an out-and-back elbow through the destination
- where: apps/guide-stoat/src/steps/34-lab-pages/route.ts:186 (route)
- scenario: Move the second box to (150,60) with the first at (40,60) and leave the defaults. Both anchors are (150,92), but the zero gap selects a 24-unit stub. No detour clears its first leg, so the route goes to (174,92) inside the second box and doubles back to the shared anchor. Coincident facing anchors need no connecting travel.
- evidence: read
- severity: low
- fix:
- size: line
- cause: coincident endpoints take the nonpositive-gap stand-off
- confidence: sure

## Canceling a drag loses previously available Redo
- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:66 (BoxHandle)
- scenario: Nudge a box, undo the nudge, then start dragging a box and press Escape. The boxes return to their pre-drag positions, but the first draft already displaced the undone nudge from Redo. Canceling the drag should leave the previous Redo available.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useStateWrites.ts, packages/labkit/src/trial/useWriteGestures.ts
- size: design
- cause: provisional state writes record a history entry before the drag commits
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

<!-- done: 6 findings, files read: 12 -->
