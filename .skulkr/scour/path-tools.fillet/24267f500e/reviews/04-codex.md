## Shape-only fillet changes resize both sides of an already clamped edge
- where: packages/path-tools/src/fillet/cornerRadii.ts:20 (withCornerRadii)
- scenario: Import a 100-unit square with radius 80 stored on two adjacent corners. Both cuts draw at 50. Select one and set only its shape. The helper reserves all 80 units of the unselected corner's request, caps the selected corner at 20, and lets the unselected corner grow to 80. A shape-only edit should preserve both 50-unit cuts.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/filletCommands.ts
- size: design
- cause: reserves the neighbor's stored request instead of its existing cut
- confidence: sure

## The handle-snap preset promises live reach changes but freezes reach at press
- where: packages/path-tools/src/featurePresets.ts:73 (createHandleSnapPreset)
- scenario: Supply a thunk returning a 6-degree reach, start a handle drag, and change the thunk to return 15 degrees. A handle 10 degrees off a step still does not snap despite the preset's promise that options are read every move. The extension only forwards reach to the snap session at startup.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the preset documentation omits the reach option's press-time semantics
- confidence: sure

## A fillet stored on an explicit closing anchor cannot be erased with its widget
- where: packages/path-tools/src/fillet/cornerRadii.ts:18 (withCornerRadii)
- scenario: Build a square with an explicit final line to its starting point followed by Z. Store a positive fillet on the final line's endpoint. Geometry draws it at the first corner via the closing-twin fallback, and the widget targets the first index. Drag the widget outward to zero or set the first corner's radius to zero. The helper only writes the first index, so the positive closing-twin spec still draws and the widget springs back.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/corners.ts, packages/path-tools/src/fillet/editFillet.ts, packages/path-tools/src/fillet/filletCommands.ts, packages/path-tools/src/fillet/filletControls.ts, packages/path-tools/src/fillet/filletWidgets.ts
- size: design
- cause: corner frames fold the closing endpoint but fillet edits only address the first spec slot
- confidence: sure

## A tangential widget drag silently assigns a shape to a bare corner
- where: packages/path-tools/src/fillet/editFillet.ts:138 (editFilletAction start)
- scenario: On a square with a bare corner, drag its widget perpendicular to the bisector and release. The dot product and radius stay zero, but the helper stores a round zero-radius spec and the reference check commits it. A subsequent drag with the fresh-corner shape set to bevel still creates a round cut because it sees that hidden spec.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a zero-displacement drag creates a fresh corner spec and commits by reference inequality
- confidence: sure

## The fillet panel reports requested setbacks as the cuts actually drawn
- where: packages/path-tools/src/fillet/filletControls.ts:82 (filletControlsState)
- scenario: Select the adjacent corners of a 100-unit square with stored radii 80 and 60. The panel marks the radius mixed using the raw inputs and reports 80 when only the first is selected, even though its radius field describes the distance cut along the edge and that cut is about 57.14. With both stored radii at 80 the panel reports a shared 80 while both cuts are 50.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the panel discards the frames' effective trim values
- confidence: sure

## The fillet panel treats distinct corner values as a shared value
- where: packages/path-tools/src/fillet/filletControls.ts:81 (filletControlsState)
- scenario: Select two separated corners with curvature parameters 5 and 6 and radii 10.001 and 10.004. The panel marks neither curvature nor radius as mixed because both curvatures clamp to 4 and both radii round to 10 before comparison. The mixed fields should show that the selected corners disagree even when the slider position or formatted numbers coincide.
- evidence: read
- severity: low
- fix:
- size: function
- cause: display normalization happens before equality checks
- confidence: sure

## The fillet glyph points off-center under nonuniform zoom
- where: packages/path-tools/src/fillet/filletWidgets.ts:97 (filletWidgetCommands)
- scenario: View a sharp 90-degree corner with a diagonal bisector at x scale 4 and y scale 1. The standoff puts the widget along a screen vector proportional to (1, 4), but the glyph faces back along a vector proportional to (-4, -1). Its cut points about 62 degrees away from the anchor instead of facing it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: orientation uses the transformed bisector instead of the screen direction to the anchor
- confidence: sure

## A small square's four fillet widgets stack on a single hit region
- where: packages/path-tools/src/fillet/filletWidgets.ts:111 (createFilletWidgetsExtension)
- scenario: Zoom a sharp square until each side is 14 times the square root of two screen pixels. Each corner places its widget 14 pixels inward, so all four centers coincide and all four hit squares cover the same area. Pressing anywhere in the stack can reach only the winning hit, leaving the other corners' widget drags inaccessible at that zoom.
- evidence: read
- severity: low
- fix:
- size: design
- cause: fixed inward offsets are placed without resolving overlapping widgets
- confidence: sure

## Files read

packages/path-tools/src/fairing/fairing.tsx
packages/path-tools/src/featurePresets.ts
packages/path-tools/src/fillet/cornerRadii.ts
packages/path-tools/src/fillet/editFillet.ts
packages/path-tools/src/fillet/filletCommands.ts
packages/path-tools/src/fillet/filletControls.ts
packages/path-tools/src/fillet/filletWidgets.ts

<!-- done: 8 findings, files read: 7 -->
