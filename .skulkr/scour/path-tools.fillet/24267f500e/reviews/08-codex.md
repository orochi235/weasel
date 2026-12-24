## Dragging a corner selected through its closing anchor drops the group selection
- where: packages/path-tools/src/fillet/editFillet.ts:105 (editFilletAction)
- scenario: Select the explicit closing-line end of a closed subpath and another corner, then drag the closing corner's widget → its hit kind contains the canonical frame index, so the drag changes only that corner. Both selected corners should participate, as they do for the selection commands.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/editFillet.ts
- size: line
- cause: selection check ignores the frame alias
- confidence: sure

## Editing one corner can let an unselected neighbor take over its cut
- where: packages/path-tools/src/fillet/cornerRadii.ts:30 (withCornerRadii)
- scenario: Shorten a shared edge to 100 while both corners retain stored radii of 100, so each currently cuts 50. Select one corner and set its radius to 40 → clearing it for the room calculation lets its unselected neighbor take all 100, which caps the requested 40 at zero. The edit should reserve the neighbor's existing 50 and allow the requested 40.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/cornerRadii.ts
- size: function
- cause: room is computed after allowing untouched corners to expand
- confidence: sure

## Changing shape on a mixed sharp and rounded selection shrinks existing cuts
- where: packages/path-tools/src/fillet/filletCommands.ts:75 (changeCorners)
- scenario: Select adjacent corners on a 100-unit square edge with cuts of 90 and zero, then choose Bevel in the shape control → the new sharp-corner cut asks for 25 and competes with the existing 90, reducing it to about 78.26. A shape-only edit should preserve the existing cut and size the new bevel within the remaining room.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/filletCommands.ts, packages/path-tools/src/fillet/cornerRadii.ts
- size: function
- cause: existing cuts and newly sized corners compete as equal targets
- confidence: sure

## Zoomed-out dense paths trigger quadratic widget crowding checks
- where: packages/path-tools/src/fillet/filletWidgets.ts:63 (crowdedIn)
- scenario: Open a densely sampled angular path and zoom until thousands of eligible widgets project into one grid cell → both placement callers compare every widget to every other widget even after finding that each is crowded. Drawing and pressing can stall while deciding to omit all those widgets.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/filletWidgets.ts
- size: function
- cause: neighbor search keeps scanning after establishing crowding
- confidence: sure

## The visible fillet widget outline extends beyond its hit area
- where: packages/path-tools/src/fillet/filletWidgets.ts:32 (WIDGET_HIT_RADIUS_PX)
- scenario: Try to drag from the outer half of the stroke at an uncut corner of the widget's square glyph → its distance from the center exceeds the radius to the square's path vertex, so the visible outline misses the widget hit test. The drawn stroke should be included in the hit extent.
- evidence: read
- severity: low
- fix: packages/path-tools/src/fillet/filletWidgets.ts
- size: line
- cause: hit radius uses the outline centerline and omits stroke width
- confidence: sure

## Files read

packages/path-tools/src/fairing/fairing.tsx
packages/path-tools/src/featurePresets.ts
packages/path-tools/src/fillet/cornerRadii.ts
packages/path-tools/src/fillet/editFillet.ts
packages/path-tools/src/fillet/filletCommands.ts
packages/path-tools/src/fillet/filletControls.ts
packages/path-tools/src/fillet/filletWidgets.ts

<!-- done: 5 findings, files read: 7 -->
