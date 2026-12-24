## Editing one radius can enlarge an unselected neighboring fillet
- where: packages/path-tools/src/fillet/cornerRadii.ts:28 (withCornerRadii)
- scenario: Load a 100-unit square with stored round radii of 80 on two adjacent corners. Both cuts draw at 50. Select one and set its radius to 40. The selected cut draws at 20 and the unselected one grows to 80. Keeping the unselected cut at its drawn 50 leaves enough room for the requested 40.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clearing targets lets unselected corners reclaim room from their stored radius requests
- confidence: sure

## Dragging a selected closing corner can skip the rest of the selection
- where: packages/path-tools/src/fillet/editFillet.ts:105 (editFilletAction)
- scenario: Select the explicit closing line's end index of a closed polygon and another corner. The closing end names the same corner as the first anchor, whose widget emits the first anchor's index. Drag that widget. The drag changes only the closing corner, although the radius controls recognize both corners as selected.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drag selection checks the hit index without checking the frame alias
- confidence: sure

## A shape-only command can shrink an existing fillet in a mixed selection
- where: packages/path-tools/src/fillet/filletCommands.ts:76 (changeCorners)
- scenario: On a 100-unit square, select an existing 90-unit fillet and its sharp neighbor, then choose Bevel in the fillet controls. The sharp corner requests 25 units even though 10 units are free beside the existing cut. The shared edge scales the existing cut down to about 78.26 units. The shape-only command promises to keep the existing cut, and the sharp corner can show its new shape within the remaining 10 units.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/cornerRadii.ts
- size: function
- cause: existing cuts and default cuts compete proportionally for shared room
- confidence: sure

## Dense widget clusters still scan every pair on each draw and hit test
- where: packages/path-tools/src/fillet/filletWidgets.ts:77 (crowdedIn)
- scenario: Zoom out on a detailed imported polygon with thousands of corners. Several thousand widgets can land within one 13-pixel grid cell. Even after each widget has found a neighbor and is known to be hidden, the loop still measures distance to every other occupant for every widget. Drawing and hit testing can each perform millions of distance calculations for a cluster whose widgets are all suppressed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the crowd scan continues after finding a qualifying neighbor
- confidence: sure

## A visible fillet widget's outer stroke lies outside its hit target
- where: packages/path-tools/src/fillet/filletWidgets.ts:31 (WIDGET_HIT_RADIUS_PX)
- scenario: Open a large square in path edit with fillet widgets visible. At an intact corner of a glyph, the fill vertex is exactly 4.5√2 pixels from the center. Its one-pixel outline paints outside that radius. A press on the outward portion of that visible stroke misses the widget, although the full drawn glyph is supposed to press it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hit radius covers the fill vertices but omits the stroke
- confidence: sure

## Setting a closing corner to its existing shape creates a redundant edit
- where: packages/path-tools/src/fillet/cornerRadii.ts:40 (sameCorners)
- scenario: Construct a closed polygon with an explicit closing line and use geom's withCorner to store a positive round fillet on that line's endpoint. Select the shared corner and invoke setFillets with shape round. It is enabled and commits because the same spec moves from the closing slot to the first slot, although the shape and radius already match and the action promises to disable that case.
- evidence: read
- severity: low
- fix: packages/path-tools/src/fillet/filletCommands.ts
- size: function
- cause: no-op detection compares storage slots rather than effective corner specs
- confidence: sure

## Files read

packages/path-tools/src/fairing/fairing.tsx
packages/path-tools/src/featurePresets.ts
packages/path-tools/src/fillet/cornerRadii.ts
packages/path-tools/src/fillet/editFillet.ts
packages/path-tools/src/fillet/filletCommands.ts
packages/path-tools/src/fillet/filletControls.ts
packages/path-tools/src/fillet/filletWidgets.ts

<!-- done: 6 findings, files read: 7 -->
