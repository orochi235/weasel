## Radius clamping reserves an untouched corner's requested cut even when it draws a much smaller one
- where: packages/path-tools/src/fillet/cornerRadii.ts:20 (withCornerRadii)
- scenario: On a 100-by-40 rectangle, store a radius of 100 at one corner and ask for 20 at its sharp neighbor across the 100-unit edge. The untouched corner draws a 40-unit cut because of its short edge, so both cuts fit. The command stores zero at the new corner because maxTrim subtracts the neighbor's requested 100 along the shared edge.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/corners.ts
- size: design
- cause: room computed from requested rather than effective neighboring cuts
- confidence: sure

## Changing the shape can resize two existing fillets
- where: packages/path-tools/src/fillet/filletCommands.ts:77 (changeCorners)
- scenario: Load a 100-unit square with stored radii of 80 on two adjacent corners. Both draw at 50. Select one and run Next fillet shape or set only the shape. The edit rewrites the selected radius as 20 and the untouched corner now draws at 80. A shape-only edit of an existing fillet should preserve its radius and the neighbor's geometry.
- evidence: read
- severity: medium
- size: function
- cause: shape-only edits pass existing radii through the radius-setting clamp
- confidence: sure

## Clearing a corner can leave its explicit closing-anchor fillet visible
- where: packages/path-tools/src/fillet/cornerRadii.ts:18 (withCornerRadii)
- scenario: Close a polygon with a line back to its start followed by Z, and store a positive corner spec on that explicit line endpoint. The geometry resolver uses that endpoint's spec for the first corner. Drag the first corner's widget to zero or set its radius to zero. The helper writes zero at the first anchor, which cornerAt ignores, so the resolver still falls back to the positive closing-endpoint spec and draws the cut.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/cornerSegments.ts, packages/geom/src/paths/corners.ts
- size: design
- cause: editor writes the canonical anchor while expansion falls back to an alias
- confidence: sure

## Curvature and radius controls can hide mixed values
- where: packages/path-tools/src/fillet/filletControls.ts:81 (filletControlsState)
- scenario: Select two rounded corners with finite curvature parameters 5 and 6, or two corners with radii 10.001 and 10.004. The controls report shared curvature 4 or shared radius 10 because they compare after clamping or rounding. They should flag the field as mixed while retaining the slider bounds and display precision.
- evidence: read
- severity: low
- size: function
- cause: comparison after display-value normalization
- confidence: sure

## The radius control can show a value different from the cut on the canvas
- where: packages/path-tools/src/fillet/filletControls.ts:82 (filletControlsState)
- scenario: Select a corner with stored radius 80 that shares a 100-unit edge with another radius-80 corner. The radius control displays 80, although its own field description says it measures how far each edge is cut and cornerFrames reports a cut of 50. The widget is positioned from the 50-unit cut.
- evidence: read
- severity: low
- size: function
- cause: the panel reads raw corner specs instead of resolved trims
- confidence: sure

## Dragging a sharp corner farther toward zero assigns a shape and commits an edit
- where: packages/path-tools/src/fillet/editFillet.ts:138 (editFilletAction.start)
- scenario: Drag a bare corner's widget toward the anchor, where its radius stays clamped at zero. withRadius builds a fresh path with a zero-radius round spec, so the identity check allows an undoable edit. On the next drag, the existing round spec also defeats a different Shape for sharp corners parameter, even though the first gesture never made a cut.
- evidence: read
- severity: medium
- size: function
- cause: reference comparison after materializing a zero-radius spec
- confidence: sure

## Fillet drag commits the last move sample even when the release arrives at a different position
- where: packages/path-tools/src/fillet/editFillet.ts:136 (editFilletAction.start)
- scenario: Drag along a corner's bisector and release farther along it than the last pointermove. The dispatcher delivers the pointerup position only to onEnd. The action ignores that position and commits and replays the earlier trim, so the final radius can land short of where the pointer was released.
- evidence: read
- severity: low
- size: function
- cause: release position ignored
- confidence: sure

## Zoom can stack all four fillet widgets at the center of a sharp square
- where: packages/path-tools/src/fillet/filletWidgets.ts:40 (filletWidgetAt)
- scenario: View a sharp square at a zoom where its screen side is approximately 19.8 pixels (14 times the square root of two). The 14-pixel inward standoff places all four widgets at the same point, and their hit regions coincide. Picking the visible widget always resolves to a single corner even when the user wants to drag a different one.
- evidence: read
- severity: low
- size: design
- cause: fixed inward standoff without collision handling
- confidence: sure

## Multi-corner edits repeatedly copy the entire corner array
- where: packages/path-tools/src/fillet/cornerRadii.ts:18 (withCornerRadii)
- scenario: Select all 20,000 corners in a detailed traced polygon and drag one widget. Each move reduces the targets three times through withCorner, which copies and compacts the corner array on each call. Even starting with a bare polygon, this is more than a billion array-slot visits per move, blocking interactive editing where one batched array construction per pass would scale linearly.
- evidence: read
- severity: medium
- size: function
- cause: immutable whole-array update repeated for each target
- confidence: sure

## Files read

packages/path-tools/src/fairing/fairing.tsx
packages/path-tools/src/featurePresets.ts
packages/path-tools/src/fillet/cornerRadii.ts
packages/path-tools/src/fillet/editFillet.ts
packages/path-tools/src/fillet/filletCommands.ts
packages/path-tools/src/fillet/filletControls.ts
packages/path-tools/src/fillet/filletWidgets.ts

<!-- done: 9 findings, files read: 7 -->
