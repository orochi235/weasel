## Auto stub overshoots nearby boxes and jumps as the gap crosses 16
- where: apps/guide-stoat/src/steps/33-routing-lab/route.ts:98 (route)
- scenario: In the Route trial, move the second box to x=166 and y=110 with the first at home. Both boxes face horizontally and the gap is 16. Auto chooses a 24-unit stub, overshoots the target's entry edge, and routes back through the target's interior. Moving the second box one unit farther switches the stub to 9. Both positive gaps should follow the documented halfway rule.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: fallback applied to positive gaps
- confidence: sure

## Simultaneous box drags overwrite each other's moves
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:39 (BoxHandle)
- scenario: On a touchscreen, press both box handles before moving either finger, then drag each and release. Each pointer session writes both boxes using its own press snapshot, so the second release can reset the first box to its original position. The two drags should preserve both moves or the second press should be rejected.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: concurrent sessions write whole press snapshots
- confidence: sure

## Rotating a scene box leaves its connector anchored to the unrotated edge
- where: apps/guide-stoat/src/steps/33-routing-lab/routingScene.ts:23 (routeOf)
- scenario: In the Scene trial, select the first box and turn it 90 degrees using the rotate affordance mounted by the draw preset. Its outgoing connection still uses the anchor calculated from the unturned rectangle. The connector should follow the transformed edge, or the trial should only offer transforms its routing supports.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/33-routing-lab/route.ts, apps/guide-stoat/src/steps/33-routing-lab/sceneInstrument.tsx
- size: design
- cause: scene permits rotation while routing uses axis-aligned poses
- confidence: sure

## The right view can collapse when the divider moves toward the frame edge
- where: apps/guide-stoat/src/steps/37-views/Views.css:30 (.views-pane--left)
- scenario: Open the example in a 560 CSS pixel frame and drag the divider toward its allowed 600 pixel position. The left pane takes its full fixed width and refuses to shrink, leaving the right pane zero width. A divider in a two-view editor should reserve usable room for both views.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/37-views/Views.tsx
- size: function
- cause: divider range is independent of available width
- confidence: sure

## Grouping added boxes changes which box Delete box considers newest
- where: apps/guide-stoat/src/steps/08-selection/edits.ts:47 (deleteBox)
- scenario: Add Box 1, Box 2, and Box 3. Group Boxes 1 and 3, which puts their group in Box 3's former paint position above Box 2. Press Delete box twice. The first press deletes Box 3 and the second deletes Box 1, although Box 2 was added later. Pressing Add box again then places another Box 2 directly over the surviving Box 2 because the slot is derived from the count.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: paint order stands in for creation and slot order
- confidence: sure

## Files read

apps/guide-stoat/src/steps/08-selection/drawBox.ts
apps/guide-stoat/src/steps/08-selection/edits.ts
apps/guide-stoat/src/steps/08-selection/groups.ts
apps/guide-stoat/src/steps/24-paths/PathReadout.tsx
apps/guide-stoat/src/steps/24-paths/Paths.css
apps/guide-stoat/src/steps/24-paths/Paths.tsx
apps/guide-stoat/src/steps/24-paths/document.ts
apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx
apps/guide-stoat/src/steps/33-routing-lab/RoutingLab.css
apps/guide-stoat/src/steps/33-routing-lab/RoutingLab.tsx
apps/guide-stoat/src/steps/33-routing-lab/config.ts
apps/guide-stoat/src/steps/33-routing-lab/layers.ts
apps/guide-stoat/src/steps/33-routing-lab/route.ts
apps/guide-stoat/src/steps/33-routing-lab/routeInstrument.tsx
apps/guide-stoat/src/steps/33-routing-lab/routingScene.ts
apps/guide-stoat/src/steps/33-routing-lab/sceneInstrument.tsx
apps/guide-stoat/src/steps/37-views/Pane.tsx
apps/guide-stoat/src/steps/37-views/Views.css

<!-- done: 5 findings, files read: 18 -->
