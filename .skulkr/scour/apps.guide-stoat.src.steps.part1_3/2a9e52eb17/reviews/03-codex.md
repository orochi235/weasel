## Delete box can remove an older box after grouping
- where: apps/guide-stoat/src/steps/08-selection/edits.ts:47 (deleteBox)
- scenario: Add Box 1, Box 2, and Box 3. Group Box 1 with Box 3 through the Boxes list. The new group sits above Box 2 and contains Box 1 followed by Box 3. Press Delete box twice. The first press deletes Box 3 as expected, but the second deletes Box 1 because it now paints last. Box 2 is the newest remaining addition.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/edits.ts
- size: design
- cause: paint order used as insertion order
- confidence: sure

## Add box can reuse a slot that still contains a box
- where: apps/guide-stoat/src/steps/08-selection/edits.ts:30 (addBox)
- scenario: Add three boxes, group Box 1 with Box 3, and press Delete box twice. This leaves only Box 2 in the second slot. Add box sees one surviving addition and places another Box 2 directly over it instead of filling a vacant slot.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/edits.ts
- size: function
- cause: survivor count used as free slot index
- confidence: sure

## A second touch can undo another box's active drag
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:38 (BoxHandle)
- scenario: Place a finger on each box before moving either. Drag both fingers in turn. Each document pointer session is active for its own pointer, and each builds a complete state from the original positions. Each move resets the other box to its origin, and the last release can overwrite the other drag's committed move.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx
- size: function
- cause: concurrent sessions overwrite whole state from press snapshots
- confidence: sure

## Returning an unchanged routing lever to Auto loses its displayed value
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:86 (BoxHandles)
- scenario: Pin the opening route's Auto stub at its current value of 75, then return it to Auto. Labkit invalidates the old report on a new Auto epoch. Neither side nor stub changes and reportAuto keeps its identity, so the effect does not report 75 for the new epoch and the control no longer reads out the value used by the route.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx
- size: function
- cause: report effect omits the Auto transition
- confidence: sure

## Automatic elbow overshoots a nearby destination and routes through its interior
- where: apps/guide-stoat/src/steps/33-routing-lab/route.ts:98 (route)
- scenario: Keep the first box at (40,60) and drag the second to (160,70) in the route trial. Auto chooses right and the facing edges are 10 units apart. The fallback stub is 24, turning at X=174 inside the second box and then approaching its left edge from inside. The documented half-gap stub would turn at X=155 between the boxes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/33-routing-lab/route.ts
- size: line
- cause: short positive gap uses the overlap fallback
- confidence: sure

## The split can collapse the right view to zero width
- where: apps/guide-stoat/src/steps/37-views/Views.css:30 (views-pane--left)
- scenario: Use the side-by-side demo in a frame with 500 CSS pixels of content width, then drag the splitter to its permitted 600-pixel maximum. The left pane cannot shrink and the right pane receives zero remaining width. Both views should remain usable across the permitted split range.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/37-views/Views.tsx, apps/guide-stoat/src/steps/37-views/Views.css
- size: function
- cause: split limits ignore available width
- confidence: sure

## Arrow keys settle an in-flight pointer drag and their movement can be lost
- where: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:65 (BoxHandle)
- scenario: Tab to the first box handle, start dragging it, then press an arrow key while holding the pointer. The key's setState settles the outstanding draft in labkit, joining what should be a separate keyboard step to the drag. The next pointer move or release recomputes the box from its press snapshot and overwrites the nudge.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx
- size: function
- cause: keyboard writes share the pointer draft and its stale position baseline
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

<!-- done: 7 findings, files read: 18 -->
