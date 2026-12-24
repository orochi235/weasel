## Dragging a selected closing anchor's fillet can skip the rest of the selection
- where: packages/path-tools/src/fillet/editFillet.ts:105 (editFilletAction)
- scenario: A closed contour has an explicit closing line to its start. Select its closing-line endpoint and another corner, then drag the widget on the start. The widget uses the canonical start index, so the drag changes only that corner even though the endpoint alias selects the same corner for the fillet commands.
- evidence: read
- severity: medium
- size: line
- cause: pressed corner selection ignores its closing alias
- confidence: sure

## Setting a fillet to its displayed radius can shrink it
- where: packages/path-tools/src/fillet/cornerRadii.ts:28 (withCornerRadii)
- scenario: Two round corners each store an 80-unit radius and share a straight edge shortened from 200 to 100 units by an anchor edit. Their other edges have room, so both draw at 50. With just one corner selected, setting its radius to the displayed 50 temporarily clears it, lets its neighbor grow to 80, then limits the selected corner to 20. The selected corner should stay at 50 and the neighbor should keep its existing cut.
- evidence: read
- severity: medium
- size: function
- cause: clearing targets recomputes unselected cuts from stored requests
- confidence: sure

## Diagonally crowded fillet widgets keep overlapping hit targets
- where: packages/path-tools/src/fillet/filletWidgets.ts:55 (filletWidgets)
- scenario: Zoom until two widget centers differ by 10 screen pixels along each axis. The center distance is about 14.14 px, so both widgets survive the 12.73 px cutoff. The point affordance uses a screen-aligned square of half-extent about 6.36 px, so a roughly 2.73 px square presses both widgets. The crowding check should use the same geometry as the hit test.
- evidence: read
- severity: low
- size: function
- cause: circular crowding test for square hit regions
- confidence: sure

## Zooming out on a dense path can stall fillet widget rendering and hit testing
- where: packages/path-tools/src/fillet/filletWidgets.ts:76 (crowdedIn)
- scenario: Edit a detailed imported outline or a path with repeated zigzags, then zoom out until thousands of eligible widgets land in one grid cell. Every widget scans every other widget even after it has already found a neighbor that hides it. Both overlay construction and hit testing can perform millions of distance calculations for the same fully hidden group.
- evidence: read
- severity: medium
- size: function
- cause: exhaustive pair checks within occupied cells
- confidence: sure

## Files read

packages/path-tools/src/fairing/fairing.tsx
packages/path-tools/src/featurePresets.ts
packages/path-tools/src/fillet/cornerRadii.ts
packages/path-tools/src/fillet/editFillet.ts
packages/path-tools/src/fillet/filletCommands.ts
packages/path-tools/src/fillet/filletControls.ts
packages/path-tools/src/fillet/filletWidgets.ts

<!-- done: 4 findings, files read: 7 -->
