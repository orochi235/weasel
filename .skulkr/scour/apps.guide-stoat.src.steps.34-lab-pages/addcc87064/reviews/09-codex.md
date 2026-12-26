## Changing a setting during a box drag splits the drag's undo and can undo its cancellation
- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:70 (BoxHandle)
- scenario: Drag the first box on a touchscreen, use a second finger to change Style, then cancel the drag. The box returns to its starting point, but Undo now moves it back to its intermediate drag position. The canceled drag should leave the style change as the next undoable edit.
- evidence: read
- severity: medium
- size: design
- cause: the drag assumes its draft remains the trial's active write gesture across intervening edits
- confidence: sure

## Rounding a clear detour can put the route inside a box
- where: apps/guide-stoat/src/steps/34-lab-pages/route.ts:199 (route)
- scenario: Keep the first box at its opening position, move the second to (140, 125), pin Right with a stub of 5 and set Corner radius to 40. The sharp detour is clear, crossing the half-pixel gap at y=124.5 from x=155 to x=116. Rounding its bend at (155, 124.5) cuts inside the first box near its lower-right corner. The drawn route should clear both boxes.
- evidence: read
- severity: medium
- size: function
- cause: obstacle checks test the sharp construction rather than the rounded path
- confidence: sure

## The automatic stub can cross a separated rotated box
- where: apps/guide-stoat/src/steps/34-lab-pages/route.ts:186 (route)
- scenario: In the scene, resize and move two linked boxes to a 20×20 square centered at (10, 10) and a 35.36×35.36 square centered at (35, 33), rotated 45°. Their outlines are disjoint. Auto chooses Right and sees a negative horizontal gap to the destination's left tip, so it sends the stub from (20, 10) to (44, 10), through the rotated square between about x=33 and x=37. Every candidate inherits that first leg, although a shorter auto stub can turn before the square.
- evidence: read
- severity: medium
- size: function
- cause: auto stub uses the destination anchor projection and every fallback keeps the same first leg
- confidence: sure

## The annotation export crops boxes and routes moved outside the opening frame
- where: apps/guide-stoat/src/steps/34-lab-pages/routeMarks.ts:31 (ROUTE_MARKS.targets)
- scenario: Drag the second box 100 world units to the right from its opening position and export the marked picture. The box now starts at x=400 and ends at x=510, but the export stops at x=460. The picture documented as framing both boxes crops the second box against its original frame.
- evidence: read
- severity: medium
- size: design
- cause: the canvas target is fixed to the opening bounds
- confidence: sure

## A mark on the rounded stroke stays current after the stroke moves
- where: apps/guide-stoat/src/steps/34-lab-pages/routeMarks.ts:21 (MOVED_BY)
- scenario: Place a small Kink mark on the middle of the opening elbow's rounded stroke, then reduce Corner radius to zero. The stroke moves away to the sharp construction corner, but the mark stays solid. Marks can target the actual stroke, so the staleness check needs to account for radius when the elbow is drawn.
- evidence: read
- severity: low
- size: line
- cause: the staleness keys track the construction vertex and omit the rendered corner radius
- confidence: sure

## A layout shift during a drag offsets the box from the pointer
- where: apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:57 (BoxHandle)
- scenario: Drag a box, then move the browser viewport or scroll an ancestor so the trial moves on screen while the pointer is held. On the next pointer move, the live view is applied to the old screen origin, leaving the box offset from the pointer by the trial's shift.
- evidence: read
- severity: low
- size: function
- cause: viewport origin is captured at press and reused for the entire drag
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
