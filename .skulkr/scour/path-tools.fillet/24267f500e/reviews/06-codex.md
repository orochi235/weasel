## Re-entering a crowded corner's drawn radius can shrink its cut
- where: packages/path-tools/src/fillet/cornerRadii.ts:29 (withCornerRadii)
- scenario: On a 100-by-100 square store radius 80 at two adjacent corners, so each draws at 50. Select one and ask for radius 50. Clearing that target lets the other corner grow to 80, so the target is capped at 20 and the other corner grows on screen. The requested 50 fits beside the other corner's original drawn cut of 50.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/corners.ts
- size: design
- cause: room calculation reruns allocation from the untouched corners' stored wants
- confidence: sure

## Dragging a closing corner selected through its alias leaves the other selected corners alone
- where: packages/path-tools/src/fillet/editFillet.ts:105 (editFilletAction)
- scenario: On a path with an explicit line back to its first point, select the closing endpoint index and another corner. Drag the first corner's widget. The widget emits the canonical start index, so the selection check fails and only that corner changes. The fillet commands and controls recognize the closing endpoint as selecting that same corner.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: selection check ignores the frame alias
- confidence: sure

## Changing shape on a mixed selection shrinks an already rounded corner
- where: packages/path-tools/src/fillet/filletCommands.ts:76 (changeCorners)
- scenario: Select two adjacent corners on a 100-by-100 square, one with an 80-unit cut and one sharp. Cycle their shape at the default 25% share. The sharp corner requests 25 and joint clamping reduces the existing 80 as well. The action says it keeps existing radii, so the new cut should fit in the 20 units left by its neighbor.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/cornerRadii.ts
- size: function
- cause: existing cuts compete with newly added cuts
- confidence: sure

## A nearby anchor can make a visible fillet widget ungrabbable
- where: packages/path-tools/src/fillet/filletWidgets.ts:51 (filletWidgets)
- scenario: At 100% zoom a sharp right-angle corner at (0, 0) opening toward positive x and y puts its widget at about (9.9, 9.9). Add an open two-point subpath whose endpoint is at (10, 10). That endpoint contributes no widget, so the widget remains visible. Its entire glyph falls within the endpoint's default 8 px square hit region, and the path affordance gives anchors priority over extension parts. Dragging the widget therefore grabs the endpoint.
- evidence: read
- severity: medium
- fix: packages/core/src/affordances/pathAnchors.ts
- size: design
- cause: widget placement checks other widgets only
- confidence: sure

## Setting the existing shape can enable a no-op on an explicitly closed contour
- where: packages/path-tools/src/fillet/filletCommands.ts:72 (changeCorners)
- scenario: On a polygon with a line explicitly returning to its first anchor, set a nonzero round spec on the line's endpoint through withCorner, then select that corner and request shape round. The edit is enabled and submits the same shape and radius because the write migrates the spec to the canonical index and sameCorners compares the raw slots. Both slots already name the same corner and the command's enablement contract disables the existing setting.
- evidence: read
- severity: low
- fix: packages/path-tools/src/fillet/cornerRadii.ts
- size: function
- cause: no-op detection treats closing aliases as distinct corners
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
